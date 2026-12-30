package k8s

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"KomodoPro/internal/auth"
	"KomodoPro/internal/config"
	"KomodoPro/internal/storage"
	"k8s.io/client-go/dynamic"
	"k8s.io/client-go/kubernetes"
	"k8s.io/client-go/rest"
	"k8s.io/client-go/tools/clientcmd"
)

// ClusterClient holds an isolated Kubernetes typed & dynamic client for a single cluster.
type ClusterClient struct {
	Cluster    *storage.Cluster
	RESTConfig *rest.Config
	Clientset  *kubernetes.Clientset
	Dynamic    dynamic.Interface
}

// Manager pools ClusterClients keyed strictly by clusterID.
type Manager struct {
	repo    *storage.ClusterRepo
	mu      sync.RWMutex
	clients map[string]*ClusterClient
}

func NewManager(repo *storage.ClusterRepo) *Manager {
	return &Manager{
		repo:    repo,
		clients: make(map[string]*ClusterClient),
	}
}

// Invalidate drops any cached client and EKS token for the given clusterID.
func (m *Manager) Invalidate(clusterID string) {
	m.mu.Lock()
	delete(m.clients, clusterID)
	m.mu.Unlock()
	auth.InvalidateEKSToken(clusterID)
}

// GetClient returns an isolated ClusterClient for clusterID, building it on demand.
func (m *Manager) GetClient(clusterID string) (*ClusterClient, error) {
	m.mu.RLock()
	if cc, ok := m.clients[clusterID]; ok {
		m.mu.RUnlock()
		return cc, nil
	}
	m.mu.RUnlock()

	cluster, err := m.repo.GetByID(clusterID)
	if err != nil {
		return nil, err
	}
	if cluster == nil {
		return nil, fmt.Errorf("cluster %q not found", clusterID)
	}

	restCfg, err := buildRESTConfig(cluster)
	if err != nil {
		return nil, err
	}

	cs, err := kubernetes.NewForConfig(restCfg)
	if err != nil {
		return nil, fmt.Errorf("create kubernetes clientset: %w", err)
	}
	dyn, err := dynamic.NewForConfig(restCfg)
	if err != nil {
		return nil, fmt.Errorf("create dynamic client: %w", err)
	}

	cc := &ClusterClient{
		Cluster:    cluster,
		RESTConfig: restCfg,
		Clientset:  cs,
		Dynamic:    dyn,
	}

	m.mu.Lock()
	m.clients[clusterID] = cc
	m.mu.Unlock()
	return cc, nil
}

func buildRESTConfig(c *storage.Cluster) (*rest.Config, error) {
	endpoint := strings.TrimRight(c.Endpoint, "/")
	if endpoint == "" {
		return nil, errors.New("cluster endpoint is empty")
	}
	if !strings.HasPrefix(endpoint, "http://") && !strings.HasPrefix(endpoint, "https://") {
		endpoint = "https://" + endpoint
	}

	cfg := &rest.Config{
		Host:    endpoint,
		Timeout: 30 * time.Second,
		TLSClientConfig: rest.TLSClientConfig{
			Insecure: c.SkipTLSVerify,
		},
	}
	if !c.SkipTLSVerify && c.CACertPEM != "" {
		cfg.TLSClientConfig.CAData = []byte(c.CACertPEM)
	}

	var payload storage.AuthPayloadJSON
	if c.AuthPayload != "" {
		if err := json.Unmarshal([]byte(c.AuthPayload), &payload); err != nil {
			// Support raw token fallback
			payload.BearerToken = strings.TrimSpace(c.AuthPayload)
		}
	}

	// Strict provider isolation: EKS never touches OKD, OKD never touches AWS.
	switch c.AuthProvider {
	case storage.AuthProviderAWSSSOEKS:
		clusterName := c.EKSClusterName
		if clusterName == "" {
			clusterName = c.Name
		}
		region := c.AWSRegion
		if region == "" {
			region = "ap-southeast-3"
		}
		profile := c.AWSProfile
		clusterID := c.ID
		cfg.WrapTransport = func(rt http.RoundTripper) http.RoundTripper {
			return &eksAuthTransport{
				base:           rt,
				clusterID:      clusterID,
				profile:        profile,
				region:         region,
				eksClusterName: clusterName,
			}
		}

	case storage.AuthProviderOKDToken:
		if payload.BearerToken == "" {
			return nil, fmt.Errorf("missing bearer token for cluster %q", c.Name)
		}
		cfg.BearerToken = payload.BearerToken

	case storage.AuthProviderKubeconfigCert:
		cfg.TLSClientConfig.CertData = []byte(payload.ClientCert)
		cfg.TLSClientConfig.KeyData = []byte(payload.ClientKey)

	case storage.AuthProviderKubeconfigExec:
		kubePath := config.KubeconfigPath()
		loadingRules := &clientcmd.ClientConfigLoadingRules{ExplicitPath: kubePath}
		overrides := &clientcmd.ConfigOverrides{CurrentContext: c.KubeContextName}
		loaded, err := clientcmd.NewNonInteractiveDeferredLoadingClientConfig(loadingRules, overrides).ClientConfig()
		if err != nil {
			return nil, fmt.Errorf("load kubeconfig context %q: %w", c.KubeContextName, err)
		}
		return loaded, nil

	default:
		if payload.BearerToken != "" {
			cfg.BearerToken = payload.BearerToken
		}
	}

	return cfg, nil
}

type eksAuthTransport struct {
	base           http.RoundTripper
	clusterID      string
	profile        string
	region         string
	eksClusterName string
}

func (t *eksAuthTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	tok, err := auth.GetEKSToken(req.Context(), t.clusterID, t.profile, t.region, t.eksClusterName)
	if err != nil {
		return nil, err
	}
	clone := req.Clone(req.Context())
	clone.Header.Set("Authorization", "Bearer "+tok)
	return t.base.RoundTrip(clone)
}

// CheckUnauthorized inspects an error from client-go to detect HTTP 401 (expired token/session).
func IsUnauthorizedError(err error) bool {
	if err == nil {
		return false
	}
	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "unauthorized") || strings.Contains(msg, "401") || strings.Contains(msg, "token has expired")
}

// WithTimeout returns a child context with a default API timeout.
func WithTimeout(ctx context.Context, d time.Duration) (context.Context, context.CancelFunc) {
	if d <= 0 {
		d = 15 * time.Second
	}
	return context.WithTimeout(ctx, d)
}

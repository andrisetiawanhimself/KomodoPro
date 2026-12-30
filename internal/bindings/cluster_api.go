package bindings

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"KomodoPro/internal/auth"
	"KomodoPro/internal/k8s"
	"KomodoPro/internal/storage"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

type ClusterAPI struct {
	ctx     context.Context
	repo    *storage.ClusterRepo
	manager *k8s.Manager
}

func NewClusterAPI(repo *storage.ClusterRepo, manager *k8s.Manager) *ClusterAPI {
	return &ClusterAPI{repo: repo, manager: manager}
}

func (a *ClusterAPI) SetContext(ctx context.Context) {
	a.ctx = ctx
}

type SaveClusterInput struct {
	ID               string `json:"id"`
	Name             string `json:"name"`
	Distro           string `json:"distro"`
	AuthProvider     string `json:"authProvider"`
	Endpoint         string `json:"endpoint"`
	CACertPEM        string `json:"caCertPem"`
	SkipTLSVerify    bool   `json:"skipTlsVerify"`
	DefaultNamespace string `json:"defaultNamespace"`
	AWSProfile       string `json:"awsProfile"`
	AWSRegion        string `json:"awsRegion"`
	EKSClusterName   string `json:"eksClusterName"`
	BearerToken      string `json:"bearerToken"`
	IsFavorite       bool   `json:"isFavorite"`
}

func (a *ClusterAPI) ListClusters() ([]storage.Cluster, error) {
	return a.repo.List()
}

func (a *ClusterAPI) SaveCluster(in SaveClusterInput) (*storage.Cluster, error) {
	if strings.TrimSpace(in.Name) == "" {
		return nil, fmt.Errorf("cluster name is required")
	}
	if strings.TrimSpace(in.Endpoint) == "" {
		return nil, fmt.Errorf("cluster endpoint is required")
	}

	var existing *storage.Cluster
	if in.ID != "" {
		var err error
		existing, err = a.repo.GetByID(in.ID)
		if err != nil {
			return nil, err
		}
	}

	c := &storage.Cluster{
		ID:               in.ID,
		Name:             strings.TrimSpace(in.Name),
		Distro:           in.Distro,
		AuthProvider:     in.AuthProvider,
		Endpoint:         strings.TrimSpace(in.Endpoint),
		CACertPEM:        in.CACertPEM,
		SkipTLSVerify:    in.SkipTLSVerify,
		DefaultNamespace: in.DefaultNamespace,
		AWSProfile:       strings.TrimSpace(in.AWSProfile),
		AWSRegion:        strings.TrimSpace(in.AWSRegion),
		EKSClusterName:   strings.TrimSpace(in.EKSClusterName),
		IsFavorite:       in.IsFavorite,
		Source:           "manual",
	}
	if existing != nil {
		c.Source = existing.Source
		c.KubeContextName = existing.KubeContextName
		c.CreatedAt = existing.CreatedAt
		c.TokenExpiresAt = existing.TokenExpiresAt
	}

	if tok := strings.TrimSpace(in.BearerToken); tok != "" {
		payloadBytes, _ := json.Marshal(storage.AuthPayloadJSON{BearerToken: tok})
		c.AuthPayload = string(payloadBytes)
		jwtInfo := auth.IntrospectJWT(tok)
		if jwtInfo.ExpiresAt != nil {
			c.TokenExpiresAt = jwtInfo.ExpiresAt
		}
	}

	if err := a.repo.Upsert(c); err != nil {
		return nil, err
	}
	a.manager.Invalidate(c.ID)
	return c, nil
}

func (a *ClusterAPI) UpdateOKDToken(clusterID, newToken string) (*auth.JWTInfo, error) {
	c, err := a.repo.GetByID(clusterID)
	if err != nil || c == nil {
		return nil, fmt.Errorf("cluster not found")
	}
	tok := strings.TrimSpace(newToken)
	if tok == "" {
		return nil, fmt.Errorf("token cannot be empty")
	}
	payloadBytes, _ := json.Marshal(storage.AuthPayloadJSON{BearerToken: tok})
	c.AuthPayload = string(payloadBytes)

	jwtInfo := auth.IntrospectJWT(tok)
	c.TokenExpiresAt = jwtInfo.ExpiresAt

	if err := a.repo.Upsert(c); err != nil {
		return nil, err
	}
	a.manager.Invalidate(c.ID)
	return jwtInfo, nil
}

func (a *ClusterAPI) GetClusterTokenInfo(clusterID string) (*auth.JWTInfo, error) {
	c, err := a.repo.GetByID(clusterID)
	if err != nil || c == nil {
		return nil, fmt.Errorf("cluster not found")
	}
	var payload storage.AuthPayloadJSON
	if c.AuthPayload != "" {
		_ = json.Unmarshal([]byte(c.AuthPayload), &payload)
	}
	if payload.BearerToken == "" {
		return &auth.JWTInfo{TokenKind: "none"}, nil
	}
	return auth.IntrospectJWT(payload.BearerToken), nil
}

func (a *ClusterAPI) IntrospectToken(token string) *auth.JWTInfo {
	return auth.IntrospectJWT(token)
}

func (a *ClusterAPI) DeleteCluster(clusterID string) error {
	a.manager.Invalidate(clusterID)
	return a.repo.Delete(clusterID)
}

func (a *ClusterAPI) SetFavorite(clusterID string, fav bool) error {
	return a.repo.SetFavorite(clusterID, fav)
}

func (a *ClusterAPI) SyncKubeconfig(customPath string) (*auth.KubeconfigSyncResult, error) {
	res, err := auth.SyncKubeconfig(a.repo, customPath)
	if err == nil && res != nil && (res.Added > 0 || res.Updated > 0) {
		clusters, _ := a.repo.List()
		for _, c := range clusters {
			a.manager.Invalidate(c.ID)
		}
	}
	return res, err
}

func (a *ClusterAPI) CheckClusterStatus(clusterID string) k8s.ClusterStatus {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return k8s.ClusterStatus{
			ClusterID: clusterID,
			Error:     err.Error(),
		}
	}
	return cc.CheckStatus(a.ctx)
}

func (a *ClusterAPI) ListNamespaces(clusterID string) ([]string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListNamespaces(a.ctx)
}

func (a *ClusterAPI) ListAWSProfiles() ([]auth.AWSProfile, error) {
	return auth.ListAWSProfiles()
}

func (a *ClusterAPI) StartAWSSSOLogin(profileName string) (*auth.DeviceAuthSession, error) {
	sess, err := auth.StartAWSSSOAuth(a.ctx, profileName)
	if err != nil {
		return nil, err
	}
	// Open verification URL in user's default browser automatically
	targetURL := sess.VerificationURIComplete
	if targetURL == "" {
		targetURL = sess.VerificationURI
	}
	if targetURL != "" && a.ctx != nil {
		wailsruntime.BrowserOpenURL(a.ctx, targetURL)
	}
	return sess, nil
}

func (a *ClusterAPI) PollAWSSSOLogin(sess auth.DeviceAuthSession) (string, error) {
	exp, err := auth.PollAWSSSOToken(a.ctx, &sess)
	if err != nil {
		return "", err
	}
	// Invalidate all EKS clients so they pick up the fresh SSO session immediately
	if clusters, lerr := a.repo.List(); lerr == nil {
		for _, c := range clusters {
			if c.AuthProvider == storage.AuthProviderAWSSSOEKS {
				a.manager.Invalidate(c.ID)
			}
		}
	}
	return exp.Local().Format("2006-01-02 15:04:05"), nil
}

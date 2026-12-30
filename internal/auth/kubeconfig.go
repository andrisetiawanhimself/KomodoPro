package auth

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"KomodoPro/internal/config"
	"KomodoPro/internal/storage"
	"k8s.io/client-go/tools/clientcmd"
	clientcmdapi "k8s.io/client-go/tools/clientcmd/api"
)

// KubeconfigSyncResult summarizes auto-imported and updated contexts from ~/.kube/config.
type KubeconfigSyncResult struct {
	Path     string   `json:"path"`
	Found    int      `json:"found"`
	Added    int      `json:"added"`
	Updated  int      `json:"updated"`
	Contexts []string `json:"contexts"`
	Warnings []string `json:"warnings,omitempty"`
}

// SyncKubeconfig reads ~/.kube/config and upserts new contexts into SQLite without overwriting manual overrides.
func SyncKubeconfig(repo *storage.ClusterRepo, customPath string) (*KubeconfigSyncResult, error) {
	path := customPath
	if path == "" {
		path = config.KubeconfigPath()
	}
	res := &KubeconfigSyncResult{Path: path}
	if path == "" {
		return res, nil
	}
	if _, err := os.Stat(path); os.IsNotExist(err) {
		return res, nil
	}

	rawCfg, err := clientcmd.LoadFromFile(path)
	if err != nil {
		return res, fmt.Errorf("load kubeconfig %s: %w", path, err)
	}

	existingList, err := repo.List()
	if err != nil {
		return res, err
	}
	byContext := make(map[string]*storage.Cluster)
	byName := make(map[string]*storage.Cluster)
	for i := range existingList {
		c := &existingList[i]
		if c.KubeContextName != "" {
			byContext[c.KubeContextName] = c
		}
		byName[c.Name] = c
	}

	for ctxName, ctxObj := range rawCfg.Contexts {
		if ctxObj == nil {
			continue
		}
		res.Found++
		res.Contexts = append(res.Contexts, ctxName)

		clusterObj := rawCfg.Clusters[ctxObj.Cluster]
		if clusterObj == nil {
			res.Warnings = append(res.Warnings, fmt.Sprintf("context %q: cluster %q not found", ctxName, ctxObj.Cluster))
			continue
		}
		authInfo := rawCfg.AuthInfos[ctxObj.AuthInfo]

		parsed := buildClusterFromKubeconfig(ctxName, ctxObj, clusterObj, authInfo)

		if existing, ok := byContext[ctxName]; ok {
			// Only update endpoint/CA/metadata for kubeconfig-sourced clusters
			if existing.Source == "kubeconfig" {
				existing.Endpoint = parsed.Endpoint
				existing.CACertPEM = parsed.CACertPEM
				existing.SkipTLSVerify = parsed.SkipTLSVerify
				if parsed.AWSProfile != "" {
					existing.AWSProfile = parsed.AWSProfile
				}
				if parsed.AWSRegion != "" {
					existing.AWSRegion = parsed.AWSRegion
				}
				if parsed.EKSClusterName != "" {
					existing.EKSClusterName = parsed.EKSClusterName
				}
				if parsed.AuthPayload != "" {
					existing.AuthPayload = parsed.AuthPayload
				}
				if parsed.TokenExpiresAt != nil {
					existing.TokenExpiresAt = parsed.TokenExpiresAt
				}
				if err := repo.Upsert(existing); err == nil {
					res.Updated++
				}
			}
			continue
		}

		// Ensure unique name if a manual cluster already uses the same name
		if _, collision := byName[parsed.Name]; collision {
			parsed.Name = parsed.Name + " (kubeconfig)"
		}

		if err := repo.Upsert(parsed); err != nil {
			res.Warnings = append(res.Warnings, fmt.Sprintf("context %q: %v", ctxName, err))
			continue
		}
		res.Added++
	}

	return res, nil
}

func buildClusterFromKubeconfig(
	ctxName string,
	ctxObj *clientcmdapi.Context,
	clusterObj *clientcmdapi.Cluster,
	authInfo *clientcmdapi.AuthInfo,
) *storage.Cluster {
	ns := ctxObj.Namespace
	if ns == "" {
		ns = "default"
	}

	caPEM := string(clusterObj.CertificateAuthorityData)
	if caPEM == "" && clusterObj.CertificateAuthority != "" {
		if b, err := os.ReadFile(clusterObj.CertificateAuthority); err == nil {
			caPEM = string(b)
		}
	}

	c := &storage.Cluster{
		Name:             friendlyContextName(ctxName),
		Endpoint:         strings.TrimRight(clusterObj.Server, "/"),
		CACertPEM:        caPEM,
		SkipTLSVerify:    clusterObj.InsecureSkipTLSVerify,
		DefaultNamespace: ns,
		KubeContextName:  ctxName,
		Source:           "kubeconfig",
	}

	endpointLower := strings.ToLower(c.Endpoint)
	ctxLower := strings.ToLower(ctxName)

	// 1. Detect AWS EKS
	if isEKSCluster(endpointLower, ctxLower, authInfo) {
		c.Distro = storage.DistroEKS
		c.AuthProvider = storage.AuthProviderAWSSSOEKS
		c.AWSProfile, c.AWSRegion, c.EKSClusterName = extractEKSInfo(ctxName, authInfo)
		return c
	}

	// 2. Detect Bearer Token (OKD / OpenShift / Vanilla)
	token := ""
	if authInfo != nil {
		token = strings.TrimSpace(authInfo.Token)
		if token == "" && authInfo.TokenFile != "" {
			if b, err := os.ReadFile(authInfo.TokenFile); err == nil {
				token = strings.TrimSpace(string(b))
			}
		}
	}
	if token != "" {
		if strings.Contains(endpointLower, "okd") || strings.Contains(endpointLower, "openshift") ||
			strings.Contains(ctxLower, "okd") || strings.Contains(ctxLower, "openshift") ||
			strings.HasPrefix(token, "sha256~") {
			c.Distro = storage.DistroOKD
		} else {
			c.Distro = storage.DistroVanilla
		}
		c.AuthProvider = storage.AuthProviderOKDToken
		payload, _ := json.Marshal(storage.AuthPayloadJSON{BearerToken: token})
		c.AuthPayload = string(payload)

		jwtInfo := IntrospectJWT(token)
		if jwtInfo.ExpiresAt != nil {
			c.TokenExpiresAt = jwtInfo.ExpiresAt
		}
		return c
	}

	// 3. Detect Client Certificate (Vanilla / k3s / kubeadm)
	if authInfo != nil && (len(authInfo.ClientCertificateData) > 0 || authInfo.ClientCertificate != "") {
		certPEM := string(authInfo.ClientCertificateData)
		if certPEM == "" && authInfo.ClientCertificate != "" {
			if b, err := os.ReadFile(authInfo.ClientCertificate); err == nil {
				certPEM = string(b)
			}
		}
		keyPEM := string(authInfo.ClientKeyData)
		if keyPEM == "" && authInfo.ClientKey != "" {
			if b, err := os.ReadFile(authInfo.ClientKey); err == nil {
				keyPEM = string(b)
			}
		}
		c.Distro = storage.DistroVanilla
		c.AuthProvider = storage.AuthProviderKubeconfigCert
		payload, _ := json.Marshal(storage.AuthPayloadJSON{
			ClientCert: certPEM,
			ClientKey:  keyPEM,
		})
		c.AuthPayload = string(payload)
		return c
	}

	// 4. Fallback: generic kubeconfig exec
	c.Distro = storage.DistroVanilla
	c.AuthProvider = storage.AuthProviderKubeconfigExec
	return c
}

func isEKSCluster(endpointLower, ctxLower string, authInfo *clientcmdapi.AuthInfo) bool {
	if strings.Contains(endpointLower, ".eks.amazonaws.com") || strings.Contains(ctxLower, ":cluster/") {
		return true
	}
	if authInfo != nil && authInfo.Exec != nil {
		cmdLower := strings.ToLower(authInfo.Exec.Command)
		argsJoined := strings.ToLower(strings.Join(authInfo.Exec.Args, " "))
		if strings.Contains(cmdLower, "aws") && strings.Contains(argsJoined, "eks") {
			return true
		}
		if strings.Contains(cmdLower, "aws-iam-authenticator") {
			return true
		}
	}
	return false
}

func extractEKSInfo(ctxName string, authInfo *clientcmdapi.AuthInfo) (profile, region, clusterName string) {
	// Parse ARN-style context name: arn:aws:eks:<region>:<acct>:cluster/<name>
	if strings.HasPrefix(ctxName, "arn:aws") && strings.Contains(ctxName, ":cluster/") {
		parts := strings.Split(ctxName, ":")
		if len(parts) >= 6 {
			region = parts[3]
			clusterName = strings.TrimPrefix(parts[5], "cluster/")
		}
	}

	if authInfo != nil && authInfo.Exec != nil {
		for _, env := range authInfo.Exec.Env {
			if strings.EqualFold(env.Name, "AWS_PROFILE") && env.Value != "" {
				profile = env.Value
			}
			if strings.EqualFold(env.Name, "AWS_DEFAULT_REGION") && env.Value != "" && region == "" {
				region = env.Value
			}
		}
		args := authInfo.Exec.Args
		for i := 0; i < len(args); i++ {
			switch args[i] {
			case "--region", "-r":
				if i+1 < len(args) {
					region = args[i+1]
					i++
				}
			case "--cluster-name":
				if i+1 < len(args) {
					clusterName = args[i+1]
					i++
				}
			case "--profile":
				if i+1 < len(args) {
					profile = args[i+1]
					i++
				}
			}
		}
	}

	if region == "" {
		region = "ap-southeast-3"
	}
	return profile, region, clusterName
}

func friendlyContextName(ctxName string) string {
	// Shorten EKS ARN context names like arn:aws:eks:ap-southeast-3:123456:cluster/my-cluster
	if idx := strings.LastIndex(ctxName, ":cluster/"); idx >= 0 {
		return ctxName[idx+len(":cluster/"):]
	}
	// Shorten OpenShift context names like default/api-okd-example-com:6443/kube:admin
	if strings.Count(ctxName, "/") >= 2 {
		parts := strings.Split(ctxName, "/")
		if len(parts) >= 2 {
			host := strings.Split(parts[1], ":")[0]
			return host
		}
	}
	return ctxName
}

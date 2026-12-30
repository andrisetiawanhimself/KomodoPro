package storage

import "time"

// AuthProvider constants enforce strict isolation between cluster credential types.
const (
	AuthProviderOKDToken       = "okd_token"
	AuthProviderAWSSSOEKS      = "aws_sso_eks"
	AuthProviderKubeconfigCert = "kubeconfig_cert"
	AuthProviderKubeconfigExec = "kubeconfig_exec"
)

// Distro constants.
const (
	DistroOKD     = "okd"
	DistroEKS     = "eks"
	DistroVanilla = "vanilla"
	DistroK3s     = "k3s"
)

// Cluster represents a managed Kubernetes or OpenShift cluster in SQLite.
type Cluster struct {
	ID               string     `json:"id"`
	Name             string     `json:"name"`
	Distro           string     `json:"distro"`
	AuthProvider     string     `json:"authProvider"`
	Endpoint         string     `json:"endpoint"`
	CACertPEM        string     `json:"caCertPem"`
	SkipTLSVerify    bool       `json:"skipTlsVerify"`
	DefaultNamespace string     `json:"defaultNamespace"`
	AWSProfile       string     `json:"awsProfile"`
	AWSRegion        string     `json:"awsRegion"`
	EKSClusterName   string     `json:"eksClusterName"`
	KubeContextName  string     `json:"kubeContextName"`
	AuthPayloadEnc   string     `json:"-"`
	AuthPayload      string     `json:"-"` // Decrypted in-memory only; never serialized to frontend unless explicitly requested
	TokenExpiresAt   *time.Time `json:"tokenExpiresAt,omitempty"`
	Source           string     `json:"source"`
	IsFavorite       bool       `json:"isFavorite"`
	CreatedAt        time.Time  `json:"createdAt"`
	UpdatedAt        time.Time  `json:"updatedAt"`
}

// AuthPayloadJSON stores sensitive credentials inside AuthPayloadEnc.
type AuthPayloadJSON struct {
	BearerToken string `json:"bearerToken,omitempty"`
	ClientCert  string `json:"clientCert,omitempty"`
	ClientKey   string `json:"clientKey,omitempty"`
	Username    string `json:"username,omitempty"`
	Password    string `json:"password,omitempty"`
}

// LocalAuditLog records local workstation actions (Exec, Scale, Rollout Restart, YAML Apply).
type LocalAuditLog struct {
	ID         string    `json:"id"`
	ClusterID  string    `json:"clusterId"`
	Namespace  string    `json:"namespace"`
	Action     string    `json:"action"`
	TargetKind string    `json:"targetKind"`
	TargetName string    `json:"targetName"`
	Details    string    `json:"details"`
	CreatedAt  time.Time `json:"createdAt"`
}

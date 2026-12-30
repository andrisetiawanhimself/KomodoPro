package k8s

import (
	"context"
	"sort"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime/schema"
)

// ClusterStatus summarizes connectivity, Kubernetes version, node readiness, and auth state.
type ClusterStatus struct {
	ClusterID    string `json:"clusterId"`
	Connected    bool   `json:"connected"`
	TokenExpired bool   `json:"tokenExpired"`
	Version      string `json:"version"`
	NodeCount    int    `json:"nodeCount"`
	ReadyNodes   int    `json:"readyNodes"`
	Error        string `json:"error,omitempty"`
}

// CheckStatus probes the cluster API server and detects 401 token expiry.
// On restricted OKD/OpenShift clusters where /version or /nodes may return 403,
// it falls back to probing Pods in DefaultNamespace before marking Disconnected.
func (cc *ClusterClient) CheckStatus(ctx context.Context) ClusterStatus {
	cctx, cancel := WithTimeout(ctx, 10*time.Second)
	defer cancel()

	status := ClusterStatus{
		ClusterID: cc.Cluster.ID,
	}

	ver, err := cc.Clientset.Discovery().ServerVersion()
	if err != nil {
		if IsUnauthorizedError(err) {
			status.Error = err.Error()
			status.TokenExpired = true
			return status
		}
		// Fallback probe on DefaultNamespace (handles namespace-scoped OKD ServiceAccounts)
		ns := cc.Cluster.DefaultNamespace
		if ns == "" || ns == "all" {
			ns = "default"
		}
		if _, perr := cc.Clientset.CoreV1().Pods(ns).List(cctx, metav1.ListOptions{Limit: 1}); perr != nil {
			status.Error = err.Error()
			status.TokenExpired = IsUnauthorizedError(perr)
			return status
		}
		status.Connected = true
		status.Version = "OKD/K8s"
	} else {
		status.Connected = true
		status.Version = ver.GitVersion
	}

	if nodes, nerr := cc.Clientset.CoreV1().Nodes().List(cctx, metav1.ListOptions{}); nerr == nil {
		status.NodeCount = len(nodes.Items)
		for _, n := range nodes.Items {
			for _, cond := range n.Status.Conditions {
				if cond.Type == "Ready" && cond.Status == "True" {
					status.ReadyNodes++
					break
				}
			}
		}
	}
	return status
}

// ListNamespaces returns sorted namespace names, falling back to OpenShift Projects
// (project.openshift.io/v1) and DefaultNamespace when cluster-wide namespace listing is forbidden.
func (cc *ClusterClient) ListNamespaces(ctx context.Context) ([]string, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()

	seen := make(map[string]struct{})
	add := func(name string) {
		if name != "" && name != "all" {
			seen[name] = struct{}{}
		}
	}

	nsList, err := cc.Clientset.CoreV1().Namespaces().List(cctx, metav1.ListOptions{})
	if err == nil {
		for _, ns := range nsList.Items {
			add(ns.Name)
		}
	} else {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		// Fallback for OKD/OpenShift: list project.openshift.io/v1 Projects
		if cc.Dynamic != nil {
			gvr := schema.GroupVersionResource{Group: "project.openshift.io", Version: "v1", Resource: "projects"}
			if projList, perr := cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{}); perr == nil {
				for _, p := range projList.Items {
					add(p.GetName())
				}
			}
		}
	}

	// Always include the cluster's configured DefaultNamespace
	if cc.Cluster != nil && cc.Cluster.DefaultNamespace != "" {
		add(cc.Cluster.DefaultNamespace)
	}

	out := make([]string, 0, len(seen))
	for name := range seen {
		out = append(out, name)
	}
	sort.Strings(out)
	return out, nil
}

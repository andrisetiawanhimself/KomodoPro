package k8s

import (
	"context"
	"fmt"
	"strings"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime/schema"
)

type ServiceItem struct {
	Name       string   `json:"name"`
	Namespace  string   `json:"namespace"`
	Type       string   `json:"type"`
	ClusterIP  string   `json:"clusterIp"`
	ExternalIP string   `json:"externalIp"`
	Ports      []string `json:"ports"`
	Age        string   `json:"age"`
}

type IngressItem struct {
	Name      string   `json:"name"`
	Namespace string   `json:"namespace"`
	ClassName string   `json:"className"`
	Hosts     []string `json:"hosts"`
	Address   string   `json:"address"`
	Age       string   `json:"age"`
}

type RouteItem struct {
	Name      string `json:"name"`
	Namespace string `json:"namespace"`
	Host      string `json:"host"`
	Path      string `json:"path"`
	TargetSvc string `json:"targetService"`
	TLS       string `json:"tls"`
	Age       string `json:"age"`
}

type NetworkPolicyItem struct {
	Name        string   `json:"name"`
	Namespace   string   `json:"namespace"`
	PodSelector string   `json:"podSelector"`
	PolicyTypes []string `json:"policyTypes"`
	Age         string   `json:"age"`
}

func (cc *ClusterClient) ListServices(ctx context.Context, namespace string) ([]ServiceItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().Services(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]ServiceItem, 0, len(list.Items))
	for _, s := range list.Items {
		var ports []string
		for _, p := range s.Spec.Ports {
			if p.NodePort > 0 {
				ports = append(ports, fmt.Sprintf("%d:%d/%s", p.Port, p.NodePort, p.Protocol))
			} else {
				ports = append(ports, fmt.Sprintf("%d/%s", p.Port, p.Protocol))
			}
		}
		var extIPs []string
		extIPs = append(extIPs, s.Spec.ExternalIPs...)
		for _, ing := range s.Status.LoadBalancer.Ingress {
			if ing.Hostname != "" {
				extIPs = append(extIPs, ing.Hostname)
			} else if ing.IP != "" {
				extIPs = append(extIPs, ing.IP)
			}
		}
		out = append(out, ServiceItem{
			Name:       s.Name,
			Namespace:  s.Namespace,
			Type:       string(s.Spec.Type),
			ClusterIP:  s.Spec.ClusterIP,
			ExternalIP: strings.Join(extIPs, ", "),
			Ports:      ports,
			Age:        formatAge(s.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListIngresses(ctx context.Context, namespace string) ([]IngressItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.NetworkingV1().Ingresses(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]IngressItem, 0, len(list.Items))
	for _, ing := range list.Items {
		cls := ""
		if ing.Spec.IngressClassName != nil {
			cls = *ing.Spec.IngressClassName
		}
		var hosts []string
		for _, r := range ing.Spec.Rules {
			if r.Host != "" {
				hosts = append(hosts, r.Host)
			}
		}
		var addrs []string
		for _, lb := range ing.Status.LoadBalancer.Ingress {
			if lb.Hostname != "" {
				addrs = append(addrs, lb.Hostname)
			} else if lb.IP != "" {
				addrs = append(addrs, lb.IP)
			}
		}
		out = append(out, IngressItem{
			Name:      ing.Name,
			Namespace: ing.Namespace,
			ClassName: cls,
			Hosts:     hosts,
			Address:   strings.Join(addrs, ", "),
			Age:       formatAge(ing.CreationTimestamp.Time),
		})
	}
	return out, nil
}

// ListRoutes queries OpenShift/OKD route.openshift.io/v1 Routes via dynamic client.
// Returns an empty slice gracefully if the cluster is not OpenShift/OKD.
func (cc *ClusterClient) ListRoutes(ctx context.Context, namespace string) ([]RouteItem, error) {
	cctx, cancel := WithTimeout(ctx, 10*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "route.openshift.io", Version: "v1", Resource: "routes"}
	list, err := cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		// Non-OpenShift clusters return 404 NotFound for route.openshift.io
		return []RouteItem{}, nil
	}
	out := make([]RouteItem, 0, len(list.Items))
	for _, item := range list.Items {
		spec, _ := item.Object["spec"].(map[string]any)
		host, _ := spec["host"].(string)
		path, _ := spec["path"].(string)
		toMap, _ := spec["to"].(map[string]any)
		targetSvc, _ := toMap["name"].(string)
		tlsMode := "None"
		if tlsMap, ok := spec["tls"].(map[string]any); ok {
			if term, ok := tlsMap["termination"].(string); ok && term != "" {
				tlsMode = term
			} else {
				tlsMode = "TLS"
			}
		}
		out = append(out, RouteItem{
			Name:      item.GetName(),
			Namespace: item.GetNamespace(),
			Host:      host,
			Path:      path,
			TargetSvc: targetSvc,
			TLS:       tlsMode,
			Age:       formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListNetworkPolicies(ctx context.Context, namespace string) ([]NetworkPolicyItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.NetworkingV1().NetworkPolicies(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]NetworkPolicyItem, 0, len(list.Items))
	for _, np := range list.Items {
		var ptypes []string
		for _, pt := range np.Spec.PolicyTypes {
			ptypes = append(ptypes, string(pt))
		}
		sel := metav1.FormatLabelSelector(&np.Spec.PodSelector)
		out = append(out, NetworkPolicyItem{
			Name:        np.Name,
			Namespace:   np.Namespace,
			PodSelector: sel,
			PolicyTypes: ptypes,
			Age:         formatAge(np.CreationTimestamp.Time),
		})
	}
	return out, nil
}

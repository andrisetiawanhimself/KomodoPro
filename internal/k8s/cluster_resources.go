package k8s

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"

	policyv1 "k8s.io/api/policy/v1"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime/schema"
	"k8s.io/apimachinery/pkg/types"
)

type NodeItem struct {
	Name          string   `json:"name"`
	Status        string   `json:"status"`
	Roles         string   `json:"roles"`
	Version       string   `json:"version"`
	OSImage       string   `json:"osImage"`
	Arch          string   `json:"arch"`
	InternalIP    string   `json:"internalIp"`
	CPUCapacity   string   `json:"cpuCapacity"`
	MemCapacityMi int64    `json:"memCapacityMi"`
	Taints        []string `json:"taints"`
	Unschedulable bool     `json:"unschedulable"`
	Age           string   `json:"age"`
}

type NamespaceItem struct {
	Name   string            `json:"name"`
	Status string            `json:"status"`
	Age    string            `json:"age"`
	Labels map[string]string `json:"labels,omitempty"`
}

type LimitRangeItem struct {
	Name      string   `json:"name"`
	Namespace string   `json:"namespace"`
	Limits    []string `json:"limits"`
	Age       string   `json:"age"`
}

type PDBItem struct {
	Name               string `json:"name"`
	Namespace          string `json:"namespace"`
	MinAvailable       string `json:"minAvailable"`
	MaxUnavailable     string `json:"maxUnavailable"`
	CurrentHealthy     int32  `json:"currentHealthy"`
	DesiredHealthy     int32  `json:"desiredHealthy"`
	AllowedDisruptions int32  `json:"allowedDisruptions"`
	Age                string `json:"age"`
}

type EndpointSliceItem struct {
	Name        string   `json:"name"`
	Namespace   string   `json:"namespace"`
	AddressType string   `json:"addressType"`
	Ports       []string `json:"ports"`
	Endpoints   []string `json:"endpoints"`
	Age         string   `json:"age"`
}

type ClusterOverview struct {
	NodesTotal       int         `json:"nodesTotal"`
	NodesReady       int         `json:"nodesReady"`
	NodesCordoned    int         `json:"nodesCordoned"`
	TotalCPUCores    int64       `json:"totalCpuCores"`
	TotalMemoryGiB   int64       `json:"totalMemoryGiB"`
	PodsTotal        int         `json:"podsTotal"`
	PodsRunning      int         `json:"podsRunning"`
	PodsPending      int         `json:"podsPending"`
	PodsFailed       int         `json:"podsFailed"`
	DeploymentsTotal int         `json:"deploymentsTotal"`
	DeploymentsReady int         `json:"deploymentsReady"`
	WarningCount     int         `json:"warningCount"`
	ProblemPods      []PodItem   `json:"problemPods"`
	RecentWarnings   []EventItem `json:"recentWarnings"`
}

func (cc *ClusterClient) GetClusterOverview(ctx context.Context, namespace string) (*ClusterOverview, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()

	ov := &ClusterOverview{}

	// 1. Nodes (best effort, may be 403 on restricted OKD)
	if nodes, err := cc.Clientset.CoreV1().Nodes().List(cctx, metav1.ListOptions{}); err == nil {
		ov.NodesTotal = len(nodes.Items)
		var memBytes int64
		for _, n := range nodes.Items {
			if n.Spec.Unschedulable {
				ov.NodesCordoned++
			}
			for _, cond := range n.Status.Conditions {
				if cond.Type == "Ready" && cond.Status == "True" {
					ov.NodesReady++
					break
				}
			}
			if q, ok := n.Status.Capacity["cpu"]; ok {
				ov.TotalCPUCores += q.Value()
			}
			if q, ok := n.Status.Capacity["memory"]; ok {
				memBytes += q.Value()
			}
		}
		ov.TotalMemoryGiB = memBytes / (1024 * 1024 * 1024)
	}

	// 2. Pods
	if pods, err := cc.ListPods(cctx, namespace); err == nil {
		ov.PodsTotal = len(pods)
		var problems []PodItem
		for _, p := range pods {
			st := strings.ToLower(p.Status)
			switch {
			case st == "running" || st == "succeeded":
				ov.PodsRunning++
				if p.Restarts > 0 {
					problems = append(problems, p)
				}
			case st == "pending" || st == "containercreating":
				ov.PodsPending++
				problems = append(problems, p)
			default:
				ov.PodsFailed++
				problems = append(problems, p)
			}
		}
		sort.Slice(problems, func(i, j int) bool {
			return problems[i].Restarts > problems[j].Restarts
		})
		if len(problems) > 8 {
			problems = problems[:8]
		}
		ov.ProblemPods = problems
	}

	// 3. Deployments
	if deps, err := cc.Clientset.AppsV1().Deployments(nsParam(namespace)).List(cctx, metav1.ListOptions{}); err == nil {
		ov.DeploymentsTotal = len(deps.Items)
		for _, d := range deps.Items {
			desired := int32(1)
			if d.Spec.Replicas != nil {
				desired = *d.Spec.Replicas
			}
			if d.Status.ReadyReplicas >= desired {
				ov.DeploymentsReady++
			}
		}
	}

	// 4. Recent Warning Events
	if evs, err := cc.ListEvents(cctx, namespace); err == nil {
		var warns []EventItem
		for _, e := range evs {
			if strings.EqualFold(e.Type, "Warning") {
				ov.WarningCount++
				if len(warns) < 10 {
					warns = append(warns, e)
				}
			}
		}
		ov.RecentWarnings = warns
	}

	return ov, nil
}

func (cc *ClusterClient) ListNodes(ctx context.Context) ([]NodeItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()

	list, err := cc.Clientset.CoreV1().Nodes().List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}

	out := make([]NodeItem, 0, len(list.Items))
	for _, n := range list.Items {
		status := "NotReady"
		for _, cond := range n.Status.Conditions {
			if cond.Type == "Ready" && cond.Status == "True" {
				status = "Ready"
				break
			}
		}
		if n.Spec.Unschedulable {
			status += ",SchedulingDisabled"
		}

		var roles []string
		for k := range n.Labels {
			if strings.HasPrefix(k, "node-role.kubernetes.io/") {
				r := strings.TrimPrefix(k, "node-role.kubernetes.io/")
				if r != "" {
					roles = append(roles, r)
				}
			}
		}
		sort.Strings(roles)
		roleStr := strings.Join(roles, ",")
		if roleStr == "" {
			roleStr = "worker"
		}

		ip := ""
		for _, addr := range n.Status.Addresses {
			if addr.Type == "InternalIP" {
				ip = addr.Address
				break
			}
		}

		cpuCap := ""
		if q, ok := n.Status.Capacity["cpu"]; ok {
			cpuCap = q.String()
		}
		var memMi int64
		if q, ok := n.Status.Capacity["memory"]; ok {
			memMi = q.Value() / (1024 * 1024)
		}

		var taints []string
		for _, t := range n.Spec.Taints {
			if t.Value != "" {
				taints = append(taints, fmt.Sprintf("%s=%s:%s", t.Key, t.Value, t.Effect))
			} else {
				taints = append(taints, fmt.Sprintf("%s:%s", t.Key, t.Effect))
			}
		}

		out = append(out, NodeItem{
			Name:          n.Name,
			Status:        status,
			Roles:         roleStr,
			Version:       n.Status.NodeInfo.KubeletVersion,
			OSImage:       n.Status.NodeInfo.OSImage,
			Arch:          n.Status.NodeInfo.Architecture,
			InternalIP:    ip,
			CPUCapacity:   cpuCap,
			MemCapacityMi: memMi,
			Taints:        taints,
			Unschedulable: n.Spec.Unschedulable,
			Age:           formatAge(n.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) CordonNode(ctx context.Context, name string, cordon bool) error {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	patchBytes, _ := json.Marshal(map[string]any{
		"spec": map[string]any{"unschedulable": cordon},
	})
	_, err := cc.Clientset.CoreV1().Nodes().Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
	return err
}

func (cc *ClusterClient) DrainNode(ctx context.Context, name string) (string, error) {
	cctx, cancel := WithTimeout(ctx, 30*time.Second)
	defer cancel()

	// 1. Cordon first
	if err := cc.CordonNode(cctx, name, true); err != nil {
		return "", fmt.Errorf("cordon node %s: %w", name, err)
	}

	// 2. List pods scheduled on this node
	pods, err := cc.Clientset.CoreV1().Pods(metav1.NamespaceAll).List(cctx, metav1.ListOptions{
		FieldSelector: "spec.nodeName=" + name,
	})
	if err != nil {
		return "", fmt.Errorf("list pods on node %s: %w", name, err)
	}

	evicted := 0
	skipped := 0
	for _, p := range pods.Items {
		// Skip mirror pods & DaemonSet-managed pods
		if _, isMirror := p.Annotations["kubernetes.io/config.mirror"]; isMirror {
			skipped++
			continue
		}
		isDS := false
		for _, ref := range p.OwnerReferences {
			if ref.Kind == "DaemonSet" {
				isDS = true
				break
			}
		}
		if isDS {
			skipped++
			continue
		}

		ev := &policyv1.Eviction{
			ObjectMeta: metav1.ObjectMeta{
				Name:      p.Name,
				Namespace: p.Namespace,
			},
		}
		if err := cc.Clientset.PolicyV1().Evictions(p.Namespace).Evict(cctx, ev); err != nil {
			// Fallback to delete if eviction API v1 unavailable
			if derr := cc.Clientset.CoreV1().Pods(p.Namespace).Delete(cctx, p.Name, metav1.DeleteOptions{}); derr != nil {
				return "", fmt.Errorf("evict pod %s/%s: %w", p.Namespace, p.Name, err)
			}
		}
		evicted++
	}

	return fmt.Sprintf("Node %s cordoned & drained (%d pods evicted, %d DaemonSet/static skipped)", name, evicted, skipped), nil
}

func (cc *ClusterClient) ListNamespacesDetailed(ctx context.Context) ([]NamespaceItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()

	list, err := cc.Clientset.CoreV1().Namespaces().List(cctx, metav1.ListOptions{})
	if err == nil {
		out := make([]NamespaceItem, 0, len(list.Items))
		for _, ns := range list.Items {
			out = append(out, NamespaceItem{
				Name:   ns.Name,
				Status: string(ns.Status.Phase),
				Age:    formatAge(ns.CreationTimestamp.Time),
				Labels: ns.Labels,
			})
		}
		return out, nil
	}

	if IsUnauthorizedError(err) {
		return nil, err
	}

	// Fallback to OpenShift Projects
	if cc.Dynamic != nil {
		gvr := schema.GroupVersionResource{Group: "project.openshift.io", Version: "v1", Resource: "projects"}
		projList, perr := cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{})
		if perr == nil {
			out := make([]NamespaceItem, 0, len(projList.Items))
			for _, p := range projList.Items {
				status := "Active"
				if stMap, ok := p.Object["status"].(map[string]any); ok {
					if phase, ok := stMap["phase"].(string); ok && phase != "" {
						status = phase
					}
				}
				out = append(out, NamespaceItem{
					Name:   p.GetName(),
					Status: status,
					Age:    formatAge(p.GetCreationTimestamp().Time),
					Labels: p.GetLabels(),
				})
			}
			return out, nil
		}
	}
	return nil, err
}

func (cc *ClusterClient) ListLimitRanges(ctx context.Context, namespace string) ([]LimitRangeItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().LimitRanges(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]LimitRangeItem, 0, len(list.Items))
	for _, lr := range list.Items {
		var summaries []string
		for _, item := range lr.Spec.Limits {
			var parts []string
			for k, v := range item.Default {
				parts = append(parts, fmt.Sprintf("default %s=%s", k, v.String()))
			}
			for k, v := range item.Max {
				parts = append(parts, fmt.Sprintf("max %s=%s", k, v.String()))
			}
			for k, v := range item.Min {
				parts = append(parts, fmt.Sprintf("min %s=%s", k, v.String()))
			}
			summaries = append(summaries, fmt.Sprintf("[%s] %s", item.Type, strings.Join(parts, ", ")))
		}
		out = append(out, LimitRangeItem{
			Name:      lr.Name,
			Namespace: lr.Namespace,
			Limits:    summaries,
			Age:       formatAge(lr.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListPodDisruptionBudgets(ctx context.Context, namespace string) ([]PDBItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.PolicyV1().PodDisruptionBudgets(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]PDBItem, 0, len(list.Items))
	for _, pdb := range list.Items {
		minAv := "-"
		if pdb.Spec.MinAvailable != nil {
			minAv = pdb.Spec.MinAvailable.String()
		}
		maxUnav := "-"
		if pdb.Spec.MaxUnavailable != nil {
			maxUnav = pdb.Spec.MaxUnavailable.String()
		}
		out = append(out, PDBItem{
			Name:               pdb.Name,
			Namespace:          pdb.Namespace,
			MinAvailable:       minAv,
			MaxUnavailable:     maxUnav,
			CurrentHealthy:     pdb.Status.CurrentHealthy,
			DesiredHealthy:     pdb.Status.DesiredHealthy,
			AllowedDisruptions: pdb.Status.DisruptionsAllowed,
			Age:                formatAge(pdb.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListEndpointSlices(ctx context.Context, namespace string) ([]EndpointSliceItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.DiscoveryV1().EndpointSlices(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]EndpointSliceItem, 0, len(list.Items))
	for _, es := range list.Items {
		var ports []string
		for _, p := range es.Ports {
			if p.Port != nil {
				proto := "TCP"
				if p.Protocol != nil {
					proto = string(*p.Protocol)
				}
				ports = append(ports, fmt.Sprintf("%d/%s", *p.Port, proto))
			}
		}
		var eps []string
		for _, ep := range es.Endpoints {
			eps = append(eps, ep.Addresses...)
		}
		out = append(out, EndpointSliceItem{
			Name:        es.Name,
			Namespace:   es.Namespace,
			AddressType: string(es.AddressType),
			Ports:       ports,
			Endpoints:   eps,
			Age:         formatAge(es.CreationTimestamp.Time),
		})
	}
	return out, nil
}

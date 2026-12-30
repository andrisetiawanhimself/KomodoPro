package k8s

import (
	"context"
	"fmt"
	"time"

	"k8s.io/apimachinery/pkg/api/resource"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/runtime/schema"
)

// ContainerInfo describes a container inside a Pod.
type ContainerInfo struct {
	Name         string `json:"name"`
	Image        string `json:"image"`
	Ready        bool   `json:"ready"`
	RestartCount int32  `json:"restartCount"`
	State        string `json:"state"`
}

// PodItem represents a Pod with status, container details, and optional metrics-server usage.
type PodItem struct {
	Name          string            `json:"name"`
	Namespace     string            `json:"namespace"`
	Status        string            `json:"status"`
	Ready         string            `json:"ready"`
	Restarts      int32             `json:"restarts"`
	Node          string            `json:"node"`
	PodIP         string            `json:"podIp"`
	CPUMilli      int64             `json:"cpuMilli"`      // -1 if metrics unavailable
	MemoryMiB     int64             `json:"memoryMiB"`     // -1 if metrics unavailable
	CPULimitMilli int64             `json:"cpuLimitMilli"` // sum of limits (or requests fallback)
	MemLimitMiB   int64             `json:"memLimitMiB"`   // sum of limits (or requests fallback)
	CPUPercent    int               `json:"cpuPercent"`
	MemPercent    int               `json:"memPercent"`
	Age           string            `json:"age"`
	CreatedAt     string            `json:"createdAt"`
	Containers    []ContainerInfo   `json:"containers"`
	Labels        map[string]string `json:"labels,omitempty"`
}

type podMetricUsage struct {
	cpuMilli  int64
	memoryMiB int64
}

func (cc *ClusterClient) ListPods(ctx context.Context, namespace string) ([]PodItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()
	ns := nsParam(namespace)

	pods, err := cc.Clientset.CoreV1().Pods(ns).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}

	metricsMap := cc.fetchPodMetrics(cctx, ns)

	out := make([]PodItem, 0, len(pods.Items))
	for _, p := range pods.Items {
		var restarts int32
		var readyCount int
		containers := make([]ContainerInfo, 0, len(p.Spec.Containers))

		statusByName := make(map[string]ContainerInfo)
		for _, cs := range p.Status.ContainerStatuses {
			restarts += cs.RestartCount
			if cs.Ready {
				readyCount++
			}
			state := "Waiting"
			if cs.State.Running != nil {
				state = "Running"
			} else if cs.State.Terminated != nil {
				state = "Terminated (" + cs.State.Terminated.Reason + ")"
			} else if cs.State.Waiting != nil && cs.State.Waiting.Reason != "" {
				state = cs.State.Waiting.Reason
			}
			statusByName[cs.Name] = ContainerInfo{
				Name:         cs.Name,
				Image:        cs.Image,
				Ready:        cs.Ready,
				RestartCount: cs.RestartCount,
				State:        state,
			}
		}

		for _, c := range p.Spec.Containers {
			if ci, ok := statusByName[c.Name]; ok {
				containers = append(containers, ci)
			} else {
				containers = append(containers, ContainerInfo{
					Name:  c.Name,
					Image: c.Image,
					State: "Pending",
				})
			}
		}

		phase := string(p.Status.Phase)
		if p.DeletionTimestamp != nil {
			phase = "Terminating"
		} else {
			for _, cs := range p.Status.ContainerStatuses {
				if cs.State.Waiting != nil && cs.State.Waiting.Reason != "" {
					phase = cs.State.Waiting.Reason
					break
				}
			}
		}

		cpuMilli := int64(-1)
		memMiB := int64(-1)
		if m, ok := metricsMap[p.Namespace+"/"+p.Name]; ok {
			cpuMilli = m.cpuMilli
			memMiB = m.memoryMiB
		}

		var cpuLimitMilli, memLimitMiB int64
		for _, c := range p.Spec.Containers {
			if q, ok := c.Resources.Limits["cpu"]; ok {
				cpuLimitMilli += q.MilliValue()
			} else if q, ok := c.Resources.Requests["cpu"]; ok {
				cpuLimitMilli += q.MilliValue()
			}
			if q, ok := c.Resources.Limits["memory"]; ok {
				memLimitMiB += q.Value() / (1024 * 1024)
			} else if q, ok := c.Resources.Requests["memory"]; ok {
				memLimitMiB += q.Value() / (1024 * 1024)
			}
		}

		cpuPct := 0
		if cpuMilli >= 0 && cpuLimitMilli > 0 {
			cpuPct = int((cpuMilli * 100) / cpuLimitMilli)
			if cpuPct > 100 {
				cpuPct = 100
			}
		}
		memPct := 0
		if memMiB >= 0 && memLimitMiB > 0 {
			memPct = int((memMiB * 100) / memLimitMiB)
			if memPct > 100 {
				memPct = 100
			}
		}

		out = append(out, PodItem{
			Name:          p.Name,
			Namespace:     p.Namespace,
			Status:        phase,
			Ready:         fmt.Sprintf("%d/%d", readyCount, len(p.Spec.Containers)),
			Restarts:      restarts,
			Node:          p.Spec.NodeName,
			PodIP:         p.Status.PodIP,
			CPUMilli:      cpuMilli,
			MemoryMiB:     memMiB,
			CPULimitMilli: cpuLimitMilli,
			MemLimitMiB:   memLimitMiB,
			CPUPercent:    cpuPct,
			MemPercent:    memPct,
			Age:           formatAge(p.CreationTimestamp.Time),
			CreatedAt:     formatWIB(p.CreationTimestamp.Time),
			Containers:    containers,
			Labels:        p.Labels,
		})
	}
	return out, nil
}

func (cc *ClusterClient) DeletePod(ctx context.Context, namespace, name string) error {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	return cc.Clientset.CoreV1().Pods(namespace).Delete(cctx, name, metav1.DeleteOptions{})
}

// ManagePodLifecycle handles stop (scale owner to 0), start (scale owner to 1), restart (delete pod), and delete.
func (cc *ClusterClient) ManagePodLifecycle(ctx context.Context, namespace, name, action string) (string, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()

	switch action {
	case "delete":
		if err := cc.Clientset.CoreV1().Pods(namespace).Delete(cctx, name, metav1.DeleteOptions{}); err != nil {
			return "", err
		}
		return fmt.Sprintf("Pod %s deleted", name), nil

	case "restart":
		if err := cc.Clientset.CoreV1().Pods(namespace).Delete(cctx, name, metav1.DeleteOptions{}); err != nil {
			return "", err
		}
		return fmt.Sprintf("Pod %s restarted (recreating via controller)", name), nil

	case "stop", "start":
		targetReplicas := int32(0)
		if action == "start" {
			targetReplicas = 1
		}
		pod, err := cc.Clientset.CoreV1().Pods(namespace).Get(cctx, name, metav1.GetOptions{})
		if err != nil {
			return "", err
		}
		for _, ref := range pod.OwnerReferences {
			switch ref.Kind {
			case "StatefulSet":
				if err := cc.ScaleWorkload(cctx, "statefulset", namespace, ref.Name, targetReplicas); err != nil {
					return "", err
				}
				return fmt.Sprintf("StatefulSet %s scaled to %d", ref.Name, targetReplicas), nil
			case "ReplicaSet":
				rs, rerr := cc.Clientset.AppsV1().ReplicaSets(namespace).Get(cctx, ref.Name, metav1.GetOptions{})
				if rerr == nil {
					for _, rsRef := range rs.OwnerReferences {
						if rsRef.Kind == "Deployment" {
							if err := cc.ScaleWorkload(cctx, "deployment", namespace, rsRef.Name, targetReplicas); err != nil {
								return "", err
							}
							return fmt.Sprintf("Deployment %s scaled to %d", rsRef.Name, targetReplicas), nil
						}
					}
				}
				if err := cc.ScaleWorkload(cctx, "replicaset", namespace, ref.Name, targetReplicas); err != nil {
					return "", err
				}
				return fmt.Sprintf("ReplicaSet %s scaled to %d", ref.Name, targetReplicas), nil
			}
		}
		if action == "stop" {
			if err := cc.Clientset.CoreV1().Pods(namespace).Delete(cctx, name, metav1.DeleteOptions{}); err != nil {
				return "", err
			}
			return fmt.Sprintf("Standalone pod %s stopped (deleted)", name), nil
		}
		return "", fmt.Errorf("pod %s has no scalable owner controller (Deployment/StatefulSet)", name)

	default:
		return "", fmt.Errorf("unsupported pod action %q", action)
	}
}

func (cc *ClusterClient) fetchPodMetrics(ctx context.Context, ns string) map[string]podMetricUsage {
	out := make(map[string]podMetricUsage)
	if cc.Dynamic == nil {
		return out
	}
	mctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()

	gvr := schema.GroupVersionResource{Group: "metrics.k8s.io", Version: "v1beta1", Resource: "pods"}
	var listRes interface{ UnstructuredContent() map[string]any }
	_ = listRes

	unstructList, err := cc.Dynamic.Resource(gvr).Namespace(ns).List(mctx, metav1.ListOptions{})
	if err != nil || unstructList == nil {
		return out
	}

	for _, item := range unstructList.Items {
		podName := item.GetName()
		podNS := item.GetNamespace()
		containers, ok := item.Object["containers"].([]any)
		if !ok {
			continue
		}
		var totalCPU int64
		var totalMem int64
		for _, rawC := range containers {
			cMap, ok := rawC.(map[string]any)
			if !ok {
				continue
			}
			usage, ok := cMap["usage"].(map[string]any)
			if !ok {
				continue
			}
			if cpuStr, ok := usage["cpu"].(string); ok {
				if q, qerr := resource.ParseQuantity(cpuStr); qerr == nil {
					totalCPU += q.MilliValue()
				}
			}
			if memStr, ok := usage["memory"].(string); ok {
				if q, qerr := resource.ParseQuantity(memStr); qerr == nil {
					totalMem += q.Value() / (1024 * 1024)
				}
			}
		}
		out[podNS+"/"+podName] = podMetricUsage{cpuMilli: totalCPU, memoryMiB: totalMem}
	}
	return out
}

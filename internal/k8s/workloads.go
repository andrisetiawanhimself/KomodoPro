package k8s

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/types"
)

// WorkloadItem is a unified DTO for Deployments, StatefulSets, DaemonSets, ReplicaSets, Jobs, and CronJobs.
type WorkloadItem struct {
	Kind       string            `json:"kind"`
	Name       string            `json:"name"`
	Namespace  string            `json:"namespace"`
	Ready      string            `json:"ready"`
	Replicas   int32             `json:"replicas"`
	Available  int32             `json:"available"`
	Age        string            `json:"age"`
	CreatedAt  string            `json:"createdAt"`
	Images     []string          `json:"images"`
	Schedule   string            `json:"schedule,omitempty"`
	Suspended  bool              `json:"suspended,omitempty"`
	StatusText string            `json:"statusText,omitempty"`
	Labels     map[string]string `json:"labels,omitempty"`
}

func nsParam(ns string) string {
	if ns == "" || strings.EqualFold(ns, "all") || ns == "*" {
		return metav1.NamespaceAll
	}
	return ns
}

func (cc *ClusterClient) ListWorkloads(ctx context.Context, kind, namespace string) ([]WorkloadItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()
	ns := nsParam(namespace)

	switch strings.ToLower(kind) {
	case "deployments", "deployment":
		list, err := cc.Clientset.AppsV1().Deployments(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, d := range list.Items {
			desired := int32(0)
			if d.Spec.Replicas != nil {
				desired = *d.Spec.Replicas
			}
			var imgs []string
			for _, c := range d.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			out = append(out, WorkloadItem{
				Kind:      "Deployment",
				Name:      d.Name,
				Namespace: d.Namespace,
				Ready:     fmt.Sprintf("%d/%d", d.Status.ReadyReplicas, desired),
				Replicas:  desired,
				Available: d.Status.AvailableReplicas,
				Age:       formatAge(d.CreationTimestamp.Time),
				CreatedAt: formatWIB(d.CreationTimestamp.Time),
				Images:    imgs,
				Labels:    d.Labels,
			})
		}
		return out, nil

	case "statefulsets", "statefulset":
		list, err := cc.Clientset.AppsV1().StatefulSets(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, s := range list.Items {
			desired := int32(0)
			if s.Spec.Replicas != nil {
				desired = *s.Spec.Replicas
			}
			var imgs []string
			for _, c := range s.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			out = append(out, WorkloadItem{
				Kind:      "StatefulSet",
				Name:      s.Name,
				Namespace: s.Namespace,
				Ready:     fmt.Sprintf("%d/%d", s.Status.ReadyReplicas, desired),
				Replicas:  desired,
				Available: s.Status.ReadyReplicas,
				Age:       formatAge(s.CreationTimestamp.Time),
				CreatedAt: formatWIB(s.CreationTimestamp.Time),
				Images:    imgs,
				Labels:    s.Labels,
			})
		}
		return out, nil

	case "daemonsets", "daemonset":
		list, err := cc.Clientset.AppsV1().DaemonSets(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, ds := range list.Items {
			var imgs []string
			for _, c := range ds.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			out = append(out, WorkloadItem{
				Kind:      "DaemonSet",
				Name:      ds.Name,
				Namespace: ds.Namespace,
				Ready:     fmt.Sprintf("%d/%d", ds.Status.NumberReady, ds.Status.DesiredNumberScheduled),
				Replicas:  ds.Status.DesiredNumberScheduled,
				Available: ds.Status.NumberAvailable,
				Age:       formatAge(ds.CreationTimestamp.Time),
				CreatedAt: formatWIB(ds.CreationTimestamp.Time),
				Images:    imgs,
				Labels:    ds.Labels,
			})
		}
		return out, nil

	case "replicasets", "replicaset":
		list, err := cc.Clientset.AppsV1().ReplicaSets(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, rs := range list.Items {
			desired := int32(0)
			if rs.Spec.Replicas != nil {
				desired = *rs.Spec.Replicas
			}
			var imgs []string
			for _, c := range rs.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			out = append(out, WorkloadItem{
				Kind:      "ReplicaSet",
				Name:      rs.Name,
				Namespace: rs.Namespace,
				Ready:     fmt.Sprintf("%d/%d", rs.Status.ReadyReplicas, desired),
				Replicas:  desired,
				Available: rs.Status.AvailableReplicas,
				Age:       formatAge(rs.CreationTimestamp.Time),
				CreatedAt: formatWIB(rs.CreationTimestamp.Time),
				Images:    imgs,
				Labels:    rs.Labels,
			})
		}
		return out, nil

	case "jobs", "job":
		list, err := cc.Clientset.BatchV1().Jobs(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, j := range list.Items {
			desired := int32(1)
			if j.Spec.Completions != nil {
				desired = *j.Spec.Completions
			}
			status := "Running"
			if j.Status.Succeeded >= desired {
				status = "Succeeded"
			} else if j.Status.Failed > 0 {
				status = "Failed"
			}
			var imgs []string
			for _, c := range j.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			out = append(out, WorkloadItem{
				Kind:       "Job",
				Name:       j.Name,
				Namespace:  j.Namespace,
				Ready:      fmt.Sprintf("%d/%d", j.Status.Succeeded, desired),
				Replicas:   desired,
				Available:  j.Status.Succeeded,
				Age:        formatAge(j.CreationTimestamp.Time),
				CreatedAt:  formatWIB(j.CreationTimestamp.Time),
				Images:     imgs,
				StatusText: status,
				Labels:     j.Labels,
			})
		}
		return out, nil

	case "cronjobs", "cronjob":
		list, err := cc.Clientset.BatchV1().CronJobs(ns).List(cctx, metav1.ListOptions{})
		if err != nil {
			return nil, err
		}
		out := make([]WorkloadItem, 0, len(list.Items))
		for _, cj := range list.Items {
			suspended := cj.Spec.Suspend != nil && *cj.Spec.Suspend
			var imgs []string
			for _, c := range cj.Spec.JobTemplate.Spec.Template.Spec.Containers {
				imgs = append(imgs, c.Image)
			}
			status := fmt.Sprintf("Active: %d", len(cj.Status.Active))
			if suspended {
				status = "Suspended"
			}
			out = append(out, WorkloadItem{
				Kind:       "CronJob",
				Name:       cj.Name,
				Namespace:  cj.Namespace,
				Ready:      fmt.Sprintf("%d active", len(cj.Status.Active)),
				Age:        formatAge(cj.CreationTimestamp.Time),
				CreatedAt:  formatWIB(cj.CreationTimestamp.Time),
				Images:     imgs,
				Schedule:   cj.Spec.Schedule,
				Suspended:  suspended,
				StatusText: status,
				Labels:     cj.Labels,
			})
		}
		return out, nil

	default:
		return nil, fmt.Errorf("unsupported workload kind %q", kind)
	}
}

// ScaleWorkload updates replica count for Deployment, StatefulSet, or ReplicaSet.
func (cc *ClusterClient) ScaleWorkload(ctx context.Context, kind, namespace, name string, replicas int32) error {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	if replicas < 0 {
		replicas = 0
	}
	patchBytes, _ := json.Marshal(map[string]any{
		"spec": map[string]any{"replicas": replicas},
	})

	switch strings.ToLower(kind) {
	case "deployment", "deployments":
		_, err := cc.Clientset.AppsV1().Deployments(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	case "statefulset", "statefulsets":
		_, err := cc.Clientset.AppsV1().StatefulSets(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	case "replicaset", "replicasets":
		_, err := cc.Clientset.AppsV1().ReplicaSets(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	default:
		return fmt.Errorf("scale not supported for kind %q", kind)
	}
}

// RestartWorkload triggers a rolling restart by patching pod template annotation.
func (cc *ClusterClient) RestartWorkload(ctx context.Context, kind, namespace, name string) error {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()

	patchBytes, _ := json.Marshal(map[string]any{
		"spec": map[string]any{
			"template": map[string]any{
				"metadata": map[string]any{
					"annotations": map[string]string{
						"kubectl.kubernetes.io/restartedAt": time.Now().UTC().Format(time.RFC3339),
					},
				},
			},
		},
	})

	switch strings.ToLower(kind) {
	case "deployment", "deployments":
		_, err := cc.Clientset.AppsV1().Deployments(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	case "statefulset", "statefulsets":
		_, err := cc.Clientset.AppsV1().StatefulSets(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	case "daemonset", "daemonsets":
		_, err := cc.Clientset.AppsV1().DaemonSets(namespace).Patch(cctx, name, types.StrategicMergePatchType, patchBytes, metav1.PatchOptions{})
		return err
	default:
		return fmt.Errorf("rolling restart not supported for kind %q", kind)
	}
}

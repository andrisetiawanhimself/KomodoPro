package k8s

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

type ConfigMapItem struct {
	Name      string            `json:"name"`
	Namespace string            `json:"namespace"`
	Keys      []string          `json:"keys"`
	Data      map[string]string `json:"data"`
	Age       string            `json:"age"`
}

type SecretItem struct {
	Name      string            `json:"name"`
	Namespace string            `json:"namespace"`
	Type      string            `json:"type"`
	Keys      []string          `json:"keys"`
	Data      map[string]string `json:"data"` // UTF-8 decoded values for Reveal toggle
	Age       string            `json:"age"`
}

type PVItem struct {
	Name         string `json:"name"`
	Capacity     string `json:"capacity"`
	AccessModes  string `json:"accessModes"`
	Reclaim      string `json:"reclaimPolicy"`
	Status       string `json:"status"`
	Claim        string `json:"claim"`
	StorageClass string `json:"storageClass"`
	Age          string `json:"age"`
}

type PVCItem struct {
	Name         string `json:"name"`
	Namespace    string `json:"namespace"`
	Status       string `json:"status"`
	Volume       string `json:"volume"`
	Capacity     string `json:"capacity"`
	AccessModes  string `json:"accessModes"`
	StorageClass string `json:"storageClass"`
	Age          string `json:"age"`
}

type StorageClassItem struct {
	Name        string `json:"name"`
	Provisioner string `json:"provisioner"`
	Reclaim     string `json:"reclaimPolicy"`
	BindingMode string `json:"bindingMode"`
	IsDefault   bool   `json:"isDefault"`
	Age         string `json:"age"`
}

type HPAItem struct {
	Name        string `json:"name"`
	Namespace   string `json:"namespace"`
	Reference   string `json:"reference"`
	MinReplicas int32  `json:"minReplicas"`
	MaxReplicas int32  `json:"maxReplicas"`
	Current     int32  `json:"currentReplicas"`
	Desired     int32  `json:"desiredReplicas"`
	Age         string `json:"age"`
}

type ResourceQuotaItem struct {
	Name      string            `json:"name"`
	Namespace string            `json:"namespace"`
	Hard      map[string]string `json:"hard"`
	Used      map[string]string `json:"used"`
	Age       string            `json:"age"`
}

func (cc *ClusterClient) ListConfigMaps(ctx context.Context, namespace string) ([]ConfigMapItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().ConfigMaps(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]ConfigMapItem, 0, len(list.Items))
	for _, cm := range list.Items {
		keys := make([]string, 0, len(cm.Data))
		for k := range cm.Data {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		out = append(out, ConfigMapItem{
			Name:      cm.Name,
			Namespace: cm.Namespace,
			Keys:      keys,
			Data:      cm.Data,
			Age:       formatAge(cm.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListSecrets(ctx context.Context, namespace string) ([]SecretItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().Secrets(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]SecretItem, 0, len(list.Items))
	for _, sec := range list.Items {
		keys := make([]string, 0, len(sec.Data))
		decoded := make(map[string]string, len(sec.Data))
		for k, v := range sec.Data {
			keys = append(keys, k)
			decoded[k] = string(v)
		}
		sort.Strings(keys)
		out = append(out, SecretItem{
			Name:      sec.Name,
			Namespace: sec.Namespace,
			Type:      string(sec.Type),
			Keys:      keys,
			Data:      decoded,
			Age:       formatAge(sec.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListPVs(ctx context.Context) ([]PVItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().PersistentVolumes().List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]PVItem, 0, len(list.Items))
	for _, pv := range list.Items {
		capStr := ""
		if q, ok := pv.Spec.Capacity["storage"]; ok {
			capStr = q.String()
		}
		var modes []string
		for _, m := range pv.Spec.AccessModes {
			modes = append(modes, string(m))
		}
		claim := ""
		if pv.Spec.ClaimRef != nil {
			claim = pv.Spec.ClaimRef.Namespace + "/" + pv.Spec.ClaimRef.Name
		}
		out = append(out, PVItem{
			Name:         pv.Name,
			Capacity:     capStr,
			AccessModes:  strings.Join(modes, ","),
			Reclaim:      string(pv.Spec.PersistentVolumeReclaimPolicy),
			Status:       string(pv.Status.Phase),
			Claim:        claim,
			StorageClass: pv.Spec.StorageClassName,
			Age:          formatAge(pv.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListPVCs(ctx context.Context, namespace string) ([]PVCItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().PersistentVolumeClaims(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]PVCItem, 0, len(list.Items))
	for _, pvc := range list.Items {
		capStr := ""
		if q, ok := pvc.Status.Capacity["storage"]; ok {
			capStr = q.String()
		} else if q, ok := pvc.Spec.Resources.Requests["storage"]; ok {
			capStr = q.String()
		}
		var modes []string
		for _, m := range pvc.Spec.AccessModes {
			modes = append(modes, string(m))
		}
		sc := ""
		if pvc.Spec.StorageClassName != nil {
			sc = *pvc.Spec.StorageClassName
		}
		out = append(out, PVCItem{
			Name:         pvc.Name,
			Namespace:    pvc.Namespace,
			Status:       string(pvc.Status.Phase),
			Volume:       pvc.Spec.VolumeName,
			Capacity:     capStr,
			AccessModes:  strings.Join(modes, ","),
			StorageClass: sc,
			Age:          formatAge(pvc.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListStorageClasses(ctx context.Context) ([]StorageClassItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.StorageV1().StorageClasses().List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]StorageClassItem, 0, len(list.Items))
	for _, sc := range list.Items {
		reclaim := ""
		if sc.ReclaimPolicy != nil {
			reclaim = string(*sc.ReclaimPolicy)
		}
		bind := ""
		if sc.VolumeBindingMode != nil {
			bind = string(*sc.VolumeBindingMode)
		}
		isDef := sc.Annotations["storageclass.kubernetes.io/is-default-class"] == "true" ||
			sc.Annotations["storageclass.beta.kubernetes.io/is-default-class"] == "true"
		out = append(out, StorageClassItem{
			Name:        sc.Name,
			Provisioner: sc.Provisioner,
			Reclaim:     reclaim,
			BindingMode: bind,
			IsDefault:   isDef,
			Age:         formatAge(sc.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListHPAs(ctx context.Context, namespace string) ([]HPAItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.AutoscalingV2().HorizontalPodAutoscalers(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]HPAItem, 0, len(list.Items))
	for _, h := range list.Items {
		minRep := int32(1)
		if h.Spec.MinReplicas != nil {
			minRep = *h.Spec.MinReplicas
		}
		out = append(out, HPAItem{
			Name:        h.Name,
			Namespace:   h.Namespace,
			Reference:   fmt.Sprintf("%s/%s", h.Spec.ScaleTargetRef.Kind, h.Spec.ScaleTargetRef.Name),
			MinReplicas: minRep,
			MaxReplicas: h.Spec.MaxReplicas,
			Current:     h.Status.CurrentReplicas,
			Desired:     h.Status.DesiredReplicas,
			Age:         formatAge(h.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListResourceQuotas(ctx context.Context, namespace string) ([]ResourceQuotaItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().ResourceQuotas(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]ResourceQuotaItem, 0, len(list.Items))
	for _, rq := range list.Items {
		hard := make(map[string]string)
		for k, v := range rq.Status.Hard {
			hard[string(k)] = v.String()
		}
		used := make(map[string]string)
		for k, v := range rq.Status.Used {
			used[string(k)] = v.String()
		}
		out = append(out, ResourceQuotaItem{
			Name:      rq.Name,
			Namespace: rq.Namespace,
			Hard:      hard,
			Used:      used,
			Age:       formatAge(rq.CreationTimestamp.Time),
		})
	}
	return out, nil
}

package k8s

import (
	"context"
	"fmt"
	"strings"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/apis/meta/v1/unstructured"
	"k8s.io/apimachinery/pkg/runtime/schema"
	"k8s.io/apimachinery/pkg/types"
	"sigs.k8s.io/yaml"
)

func resolveGVR(kind string) (schema.GroupVersionResource, bool, error) {
	switch strings.ToLower(strings.TrimSpace(kind)) {
	case "pod", "pods":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "pods"}, true, nil
	case "deployment", "deployments":
		return schema.GroupVersionResource{Group: "apps", Version: "v1", Resource: "deployments"}, true, nil
	case "statefulset", "statefulsets":
		return schema.GroupVersionResource{Group: "apps", Version: "v1", Resource: "statefulsets"}, true, nil
	case "daemonset", "daemonsets":
		return schema.GroupVersionResource{Group: "apps", Version: "v1", Resource: "daemonsets"}, true, nil
	case "replicaset", "replicasets":
		return schema.GroupVersionResource{Group: "apps", Version: "v1", Resource: "replicasets"}, true, nil
	case "job", "jobs":
		return schema.GroupVersionResource{Group: "batch", Version: "v1", Resource: "jobs"}, true, nil
	case "cronjob", "cronjobs":
		return schema.GroupVersionResource{Group: "batch", Version: "v1", Resource: "cronjobs"}, true, nil
	case "service", "services":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "services"}, true, nil
	case "ingress", "ingresses":
		return schema.GroupVersionResource{Group: "networking.k8s.io", Version: "v1", Resource: "ingresses"}, true, nil
	case "route", "routes":
		return schema.GroupVersionResource{Group: "route.openshift.io", Version: "v1", Resource: "routes"}, true, nil
	case "networkpolicy", "networkpolicies":
		return schema.GroupVersionResource{Group: "networking.k8s.io", Version: "v1", Resource: "networkpolicies"}, true, nil
	case "configmap", "configmaps":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "configmaps"}, true, nil
	case "secret", "secrets":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "secrets"}, true, nil
	case "persistentvolumeclaim", "persistentvolumeclaims", "pvc":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "persistentvolumeclaims"}, true, nil
	case "persistentvolume", "persistentvolumes", "pv":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "persistentvolumes"}, false, nil
	case "storageclass", "storageclasses", "sc":
		return schema.GroupVersionResource{Group: "storage.k8s.io", Version: "v1", Resource: "storageclasses"}, false, nil
	case "horizontalpodautoscaler", "horizontalpodautoscalers", "hpa":
		return schema.GroupVersionResource{Group: "autoscaling", Version: "v2", Resource: "horizontalpodautoscalers"}, true, nil
	case "resourcequota", "resourcequotas":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "resourcequotas"}, true, nil
	case "node", "nodes":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "nodes"}, false, nil
	case "namespace", "namespaces":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "namespaces"}, false, nil
	case "limitrange", "limitranges":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "limitranges"}, true, nil
	case "poddisruptionbudget", "poddisruptionbudgets", "pdb":
		return schema.GroupVersionResource{Group: "policy", Version: "v1", Resource: "poddisruptionbudgets"}, true, nil
	case "endpointslice", "endpointslices":
		return schema.GroupVersionResource{Group: "discovery.k8s.io", Version: "v1", Resource: "endpointslices"}, true, nil
	case "serviceaccount", "serviceaccounts", "sa":
		return schema.GroupVersionResource{Group: "", Version: "v1", Resource: "serviceaccounts"}, true, nil
	case "role", "roles":
		return schema.GroupVersionResource{Group: "rbac.authorization.k8s.io", Version: "v1", Resource: "roles"}, true, nil
	case "rolebinding", "rolebindings":
		return schema.GroupVersionResource{Group: "rbac.authorization.k8s.io", Version: "v1", Resource: "rolebindings"}, true, nil
	case "clusterrole", "clusterroles":
		return schema.GroupVersionResource{Group: "rbac.authorization.k8s.io", Version: "v1", Resource: "clusterroles"}, false, nil
	case "clusterrolebinding", "clusterrolebindings":
		return schema.GroupVersionResource{Group: "rbac.authorization.k8s.io", Version: "v1", Resource: "clusterrolebindings"}, false, nil
	case "securitycontextconstraints", "securitycontextconstraint", "scc":
		return schema.GroupVersionResource{Group: "security.openshift.io", Version: "v1", Resource: "securitycontextconstraints"}, false, nil
	case "deploymentconfig", "deploymentconfigs", "dc":
		return schema.GroupVersionResource{Group: "apps.openshift.io", Version: "v1", Resource: "deploymentconfigs"}, true, nil
	case "buildconfig", "buildconfigs", "bc":
		return schema.GroupVersionResource{Group: "build.openshift.io", Version: "v1", Resource: "buildconfigs"}, true, nil
	case "build", "builds":
		return schema.GroupVersionResource{Group: "build.openshift.io", Version: "v1", Resource: "builds"}, true, nil
	case "imagestream", "imagestreams", "is":
		return schema.GroupVersionResource{Group: "image.openshift.io", Version: "v1", Resource: "imagestreams"}, true, nil
	case "clusteroperator", "clusteroperators", "co":
		return schema.GroupVersionResource{Group: "config.openshift.io", Version: "v1", Resource: "clusteroperators"}, false, nil
	case "customresourcedefinition", "customresourcedefinitions", "crd", "crds":
		return schema.GroupVersionResource{Group: "apiextensions.k8s.io", Version: "v1", Resource: "customresourcedefinitions"}, false, nil
	default:
		return schema.GroupVersionResource{}, false, fmt.Errorf("unsupported resource kind %q", kind)
	}
}

// GetResourceYAML fetches any supported Kubernetes/OKD resource as clean YAML.
func (cc *ClusterClient) GetResourceYAML(ctx context.Context, kind, namespace, name string) (string, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()

	gvr, namespaced, err := resolveGVR(kind)
	if err != nil {
		return "", err
	}

	var obj *unstructured.Unstructured
	if namespaced {
		obj, err = cc.Dynamic.Resource(gvr).Namespace(namespace).Get(cctx, name, metav1.GetOptions{})
	} else {
		obj, err = cc.Dynamic.Resource(gvr).Get(cctx, name, metav1.GetOptions{})
	}
	if err != nil {
		return "", err
	}

	// Strip noisy managedFields for clean readability & editing
	unstructured.RemoveNestedField(obj.Object, "metadata", "managedFields")

	b, err := yaml.Marshal(obj.Object)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// ApplyResourceYAML applies (creates or updates via Server-Side Apply / Replace) a YAML manifest.
func (cc *ClusterClient) ApplyResourceYAML(ctx context.Context, yamlText string) (string, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()

	var objMap map[string]any
	if err := yaml.Unmarshal([]byte(yamlText), &objMap); err != nil {
		return "", fmt.Errorf("parse YAML: %w", err)
	}

	obj := &unstructured.Unstructured{Object: objMap}
	kind := obj.GetKind()
	name := obj.GetName()
	ns := obj.GetNamespace()
	if kind == "" || name == "" {
		return "", fmt.Errorf("YAML must specify kind and metadata.name")
	}

	gvr, namespaced, err := resolveGVR(kind)
	if err != nil {
		return "", err
	}

	jsonBytes, err := obj.MarshalJSON()
	if err != nil {
		return "", err
	}

	force := true
	opts := metav1.PatchOptions{
		FieldManager: "komodopro",
		Force:        &force,
	}

	if namespaced {
		if ns == "" {
			ns = "default"
		}
		_, err = cc.Dynamic.Resource(gvr).Namespace(ns).Patch(cctx, name, types.ApplyPatchType, jsonBytes, opts)
	} else {
		_, err = cc.Dynamic.Resource(gvr).Patch(cctx, name, types.ApplyPatchType, jsonBytes, opts)
	}
	if err != nil {
		// Fallback to Update if Server-Side Apply is disabled on older clusters
		if namespaced {
			_, err = cc.Dynamic.Resource(gvr).Namespace(ns).Update(cctx, obj, metav1.UpdateOptions{})
		} else {
			_, err = cc.Dynamic.Resource(gvr).Update(cctx, obj, metav1.UpdateOptions{})
		}
		if err != nil {
			return "", fmt.Errorf("apply %s/%s: %w", kind, name, err)
		}
	}

	return fmt.Sprintf("%s/%s applied successfully", kind, name), nil
}

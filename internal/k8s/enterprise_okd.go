package k8s

import (
	"bytes"
	"compress/gzip"
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"sort"
	"strings"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/apimachinery/pkg/apis/meta/v1/unstructured"
	"k8s.io/apimachinery/pkg/runtime/schema"
	"sigs.k8s.io/yaml"
)

// --- Access Control (RBAC + OKD SCC) ---

type ServiceAccountItem struct {
	Name      string `json:"name"`
	Namespace string `json:"namespace"`
	Secrets   int    `json:"secrets"`
	Age       string `json:"age"`
}

type RoleItem struct {
	Name      string `json:"name"`
	Namespace string `json:"namespace"`
	Rules     int    `json:"rules"`
	Age       string `json:"age"`
}

type RoleBindingItem struct {
	Name      string   `json:"name"`
	Namespace string   `json:"namespace"`
	RoleRef   string   `json:"roleRef"`
	Subjects  []string `json:"subjects"`
	Age       string   `json:"age"`
}

type SCCItem struct {
	Name            string `json:"name"`
	Priority        string `json:"priority"`
	AllowPrivileged bool   `json:"allowPrivileged"`
	RunAsUser       string `json:"runAsUser"`
	FSGroup         string `json:"fsGroup"`
	Age             string `json:"age"`
}

// --- OKD / OpenShift Platform ---

type DeploymentConfigItem struct {
	Name          string `json:"name"`
	Namespace     string `json:"namespace"`
	Ready         string `json:"ready"`
	LatestVersion int64  `json:"latestVersion"`
	Age           string `json:"age"`
}

type BuildConfigItem struct {
	Name          string `json:"name"`
	Namespace     string `json:"namespace"`
	Strategy      string `json:"strategy"`
	SourceType    string `json:"sourceType"`
	LatestVersion int64  `json:"latestVersion"`
	Age           string `json:"age"`
}

type BuildItem struct {
	Name      string `json:"name"`
	Namespace string `json:"namespace"`
	Phase     string `json:"phase"`
	Strategy  string `json:"strategy"`
	Age       string `json:"age"`
}

type ImageStreamItem struct {
	Name       string   `json:"name"`
	Namespace  string   `json:"namespace"`
	DockerRepo string   `json:"dockerRepo"`
	Tags       []string `json:"tags"`
	Age        string   `json:"age"`
}

type ClusterOperatorItem struct {
	Name        string `json:"name"`
	Version     string `json:"version"`
	Available   string `json:"available"`
	Progressing string `json:"progressing"`
	Degraded    string `json:"degraded"`
	Age         string `json:"age"`
}

// --- CRDs & Helm ---

type CRDItem struct {
	Name    string `json:"name"`
	Group   string `json:"group"`
	Version string `json:"version"`
	Kind    string `json:"kind"`
	Plural  string `json:"plural"`
	Scope   string `json:"scope"`
	Age     string `json:"age"`
}

type CRDInstanceItem struct {
	Name      string `json:"name"`
	Namespace string `json:"namespace"`
	Kind      string `json:"kind"`
	Age       string `json:"age"`
}

type HelmReleaseItem struct {
	Name       string `json:"name"`
	Namespace  string `json:"namespace"`
	Revision   int    `json:"revision"`
	Status     string `json:"status"`
	Chart      string `json:"chart"`
	AppVersion string `json:"appVersion"`
	Updated    string `json:"updated"`
	Age        string `json:"age"`
}

func (cc *ClusterClient) ListServiceAccounts(ctx context.Context, namespace string) ([]ServiceAccountItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().ServiceAccounts(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]ServiceAccountItem, 0, len(list.Items))
	for _, sa := range list.Items {
		out = append(out, ServiceAccountItem{
			Name:      sa.Name,
			Namespace: sa.Namespace,
			Secrets:   len(sa.Secrets),
			Age:       formatAge(sa.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListRoles(ctx context.Context, namespace string) ([]RoleItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.RbacV1().Roles(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]RoleItem, 0, len(list.Items))
	for _, r := range list.Items {
		out = append(out, RoleItem{
			Name:      r.Name,
			Namespace: r.Namespace,
			Rules:     len(r.Rules),
			Age:       formatAge(r.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListRoleBindings(ctx context.Context, namespace string) ([]RoleBindingItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.RbacV1().RoleBindings(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]RoleBindingItem, 0, len(list.Items))
	for _, rb := range list.Items {
		var subs []string
		for _, s := range rb.Subjects {
			if s.Namespace != "" {
				subs = append(subs, fmt.Sprintf("%s:%s/%s", s.Kind, s.Namespace, s.Name))
			} else {
				subs = append(subs, fmt.Sprintf("%s:%s", s.Kind, s.Name))
			}
		}
		out = append(out, RoleBindingItem{
			Name:      rb.Name,
			Namespace: rb.Namespace,
			RoleRef:   fmt.Sprintf("%s/%s", rb.RoleRef.Kind, rb.RoleRef.Name),
			Subjects:  subs,
			Age:       formatAge(rb.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListClusterRoles(ctx context.Context) ([]RoleItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.RbacV1().ClusterRoles().List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]RoleItem, 0, len(list.Items))
	for _, cr := range list.Items {
		out = append(out, RoleItem{
			Name:  cr.Name,
			Rules: len(cr.Rules),
			Age:   formatAge(cr.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListClusterRoleBindings(ctx context.Context) ([]RoleBindingItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	list, err := cc.Clientset.RbacV1().ClusterRoleBindings().List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]RoleBindingItem, 0, len(list.Items))
	for _, crb := range list.Items {
		var subs []string
		for _, s := range crb.Subjects {
			if s.Namespace != "" {
				subs = append(subs, fmt.Sprintf("%s:%s/%s", s.Kind, s.Namespace, s.Name))
			} else {
				subs = append(subs, fmt.Sprintf("%s:%s", s.Kind, s.Name))
			}
		}
		out = append(out, RoleBindingItem{
			Name:     crb.Name,
			RoleRef:  fmt.Sprintf("%s/%s", crb.RoleRef.Kind, crb.RoleRef.Name),
			Subjects: subs,
			Age:      formatAge(crb.CreationTimestamp.Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListSCCs(ctx context.Context) ([]SCCItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "security.openshift.io", Version: "v1", Resource: "securitycontextconstraints"}
	list, err := cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []SCCItem{}, nil
	}
	out := make([]SCCItem, 0, len(list.Items))
	for _, item := range list.Items {
		prio := "-"
		if p, ok := item.Object["priority"]; ok && p != nil {
			prio = fmt.Sprintf("%v", p)
		}
		priv, _ := item.Object["allowPrivilegedContainer"].(bool)
		runAs := "-"
		if m, ok := item.Object["runAsUser"].(map[string]any); ok {
			if t, ok := m["type"].(string); ok {
				runAs = t
			}
		}
		fsGrp := "-"
		if m, ok := item.Object["fsGroup"].(map[string]any); ok {
			if t, ok := m["type"].(string); ok {
				fsGrp = t
			}
		}
		out = append(out, SCCItem{
			Name:            item.GetName(),
			Priority:        prio,
			AllowPrivileged: priv,
			RunAsUser:       runAs,
			FSGroup:         fsGrp,
			Age:             formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListDeploymentConfigs(ctx context.Context, namespace string) ([]DeploymentConfigItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "apps.openshift.io", Version: "v1", Resource: "deploymentconfigs"}
	list, err := cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []DeploymentConfigItem{}, nil
	}
	out := make([]DeploymentConfigItem, 0, len(list.Items))
	for _, item := range list.Items {
		spec, _ := item.Object["spec"].(map[string]any)
		status, _ := item.Object["status"].(map[string]any)
		rep := toInt64(spec["replicas"])
		ready := toInt64(status["readyReplicas"])
		ver := toInt64(status["latestVersion"])
		out = append(out, DeploymentConfigItem{
			Name:          item.GetName(),
			Namespace:     item.GetNamespace(),
			Ready:         fmt.Sprintf("%d/%d", ready, rep),
			LatestVersion: ver,
			Age:           formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListBuildConfigs(ctx context.Context, namespace string) ([]BuildConfigItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "build.openshift.io", Version: "v1", Resource: "buildconfigs"}
	list, err := cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []BuildConfigItem{}, nil
	}
	out := make([]BuildConfigItem, 0, len(list.Items))
	for _, item := range list.Items {
		spec, _ := item.Object["spec"].(map[string]any)
		status, _ := item.Object["status"].(map[string]any)
		stratMap, _ := spec["strategy"].(map[string]any)
		srcMap, _ := spec["source"].(map[string]any)
		strat, _ := stratMap["type"].(string)
		srcType, _ := srcMap["type"].(string)
		out = append(out, BuildConfigItem{
			Name:          item.GetName(),
			Namespace:     item.GetNamespace(),
			Strategy:      strat,
			SourceType:    srcType,
			LatestVersion: toInt64(status["lastVersion"]),
			Age:           formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListBuilds(ctx context.Context, namespace string) ([]BuildItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "build.openshift.io", Version: "v1", Resource: "builds"}
	list, err := cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []BuildItem{}, nil
	}
	out := make([]BuildItem, 0, len(list.Items))
	for _, item := range list.Items {
		spec, _ := item.Object["spec"].(map[string]any)
		status, _ := item.Object["status"].(map[string]any)
		stratMap, _ := spec["strategy"].(map[string]any)
		strat, _ := stratMap["type"].(string)
		phase, _ := status["phase"].(string)
		out = append(out, BuildItem{
			Name:      item.GetName(),
			Namespace: item.GetNamespace(),
			Phase:     phase,
			Strategy:  strat,
			Age:       formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListImageStreams(ctx context.Context, namespace string) ([]ImageStreamItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "image.openshift.io", Version: "v1", Resource: "imagestreams"}
	list, err := cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []ImageStreamItem{}, nil
	}
	out := make([]ImageStreamItem, 0, len(list.Items))
	for _, item := range list.Items {
		status, _ := item.Object["status"].(map[string]any)
		repo, _ := status["dockerImageRepository"].(string)
		var tags []string
		if rawTags, ok := status["tags"].([]any); ok {
			for _, rt := range rawTags {
				if tm, ok := rt.(map[string]any); ok {
					if tn, ok := tm["tag"].(string); ok {
						tags = append(tags, tn)
					}
				}
			}
		}
		out = append(out, ImageStreamItem{
			Name:       item.GetName(),
			Namespace:  item.GetNamespace(),
			DockerRepo: repo,
			Tags:       tags,
			Age:        formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListClusterOperators(ctx context.Context) ([]ClusterOperatorItem, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "config.openshift.io", Version: "v1", Resource: "clusteroperators"}
	list, err := cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{})
	if err != nil {
		if IsUnauthorizedError(err) {
			return nil, err
		}
		return []ClusterOperatorItem{}, nil
	}
	out := make([]ClusterOperatorItem, 0, len(list.Items))
	for _, item := range list.Items {
		status, _ := item.Object["status"].(map[string]any)
		ver := "-"
		if vers, ok := status["versions"].([]any); ok && len(vers) > 0 {
			if vm, ok := vers[0].(map[string]any); ok {
				if v, ok := vm["version"].(string); ok {
					ver = v
				}
			}
		}
		avail, prog, deg := "Unknown", "Unknown", "Unknown"
		if conds, ok := status["conditions"].([]any); ok {
			for _, rc := range conds {
				cm, ok := rc.(map[string]any)
				if !ok {
					continue
				}
				t, _ := cm["type"].(string)
				s, _ := cm["status"].(string)
				switch t {
				case "Available":
					avail = s
				case "Progressing":
					prog = s
				case "Degraded":
					deg = s
				}
			}
		}
		out = append(out, ClusterOperatorItem{
			Name:        item.GetName(),
			Version:     ver,
			Available:   avail,
			Progressing: prog,
			Degraded:    deg,
			Age:         formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) ListCRDs(ctx context.Context) ([]CRDItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: "apiextensions.k8s.io", Version: "v1", Resource: "customresourcedefinitions"}
	list, err := cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}
	out := make([]CRDItem, 0, len(list.Items))
	for _, item := range list.Items {
		spec, _ := item.Object["spec"].(map[string]any)
		grp, _ := spec["group"].(string)
		scope, _ := spec["scope"].(string)
		names, _ := spec["names"].(map[string]any)
		kind, _ := names["kind"].(string)
		plural, _ := names["plural"].(string)
		ver := ""
		if vers, ok := spec["versions"].([]any); ok {
			for _, rv := range vers {
				if vm, ok := rv.(map[string]any); ok {
					served, _ := vm["served"].(bool)
					storage, _ := vm["storage"].(bool)
					vn, _ := vm["name"].(string)
					if storage || (served && ver == "") {
						ver = vn
					}
				}
			}
		}
		out = append(out, CRDItem{
			Name:    item.GetName(),
			Group:   grp,
			Version: ver,
			Kind:    kind,
			Plural:  plural,
			Scope:   scope,
			Age:     formatAge(item.GetCreationTimestamp().Time),
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out, nil
}

func (cc *ClusterClient) ListCRDInstances(ctx context.Context, group, version, plural, scope, namespace string) ([]CRDInstanceItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: group, Version: version, Resource: plural}
	var list *unstructured.UnstructuredList
	var err error
	if strings.EqualFold(scope, "Namespaced") {
		list, err = cc.Dynamic.Resource(gvr).Namespace(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	} else {
		list, err = cc.Dynamic.Resource(gvr).List(cctx, metav1.ListOptions{})
	}
	if err != nil {
		return nil, err
	}
	out := make([]CRDInstanceItem, 0, len(list.Items))
	for _, item := range list.Items {
		out = append(out, CRDInstanceItem{
			Name:      item.GetName(),
			Namespace: item.GetNamespace(),
			Kind:      item.GetKind(),
			Age:       formatAge(item.GetCreationTimestamp().Time),
		})
	}
	return out, nil
}

func (cc *ClusterClient) GetDynamicResourceYAML(ctx context.Context, group, version, plural, namespace, name string) (string, error) {
	cctx, cancel := WithTimeout(ctx, 12*time.Second)
	defer cancel()
	gvr := schema.GroupVersionResource{Group: group, Version: version, Resource: plural}
	var obj *unstructured.Unstructured
	var err error
	if namespace != "" {
		obj, err = cc.Dynamic.Resource(gvr).Namespace(namespace).Get(cctx, name, metav1.GetOptions{})
	} else {
		obj, err = cc.Dynamic.Resource(gvr).Get(cctx, name, metav1.GetOptions{})
	}
	if err != nil {
		return "", err
	}
	unstructured.RemoveNestedField(obj.Object, "metadata", "managedFields")
	b, err := yaml.Marshal(obj.Object)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

// ListHelmReleases decodes Helm v3 release secrets (sh.helm.release.v1.*) using Go stdlib (0 extra dependencies).
func (cc *ClusterClient) ListHelmReleases(ctx context.Context, namespace string) ([]HelmReleaseItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()
	list, err := cc.Clientset.CoreV1().Secrets(nsParam(namespace)).List(cctx, metav1.ListOptions{
		LabelSelector: "owner=helm",
	})
	if err != nil {
		return nil, err
	}

	latest := make(map[string]HelmReleaseItem)
	for _, sec := range list.Items {
		rawRel, ok := sec.Data["release"]
		if !ok || len(rawRel) == 0 {
			continue
		}
		decoded, err := decodeHelmReleaseSecret(rawRel)
		if err != nil {
			continue
		}
		key := sec.Namespace + "/" + decoded.Name
		if cur, exists := latest[key]; !exists || decoded.Version > cur.Revision {
			chartLabel := "-"
			appVer := "-"
			if decoded.Chart.Metadata.Name != "" {
				chartLabel = fmt.Sprintf("%s-%s", decoded.Chart.Metadata.Name, decoded.Chart.Metadata.Version)
				appVer = decoded.Chart.Metadata.AppVersion
			}
			latest[key] = HelmReleaseItem{
				Name:       decoded.Name,
				Namespace:  sec.Namespace,
				Revision:   decoded.Version,
				Status:     decoded.Info.Status,
				Chart:      chartLabel,
				AppVersion: appVer,
				Updated:    formatWIB(sec.CreationTimestamp.Time),
				Age:        formatAge(sec.CreationTimestamp.Time),
			}
		}
	}

	out := make([]HelmReleaseItem, 0, len(latest))
	for _, item := range latest {
		out = append(out, item)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out, nil
}

type helmReleasePayload struct {
	Name    string `json:"name"`
	Version int    `json:"version"`
	Info    struct {
		Status string `json:"status"`
	} `json:"info"`
	Chart struct {
		Metadata struct {
			Name       string `json:"name"`
			Version    string `json:"version"`
			AppVersion string `json:"appVersion"`
		} `json:"metadata"`
	} `json:"chart"`
}

func decodeHelmReleaseSecret(raw []byte) (*helmReleasePayload, error) {
	// Helm v3 stores base64(gzip(json)) inside Secret.Data["release"] (already base64-decoded once by client-go)
	gzBytes, err := base64.StdEncoding.DecodeString(string(raw))
	if err != nil {
		gzBytes = raw
	}
	gr, err := gzip.NewReader(bytes.NewReader(gzBytes))
	if err != nil {
		return nil, err
	}
	defer gr.Close()
	jsonBytes, err := io.ReadAll(gr)
	if err != nil {
		return nil, err
	}
	var out helmReleasePayload
	if err := json.Unmarshal(jsonBytes, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

func toInt64(v any) int64 {
	switch n := v.(type) {
	case int64:
		return n
	case float64:
		return int64(n)
	case int:
		return int64(n)
	default:
		return 0
	}
}

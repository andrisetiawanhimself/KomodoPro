package bindings

import (
	"context"
	"fmt"

	"KomodoPro/internal/k8s"
	"KomodoPro/internal/storage"
)

type ResourceAPI struct {
	ctx     context.Context
	manager *k8s.Manager
	audit   *storage.AuditRepo
}

func NewResourceAPI(manager *k8s.Manager, audit *storage.AuditRepo) *ResourceAPI {
	return &ResourceAPI{manager: manager, audit: audit}
}

func (a *ResourceAPI) SetContext(ctx context.Context) {
	a.ctx = ctx
}

func (a *ResourceAPI) ListWorkloads(clusterID, kind, namespace string) ([]k8s.WorkloadItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListWorkloads(a.ctx, kind, namespace)
}

func (a *ResourceAPI) ScaleWorkload(clusterID, kind, namespace, name string, replicas int32) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	if err := cc.ScaleWorkload(a.ctx, kind, namespace, name, replicas); err != nil {
		return err
	}
	a.audit.Record(clusterID, namespace, "SCALE", kind, name, fmt.Sprintf("Scaled to %d replicas", replicas))
	return nil
}

func (a *ResourceAPI) RestartWorkload(clusterID, kind, namespace, name string) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	if err := cc.RestartWorkload(a.ctx, kind, namespace, name); err != nil {
		return err
	}
	a.audit.Record(clusterID, namespace, "ROLLOUT_RESTART", kind, name, "Triggered rolling restart")
	return nil
}

func (a *ResourceAPI) ListPods(clusterID, namespace string) ([]k8s.PodItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListPods(a.ctx, namespace)
}

func (a *ResourceAPI) DeletePod(clusterID, namespace, name string) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	if err := cc.DeletePod(a.ctx, namespace, name); err != nil {
		return err
	}
	a.audit.Record(clusterID, namespace, "DELETE_POD", "Pod", name, "Deleted pod")
	return nil
}

func (a *ResourceAPI) ManagePodLifecycle(clusterID, namespace, name, action string) (string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return "", err
	}
	msg, err := cc.ManagePodLifecycle(a.ctx, namespace, name, action)
	if err != nil {
		return "", err
	}
	a.audit.Record(clusterID, namespace, "POD_"+action, "Pod", name, msg)
	return msg, nil
}

func (a *ResourceAPI) ListServices(clusterID, namespace string) ([]k8s.ServiceItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListServices(a.ctx, namespace)
}

func (a *ResourceAPI) ListIngresses(clusterID, namespace string) ([]k8s.IngressItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListIngresses(a.ctx, namespace)
}

func (a *ResourceAPI) ListRoutes(clusterID, namespace string) ([]k8s.RouteItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListRoutes(a.ctx, namespace)
}

func (a *ResourceAPI) ListNetworkPolicies(clusterID, namespace string) ([]k8s.NetworkPolicyItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListNetworkPolicies(a.ctx, namespace)
}

func (a *ResourceAPI) ListConfigMaps(clusterID, namespace string) ([]k8s.ConfigMapItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListConfigMaps(a.ctx, namespace)
}

func (a *ResourceAPI) ListSecrets(clusterID, namespace string) ([]k8s.SecretItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListSecrets(a.ctx, namespace)
}

func (a *ResourceAPI) ListPVs(clusterID string) ([]k8s.PVItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListPVs(a.ctx)
}

func (a *ResourceAPI) ListPVCs(clusterID, namespace string) ([]k8s.PVCItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListPVCs(a.ctx, namespace)
}

func (a *ResourceAPI) ListStorageClasses(clusterID string) ([]k8s.StorageClassItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListStorageClasses(a.ctx)
}

func (a *ResourceAPI) ListHPAs(clusterID, namespace string) ([]k8s.HPAItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListHPAs(a.ctx, namespace)
}

func (a *ResourceAPI) ListResourceQuotas(clusterID, namespace string) ([]k8s.ResourceQuotaItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListResourceQuotas(a.ctx, namespace)
}

func (a *ResourceAPI) ListEvents(clusterID, namespace string) ([]k8s.EventItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListEvents(a.ctx, namespace)
}

func (a *ResourceAPI) GetResourceYAML(clusterID, kind, namespace, name string) (string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return "", err
	}
	return cc.GetResourceYAML(a.ctx, kind, namespace, name)
}

func (a *ResourceAPI) ApplyResourceYAML(clusterID, yamlText string) (string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return "", err
	}
	msg, err := cc.ApplyResourceYAML(a.ctx, yamlText)
	if err != nil {
		return "", err
	}
	a.audit.Record(clusterID, "", "APPLY_YAML", "Manifest", "yaml-editor", msg)
	return msg, nil
}

func (a *ResourceAPI) ListLocalAuditLogs(clusterID string, limit int) ([]storage.LocalAuditLog, error) {
	return a.audit.ListByCluster(clusterID, limit)
}

func (a *ResourceAPI) GetClusterOverview(clusterID, namespace string) (*k8s.ClusterOverview, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.GetClusterOverview(a.ctx, namespace)
}

func (a *ResourceAPI) ListNodes(clusterID string) ([]k8s.NodeItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListNodes(a.ctx)
}

func (a *ResourceAPI) CordonNode(clusterID, nodeName string, cordon bool) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	if err := cc.CordonNode(a.ctx, nodeName, cordon); err != nil {
		return err
	}
	act := "UNCORDON_NODE"
	if cordon {
		act = "CORDON_NODE"
	}
	a.audit.Record(clusterID, "", act, "Node", nodeName, fmt.Sprintf("cordon=%v", cordon))
	return nil
}

func (a *ResourceAPI) DrainNode(clusterID, nodeName string) (string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return "", err
	}
	msg, err := cc.DrainNode(a.ctx, nodeName)
	if err != nil {
		return "", err
	}
	a.audit.Record(clusterID, "", "DRAIN_NODE", "Node", nodeName, msg)
	return msg, nil
}

func (a *ResourceAPI) ListNamespacesDetailed(clusterID string) ([]k8s.NamespaceItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListNamespacesDetailed(a.ctx)
}

func (a *ResourceAPI) ListLimitRanges(clusterID, namespace string) ([]k8s.LimitRangeItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListLimitRanges(a.ctx, namespace)
}

func (a *ResourceAPI) ListPodDisruptionBudgets(clusterID, namespace string) ([]k8s.PDBItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListPodDisruptionBudgets(a.ctx, namespace)
}

func (a *ResourceAPI) ListEndpointSlices(clusterID, namespace string) ([]k8s.EndpointSliceItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListEndpointSlices(a.ctx, namespace)
}

func (a *ResourceAPI) ListServiceAccounts(clusterID, namespace string) ([]k8s.ServiceAccountItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListServiceAccounts(a.ctx, namespace)
}

func (a *ResourceAPI) ListRoles(clusterID, namespace string) ([]k8s.RoleItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListRoles(a.ctx, namespace)
}

func (a *ResourceAPI) ListRoleBindings(clusterID, namespace string) ([]k8s.RoleBindingItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListRoleBindings(a.ctx, namespace)
}

func (a *ResourceAPI) ListClusterRoles(clusterID string) ([]k8s.RoleItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListClusterRoles(a.ctx)
}

func (a *ResourceAPI) ListClusterRoleBindings(clusterID string) ([]k8s.RoleBindingItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListClusterRoleBindings(a.ctx)
}

func (a *ResourceAPI) ListSCCs(clusterID string) ([]k8s.SCCItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListSCCs(a.ctx)
}

func (a *ResourceAPI) ListDeploymentConfigs(clusterID, namespace string) ([]k8s.DeploymentConfigItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListDeploymentConfigs(a.ctx, namespace)
}

func (a *ResourceAPI) ListBuildConfigs(clusterID, namespace string) ([]k8s.BuildConfigItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListBuildConfigs(a.ctx, namespace)
}

func (a *ResourceAPI) ListBuilds(clusterID, namespace string) ([]k8s.BuildItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListBuilds(a.ctx, namespace)
}

func (a *ResourceAPI) ListImageStreams(clusterID, namespace string) ([]k8s.ImageStreamItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListImageStreams(a.ctx, namespace)
}

func (a *ResourceAPI) ListClusterOperators(clusterID string) ([]k8s.ClusterOperatorItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListClusterOperators(a.ctx)
}

func (a *ResourceAPI) ListCRDs(clusterID string) ([]k8s.CRDItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListCRDs(a.ctx)
}

func (a *ResourceAPI) ListCRDInstances(clusterID, group, version, plural, scope, namespace string) ([]k8s.CRDInstanceItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListCRDInstances(a.ctx, group, version, plural, scope, namespace)
}

func (a *ResourceAPI) GetDynamicResourceYAML(clusterID, group, version, plural, namespace, name string) (string, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return "", err
	}
	return cc.GetDynamicResourceYAML(a.ctx, group, version, plural, namespace, name)
}

func (a *ResourceAPI) ListHelmReleases(clusterID, namespace string) ([]k8s.HelmReleaseItem, error) {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return nil, err
	}
	return cc.ListHelmReleases(a.ctx, namespace)
}

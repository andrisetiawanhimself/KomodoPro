import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckClusterStatus,
  ListClusters,
  ListNamespaces,
  UpdateOKDToken,
} from '../wailsjs/go/bindings/ClusterAPI';
import {
  CordonNode,
  DrainNode,
  GetClusterOverview,
  ListBuildConfigs,
  ListBuilds,
  ListCRDInstances,
  ListCRDs,
  ListClusterOperators,
  ListClusterRoleBindings,
  ListClusterRoles,
  ListConfigMaps,
  ListDeploymentConfigs,
  ListEndpointSlices,
  ListEvents,
  ListHPAs,
  ListHelmReleases,
  ListImageStreams,
  ListIngresses,
  ListLimitRanges,
  ListNamespacesDetailed,
  ListNetworkPolicies,
  ListNodes,
  ListPVCs,
  ListPVs,
  ListPodDisruptionBudgets,
  ListPods,
  ListResourceQuotas,
  ListRoleBindings,
  ListRoles,
  ListRoutes,
  ListSCCs,
  ListSecrets,
  ListServiceAccounts,
  ListServices,
  ListStorageClasses,
  ListWorkloads,
  ManagePodLifecycle,
  RestartWorkload,
  ScaleWorkload,
} from '../wailsjs/go/bindings/ResourceAPI';
import { useTheme } from './hooks/useTheme';
import {
  CRDItem,
  Cluster,
  ClusterOverview,
  ClusterStatus,
  DockTab,
  LogTarget,
  ResourceSection,
} from './types/komodo';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { AuthBanner } from './components/layout/AuthBanner';
import { ResourceExplorer } from './components/explorer/ResourceExplorer';
import { OverviewDashboard } from './components/explorer/OverviewDashboard';
import { YamlDrawer } from './components/explorer/YamlDrawer';
import { ClusterManagerModal } from './components/clusters/ClusterManagerModal';
import { AwsSsoModal } from './components/clusters/AwsSsoModal';
import { InfoModal } from './components/modals/InfoModal';
import { ActionDialogConfig, ActionDialogModal } from './components/modals/ActionDialogModal';
import { TerminalDock } from './components/workstation/TerminalDock';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [activeClusterId, setActiveClusterId] = useState<string>('');
  const [clusterStatus, setClusterStatus] = useState<ClusterStatus | null>(null);
  const [namespaces, setNamespaces] = useState<string[]>([]);
  const [activeNamespace, setActiveNamespace] = useState<string>('default');
  const [activeSection, setActiveSection] = useState<ResourceSection>('pods');

  const [resourceData, setResourceData] = useState<any[]>([]);
  const [overviewData, setOverviewData] = useState<ClusterOverview | null>(null);
  const [selectedCrd, setSelectedCrd] = useState<CRDItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(5);

  const [showClusterModal, setShowClusterModal] = useState(false);
  const [showAwsModal, setShowAwsModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [actionDialog, setActionDialog] = useState<ActionDialogConfig | null>(null);
  const [yamlTarget, setYamlTarget] = useState<{
    open: boolean;
    kind: string;
    namespace: string;
    name: string;
    dynamicGvr?: { group: string; version: string; plural: string };
  }>({ open: false, kind: '', namespace: '', name: '' });

  const [dockTabs, setDockTabs] = useState<DockTab[]>([]);
  const [activeDockId, setActiveDockId] = useState<string | null>(null);
  const resourceSeqRef = useRef(0);

  const activeCluster = clusters.find((c) => c.id === activeClusterId) || null;

  const loadClusters = useCallback(async () => {
    const list = (await ListClusters()) || [];
    setClusters(list);
    setActiveClusterId((prev) => {
      if (prev && list.some((c) => c.id === prev)) return prev;
      return '';
    });
  }, []);

  const handleSelectCluster = useCallback(
    (clusterId: string) => {
      const target = clusters.find((c) => c.id === clusterId) || null;
      const defNs = target?.defaultNamespace || 'default';
      resourceSeqRef.current += 1;
      setActiveClusterId(clusterId);
      setActiveNamespace(defNs);
      setNamespaces(clusterId && defNs !== 'all' ? [defNs] : []);
      setClusterStatus(null);
      setResourceData([]);
      setSelectedCrd(null);
      setError(null);
    },
    [clusters]
  );

  useEffect(() => {
    loadClusters();
  }, [loadClusters]);

  const loadClusterContext = useCallback(async (cluster: Cluster | null) => {
    if (!cluster) {
      setClusterStatus(null);
      setNamespaces([]);
      return;
    }
    const defNs = cluster.defaultNamespace || 'default';
    setActiveNamespace(defNs);
    setNamespaces(defNs !== 'all' ? [defNs] : []);
    setClusterStatus(null);
    try {
      const status = await CheckClusterStatus(cluster.id);
      setClusterStatus(status);
      if (status.connected) {
        const nss = (await ListNamespaces(cluster.id)) || [];
        const merged = Array.from(new Set([...(defNs !== 'all' ? [defNs] : []), ...nss])).sort();
        setNamespaces(merged);
      } else {
        setNamespaces(defNs !== 'all' ? [defNs] : []);
      }
    } catch (err) {
      setClusterStatus({
        clusterId: cluster.id,
        connected: false,
        tokenExpired: false,
        version: '',
        nodeCount: 0,
        readyNodes: 0,
        error: String(err),
      });
    }
  }, []);

  useEffect(() => {
    loadClusterContext(activeCluster);
  }, [activeCluster?.id, loadClusterContext]);

  const loadResources = useCallback(async (silent = false) => {
    if (!activeClusterId) {
      setResourceData([]);
      setError(null);
      return;
    }
    const seq = ++resourceSeqRef.current;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      let res: any[] = [];
      switch (activeSection) {
        case 'overview': {
          const ov = await GetClusterOverview(activeClusterId, activeNamespace);
          if (seq === resourceSeqRef.current) setOverviewData(ov);
          return;
        }
        case 'nodes':
          res = await ListNodes(activeClusterId);
          break;
        case 'namespaces':
          res = await ListNamespacesDetailed(activeClusterId);
          break;
        case 'limitranges':
          res = await ListLimitRanges(activeClusterId, activeNamespace);
          break;
        case 'pdbs':
          res = await ListPodDisruptionBudgets(activeClusterId, activeNamespace);
          break;
        case 'endpointslices':
          res = await ListEndpointSlices(activeClusterId, activeNamespace);
          break;
        case 'pods':
          res = await ListPods(activeClusterId, activeNamespace);
          break;
        case 'deployments':
        case 'statefulsets':
        case 'daemonsets':
        case 'replicasets':
        case 'jobs':
        case 'cronjobs':
          res = await ListWorkloads(activeClusterId, activeSection, activeNamespace);
          break;
        case 'services':
          res = await ListServices(activeClusterId, activeNamespace);
          break;
        case 'ingresses':
          res = await ListIngresses(activeClusterId, activeNamespace);
          break;
        case 'routes':
          res = await ListRoutes(activeClusterId, activeNamespace);
          break;
        case 'networkpolicies':
          res = await ListNetworkPolicies(activeClusterId, activeNamespace);
          break;
        case 'configmaps':
          res = await ListConfigMaps(activeClusterId, activeNamespace);
          break;
        case 'secrets':
          res = await ListSecrets(activeClusterId, activeNamespace);
          break;
        case 'pvs':
          res = await ListPVs(activeClusterId);
          break;
        case 'pvcs':
          res = await ListPVCs(activeClusterId, activeNamespace);
          break;
        case 'storageclasses':
          res = await ListStorageClasses(activeClusterId);
          break;
        case 'hpas':
          res = await ListHPAs(activeClusterId, activeNamespace);
          break;
        case 'resourcequotas':
          res = await ListResourceQuotas(activeClusterId, activeNamespace);
          break;
        case 'serviceaccounts':
          res = await ListServiceAccounts(activeClusterId, activeNamespace);
          break;
        case 'roles':
          res = await ListRoles(activeClusterId, activeNamespace);
          break;
        case 'rolebindings':
          res = await ListRoleBindings(activeClusterId, activeNamespace);
          break;
        case 'clusterroles':
          res = await ListClusterRoles(activeClusterId);
          break;
        case 'clusterrolebindings':
          res = await ListClusterRoleBindings(activeClusterId);
          break;
        case 'sccs':
          res = await ListSCCs(activeClusterId);
          break;
        case 'deploymentconfigs':
          res = await ListDeploymentConfigs(activeClusterId, activeNamespace);
          break;
        case 'buildconfigs':
          res = await ListBuildConfigs(activeClusterId, activeNamespace);
          break;
        case 'builds':
          res = await ListBuilds(activeClusterId, activeNamespace);
          break;
        case 'imagestreams':
          res = await ListImageStreams(activeClusterId, activeNamespace);
          break;
        case 'clusteroperators':
          res = await ListClusterOperators(activeClusterId);
          break;
        case 'crds':
          if (selectedCrd) {
            res = await ListCRDInstances(
              activeClusterId,
              selectedCrd.group,
              selectedCrd.version,
              selectedCrd.plural,
              selectedCrd.scope,
              activeNamespace
            );
          } else {
            res = await ListCRDs(activeClusterId);
          }
          break;
        case 'helm':
          res = await ListHelmReleases(activeClusterId, activeNamespace);
          break;
        case 'events':
          res = await ListEvents(activeClusterId, activeNamespace);
          break;
      }
      if (seq !== resourceSeqRef.current) return;
      setResourceData(res || []);
    } catch (err) {
      if (seq !== resourceSeqRef.current) return;
      setError(String(err));
      setResourceData([]);
    } finally {
      if (seq === resourceSeqRef.current) {
        setLoading(false);
      }
    }
  }, [activeClusterId, activeNamespace, activeSection, selectedCrd]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  useEffect(() => {
    if (!activeClusterId || autoRefreshSec <= 0) return;
    const timer = setInterval(() => {
      loadResources(true);
    }, autoRefreshSec * 1000);
    return () => clearInterval(timer);
  }, [activeClusterId, autoRefreshSec, loadResources]);

  const handleUpdateOKDToken = async (clusterId: string, token: string) => {
    await UpdateOKDToken(clusterId, token);
    await loadClusterContext(activeCluster);
    await loadResources();
  };

  const handleOpenExec = (
    namespace: string,
    pod: string,
    container: string,
    containers: string[]
  ) => {
    if (!activeClusterId) return;
    const id = `exec-${Date.now()}`;
    setDockTabs((prev) => [
      ...prev,
      {
        id,
        type: 'exec',
        title: container ? `${pod} (${container})` : pod,
        clusterId: activeClusterId,
        clusterName: activeCluster?.name || activeClusterId,
        namespace,
        pod,
        container,
        containers,
      },
    ]);
    setActiveDockId(id);
  };

  const handleOpenContainerExec = (
    clusterId: string,
    clusterName: string,
    namespace: string,
    pod: string,
    container: string,
    containers: string[]
  ) => {
    const id = `exec-${Date.now()}`;
    setDockTabs((prev) => [
      ...prev,
      {
        id,
        type: 'exec',
        title: `${pod} (${container})`,
        clusterId,
        clusterName,
        namespace,
        pod,
        container,
        containers,
      },
    ]);
    setActiveDockId(id);
  };

  const handleOpenLogs = (targets: LogTarget[], title: string) => {
    if (!activeClusterId) return;
    const id = `logs-${Date.now()}`;
    setDockTabs((prev) => [
      ...prev,
      {
        id,
        type: 'logs',
        title: `Logs: ${title}`,
        clusterId: activeClusterId,
        targets,
      },
    ]);
    setActiveDockId(id);
  };

  const handleCloseDockTab = (id: string) => {
    setDockTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeDockId === id) {
        setActiveDockId(next[next.length - 1]?.id || null);
      }
      return next;
    });
  };

  const handleScale = (kind: string, namespace: string, name: string, current: number) => {
    setActionDialog({
      mode: 'scale',
      variant: 'info',
      title: `Scale ${kind}`,
      description: `Atur jumlah replica untuk "${name}" di namespace "${namespace}".`,
      initialReplicas: current,
      confirmLabel: 'Apply Scale',
      onConfirm: async (replicas = 0) => {
        await ScaleWorkload(activeClusterId, kind, namespace, name, replicas);
        loadResources();
      },
    });
  };

  const handleRestart = (kind: string, namespace: string, name: string) => {
    setActionDialog({
      mode: 'confirm',
      variant: 'warning',
      title: `Rolling Restart ${kind}`,
      description: `Trigger rolling restart untuk "${name}" di namespace "${namespace}"?`,
      confirmLabel: 'Restart',
      onConfirm: async () => {
        await RestartWorkload(activeClusterId, kind, namespace, name);
        loadResources();
      },
    });
  };

  const handlePodAction = (
    namespace: string,
    name: string,
    action: 'stop' | 'start' | 'restart' | 'delete'
  ) => {
    const meta = {
      stop: {
        title: 'Scale Owner to 0 (Stop App)',
        desc: `Scale controller pemilik pod "${name}" di namespace "${namespace}" menjadi 0 replicas? Perhatian: seluruh replika Pod di Deployment/StatefulSet tersebut akan berhenti.`,
        variant: 'warning' as const,
        label: 'Scale to 0',
      },
      start: {
        title: 'Start Pod',
        desc: `Scale controller pemilik pod "${name}" di namespace "${namespace}" menjadi 1 replica?`,
        variant: 'success' as const,
        label: 'Start Pod',
      },
      restart: {
        title: 'Restart Pod',
        desc: `Restart pod "${name}" di namespace "${namespace}"? Controller akan membuat pod baru.`,
        variant: 'warning' as const,
        label: 'Restart Pod',
      },
      delete: {
        title: 'Delete Pod',
        desc: `Hapus permanen pod "${name}" di namespace "${namespace}"?`,
        variant: 'danger' as const,
        label: 'Delete Pod',
      },
    }[action];

    setActionDialog({
      mode: 'confirm',
      variant: meta.variant,
      title: meta.title,
      description: meta.desc,
      confirmLabel: meta.label,
      onConfirm: async () => {
        try {
          await ManagePodLifecycle(activeClusterId, namespace, name, action);
          loadResources();
        } catch (err) {
          setError(String(err));
        }
      },
    });
  };

  const handleNodeAction = (name: string, action: 'cordon' | 'uncordon' | 'drain') => {
    const meta = {
      cordon: {
        title: 'Cordon Node',
        desc: `Tandai node "${name}" sebagai unschedulable agar tidak menerima Pod baru?`,
        variant: 'warning' as const,
        label: 'Cordon',
      },
      uncordon: {
        title: 'Uncordon Node',
        desc: `Aktifkan kembali scheduling Pod pada node "${name}"?`,
        variant: 'success' as const,
        label: 'Uncordon',
      },
      drain: {
        title: 'Drain Node',
        desc: `Cordon dan evict seluruh Pod non-DaemonSet dari node "${name}"?`,
        variant: 'danger' as const,
        label: 'Drain Node',
      },
    }[action];

    setActionDialog({
      mode: 'confirm',
      variant: meta.variant,
      title: meta.title,
      description: meta.desc,
      confirmLabel: meta.label,
      onConfirm: async () => {
        try {
          if (action === 'cordon') await CordonNode(activeClusterId, name, true);
          else if (action === 'uncordon') await CordonNode(activeClusterId, name, false);
          else await DrainNode(activeClusterId, name);
          loadResources();
        } catch (err) {
          setError(String(err));
        }
      },
    });
  };

  return (
    <div className="h-screen w-screen flex overflow-hidden">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(s) => {
          resourceSeqRef.current += 1;
          setSelectedCrd(null);
          setResourceData([]);
          setError(null);
          setLoading(true);
          setActiveSection(s);
        }}
        onOpenInfo={() => setShowInfoModal(true)}
        isOKD={activeCluster?.distro === 'okd'}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar
          clusters={clusters}
          activeCluster={activeCluster}
          onSelectCluster={handleSelectCluster}
          clusterStatus={clusterStatus}
          namespaces={namespaces}
          activeNamespace={activeNamespace}
          onSelectNamespace={setActiveNamespace}
          onRefresh={() => {
            loadClusterContext(activeCluster);
            loadResources();
          }}
          autoRefreshSec={autoRefreshSec}
          onChangeAutoRefresh={setAutoRefreshSec}
          onOpenClusterManager={() => setShowClusterModal(true)}
          onOpenAwsSso={() => setShowAwsModal(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <AuthBanner
          cluster={activeCluster}
          status={clusterStatus}
          onUpdateOKDToken={handleUpdateOKDToken}
          onOpenAwsSso={() => setShowAwsModal(true)}
        />

        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {!activeCluster ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="text-lg font-semibold">Selamat datang di KomodoPro</div>
              <p className="text-xs opacity-70 max-w-md">
                Belum ada cluster terpilih. Klik <b>Clusters</b> untuk menambahkan cluster OKD / AWS EKS, atau klik <b>Sync Kubeconfig</b> untuk mengimpor dari <code>~/.kube/config</code>.
              </p>
              <button
                onClick={() => setShowClusterModal(true)}
                className="h-9 px-4 rounded-md bg-dignity text-slate-950 text-xs font-semibold hover:bg-dignity-highlight"
              >
                Kelola Cluster
              </button>
            </div>
          ) : activeSection === 'overview' ? (
            <OverviewDashboard
              overview={overviewData}
              loading={loading}
              activeNamespace={activeNamespace}
              onNavigate={setActiveSection}
              onOpenLogs={handleOpenLogs}
              onOpenExec={handleOpenExec}
            />
          ) : (
            <ResourceExplorer
              section={activeSection}
              activeNamespace={activeNamespace}
              onSwitchAllNamespaces={() => setActiveNamespace('all')}
              onSelectNamespace={(ns) => {
                setActiveNamespace(ns);
                setActiveSection('pods');
              }}
              selectedCrd={selectedCrd}
              onSelectCrd={setSelectedCrd}
              loading={loading}
              error={error}
              data={resourceData}
              onOpenYaml={(kind, namespace, name, dynamicGvr) =>
                setYamlTarget({ open: true, kind, namespace, name, dynamicGvr })
              }
              onOpenExec={handleOpenExec}
              onOpenLogs={handleOpenLogs}
              onScaleWorkload={handleScale}
              onRestartWorkload={handleRestart}
              onPodAction={handlePodAction}
              onNodeAction={handleNodeAction}
            />
          )}

          <TerminalDock
            tabs={dockTabs}
            activeTabId={activeDockId}
            onSelectTab={setActiveDockId}
            onCloseTab={handleCloseDockTab}
            onOpenContainerExec={handleOpenContainerExec}
            theme={theme}
          />
        </main>
      </div>

      <YamlDrawer
        open={yamlTarget.open}
        clusterId={activeClusterId}
        kind={yamlTarget.kind}
        namespace={yamlTarget.namespace}
        name={yamlTarget.name}
        dynamicGvr={yamlTarget.dynamicGvr}
        onClose={() => setYamlTarget({ open: false, kind: '', namespace: '', name: '' })}
        onApplied={loadResources}
      />

      <ClusterManagerModal
        open={showClusterModal}
        clusters={clusters}
        onClose={() => setShowClusterModal(false)}
        onChanged={loadClusters}
      />

      <AwsSsoModal
        open={showAwsModal}
        onClose={() => setShowAwsModal(false)}
        onLoggedIn={() => {
          loadClusterContext(activeCluster);
          loadResources();
        }}
      />

      <InfoModal open={showInfoModal} onClose={() => setShowInfoModal(false)} />

      <ActionDialogModal dialog={actionDialog} onClose={() => setActionDialog(null)} />
    </div>
  );
}

export default App;

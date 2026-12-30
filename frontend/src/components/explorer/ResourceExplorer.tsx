import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FolderOpen,
  Lock,
  MoreVertical,
  Play,
  RefreshCw,
  RotateCw,
  Scale,
  Search,
  Square,
  Terminal,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  BuildConfigItem,
  BuildItem,
  CRDInstanceItem,
  CRDItem,
  ClusterOperatorItem,
  ConfigMapItem,
  DeploymentConfigItem,
  EndpointSliceItem,
  EventItem,
  HPAItem,
  HelmReleaseItem,
  ImageStreamItem,
  IngressItem,
  LimitRangeItem,
  LogTarget,
  NamespaceItem,
  NetworkPolicyItem,
  NodeItem,
  PDBItem,
  PVItem,
  PVCItem,
  PodItem,
  ResourceQuotaItem,
  ResourceSection,
  RoleBindingItem,
  RoleItem,
  RouteItem,
  SCCItem,
  SecretItem,
  ServiceAccountItem,
  ServiceItem,
  StorageClassItem,
  WorkloadItem,
} from '../../types/komodo';

interface ResourceExplorerProps {
  section: ResourceSection;
  activeNamespace: string;
  onSwitchAllNamespaces: () => void;
  onSelectNamespace: (ns: string) => void;
  selectedCrd: CRDItem | null;
  onSelectCrd: (crd: CRDItem | null) => void;
  loading: boolean;
  error: string | null;
  data: any[];
  onOpenYaml: (
    kind: string,
    namespace: string,
    name: string,
    dynamicGvr?: { group: string; version: string; plural: string }
  ) => void;
  onOpenExec: (namespace: string, pod: string, container: string, containers: string[]) => void;
  onOpenLogs: (targets: LogTarget[], title: string) => void;
  onScaleWorkload: (kind: string, namespace: string, name: string, current: number) => void;
  onRestartWorkload: (kind: string, namespace: string, name: string) => void;
  onPodAction: (namespace: string, name: string, action: 'stop' | 'start' | 'restart' | 'delete') => void;
  onNodeAction: (name: string, action: 'cordon' | 'uncordon' | 'drain') => void;
}

const SECTION_DESCRIPTIONS: Record<ResourceSection, string> = {
  overview: 'Ringkasan kesehatan cluster, kapasitas node, pod bermasalah, dan warning terbaru.',
  nodes: 'Daftar node cluster, status kesiapan, kapasitas CPU/Memory, taints, serta aksi Cordon & Drain.',
  namespaces: 'Daftar namespace / OpenShift project untuk isolasi resource; klik untuk pindah scope aktif.',
  limitranges: 'Batas default, minimum, dan maksimum CPU/Memory untuk setiap container/pod di namespace.',
  pdbs: 'PodDisruptionBudget untuk menjaga ketersediaan minimum Pod saat maintenance/eviction.',
  endpointslices: 'Daftar IP endpoint aktif yang terhubung ke Service di dalam cluster.',
  pods: 'Unit terkecil yang menjalankan container aplikasi; akses Exec Shell, Live Logs, dan kontrol lifecycle.',
  deployments: 'Mengelola replika Pod stateless dan pembaruan rolling update secara deklaratif.',
  statefulsets: 'Mengelola aplikasi stateful dengan identitas jaringan dan penyimpanan persisten yang stabil.',
  daemonsets: 'Memastikan salinan Pod berjalan di seluruh node cluster (monitoring, logging, CNI).',
  replicasets: 'Menjaga jumlah replika Pod yang aktif sesuai target yang ditentukan.',
  jobs: 'Menjalankan tugas batch sekali jalan hingga selesai (completion) dengan sukses.',
  cronjobs: 'Menjadwalkan eksekusi Job secara berkala berdasarkan jadwal cron.',
  services: 'Endpoint jaringan stabil (ClusterIP, NodePort, LoadBalancer) untuk menghubungkan antar Pods.',
  ingresses: 'Aturan routing HTTP/HTTPS eksternal menuju Service di dalam cluster Kubernetes.',
  routes: 'OpenShift/OKD Route untuk mengekspos Service ke luar cluster melalui domain/TLS.',
  networkpolicies: 'Aturan firewall level Pod untuk membatasi lalu lintas jaringan ingress dan egress.',
  configmaps: 'Menyimpan konfigurasi non-rahasia (key-value / file config) yang dapat di-mount ke Pod.',
  secrets: 'Menyimpan data sensitif (token, password, sertifikat TLS) dengan opsi Reveal.',
  pvcs: 'Permintaan alokasi penyimpanan persisten (PersistentVolumeClaim) oleh Pod.',
  pvs: 'Sumber daya penyimpanan fisik/cloud (PersistentVolume) yang tersedia di cluster.',
  storageclasses: 'Template profil provisioner disk dinamis (EBS, Ceph, NFS, local-path).',
  hpas: 'HorizontalPodAutoscaler untuk menskalakan jumlah Pod otomatis berdasarkan CPU/Memory.',
  resourcequotas: 'Batasan kuota penggunaan CPU, Memory, dan jumlah objek per namespace.',
  serviceaccounts: 'Identitas akun layanan untuk Pod yang mengakses Kubernetes/OKD API.',
  roles: 'Definisi izin RBAC (verbs & resources) pada lingkup satu namespace.',
  rolebindings: 'Mengikat Role atau ClusterRole ke User, Group, atau ServiceAccount di namespace.',
  clusterroles: 'Definisi izin RBAC pada lingkup seluruh cluster.',
  clusterrolebindings: 'Mengikat ClusterRole ke User, Group, atau ServiceAccount di seluruh cluster.',
  sccs: 'OpenShift/OKD SecurityContextConstraints pengatur izin keamanan Pod (privileges, UID, volumes).',
  deploymentconfigs: 'Controller deployment klasik OpenShift/OKD dengan trigger & lifecycle hooks.',
  buildconfigs: 'Konfigurasi build image S2I/Docker pada OpenShift/OKD.',
  builds: 'Riwayat dan status eksekusi build image pada OpenShift/OKD.',
  imagestreams: 'Registri abstraksi tag image container internal pada OpenShift/OKD.',
  clusteroperators: 'Status kesehatan komponen platform OpenShift/OKD (Available, Progressing, Degraded).',
  crds: 'CustomResourceDefinitions — klik salah satu CRD untuk melihat instance Custom Resource-nya.',
  helm: 'Daftar Helm v3 Releases yang terpasang (dibaca native dari release secrets, zero-CLI).',
  events: 'Log kejadian real-time cluster (waktu lokal WIB, relative age, dan jumlah kemunculan).',
};

export const ResourceExplorer: React.FC<ResourceExplorerProps> = ({
  section,
  activeNamespace,
  onSwitchAllNamespaces,
  onSelectNamespace,
  selectedCrd,
  onSelectCrd,
  loading,
  error,
  data,
  onOpenYaml,
  onOpenExec,
  onOpenLogs,
  onScaleWorkload,
  onRestartWorkload,
  onPodAction,
  onNodeAction,
}) => {
  const [search, setSearch] = useState('');
  const [selectedPods, setSelectedPods] = useState<Record<string, PodItem>>({});
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, boolean>>({});
  const [sortKey, setSortKey] = useState<string>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [execPickerPod, setExecPickerPod] = useState<string | null>(null);
  const [podActionMenu, setPodActionMenu] = useState<string | null>(null);
  const [copiedPod, setCopiedPod] = useState<string | null>(null);
  const [compactPods, setCompactPods] = useState(false);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q ? [...data] : data.filter((item) => JSON.stringify(item).toLowerCase().includes(q));

    if (section === 'pods') {
      list.sort((a: PodItem, b: PodItem) => {
        let cmp = 0;
        switch (sortKey) {
          case 'name':
            cmp = (a.name || '').localeCompare(b.name || '');
            break;
          case 'namespace':
            cmp = (a.namespace || '').localeCompare(b.namespace || '');
            break;
          case 'status':
            cmp = (a.status || '').localeCompare(b.status || '');
            break;
          case 'restarts':
            cmp = (a.restarts || 0) - (b.restarts || 0);
            break;
          case 'cpu':
            cmp = (a.cpuMilli < 0 ? -1 : a.cpuMilli) - (b.cpuMilli < 0 ? -1 : b.cpuMilli);
            break;
          case 'memory':
            cmp = (a.memoryMiB < 0 ? -1 : a.memoryMiB) - (b.memoryMiB < 0 ? -1 : b.memoryMiB);
            break;
          case 'node':
            cmp = (a.node || '').localeCompare(b.node || '');
            break;
          case 'age':
            cmp = (a.createdAt || '').localeCompare(b.createdAt || '');
            break;
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [data, search, section, sortKey, sortDir]);

  const selectedPodList = Object.values(selectedPods);
  const allFilteredPodsSelected =
    section === 'pods' &&
    filtered.length > 0 &&
    filtered.every((p: PodItem) => !!selectedPods[`${p.namespace}/${p.name}`]);

  const toggleSelectAllPods = () => {
    if (allFilteredPodsSelected) {
      setSelectedPods((prev) => {
        const next = { ...prev };
        filtered.forEach((p: PodItem) => {
          delete next[`${p.namespace}/${p.name}`];
        });
        return next;
      });
    } else {
      setSelectedPods((prev) => {
        const next = { ...prev };
        filtered.forEach((p: PodItem) => {
          next[`${p.namespace}/${p.name}`] = p;
        });
        return next;
      });
    }
  };

  const togglePodSelect = (pod: PodItem) => {
    const key = `${pod.namespace}/${pod.name}`;
    setSelectedPods((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = pod;
      return next;
    });
  };

  const handleMultiLogs = () => {
    if (selectedPodList.length === 0) return;
    const targets: LogTarget[] = selectedPodList.map((p) => ({
      namespace: p.namespace,
      pod: p.name,
      container: p.containers?.[0]?.name || '',
    }));
    onOpenLogs(targets, `Logs (${targets.length} pods)`);
  };

  const statusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'running' || s === 'succeeded' || s === 'bound' || s === 'active' || s === 'normal') {
      return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';
    }
    if (s.includes('warn') || s === 'pending' || s === 'terminating') {
      return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
    }
    return 'bg-rose-500/15 text-rose-500 border-rose-500/30';
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden p-4 gap-3">
      {/* Section Header + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <div className="flex items-center gap-3">
            {section === 'crds' && selectedCrd && (
              <button
                onClick={() => onSelectCrd(null)}
                className="h-7 px-2.5 rounded border text-xs flex items-center gap-1 hover:border-dignity text-dignity"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <ArrowLeft className="w-3.5 h-3.5" /> CRDs
              </button>
            )}
            <h1 className="text-base font-semibold capitalize">
              {section === 'crds' && selectedCrd ? `${selectedCrd.kind} (${selectedCrd.group})` : section}
            </h1>
            <span
              className="text-xs px-2 py-0.5 rounded-full border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {filtered.length} items
            </span>

            {section === 'pods' && selectedPodList.length > 0 && (
              <button
                onClick={handleMultiLogs}
                className="h-7 px-3 rounded bg-dignity text-slate-950 text-xs font-semibold flex items-center gap-1.5 hover:bg-dignity-highlight"
              >
                <FileText className="w-3.5 h-3.5" />
                Stream Multi-Pod Logs ({selectedPodList.length})
              </button>
            )}
          </div>
          <p className="text-[11px] opacity-65 mt-0.5">{SECTION_DESCRIPTIONS[section]}</p>
        </div>

        <div className="flex items-center gap-2">
          {section === 'pods' && (
            <button
              onClick={() => setCompactPods((v) => !v)}
              title="Toggle compact row density"
              className={`h-8 px-2.5 rounded-md border text-xs font-medium transition-colors ${
                compactPods ? 'border-dignity text-dignity bg-dignity/10' : 'opacity-75 hover:border-dignity'
              }`}
              style={{
                backgroundColor: compactPods ? undefined : 'var(--bg-surface)',
                borderColor: compactPods ? undefined : 'var(--border-subtle)',
              }}
            >
              Compact
            </button>
          )}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Filter ${section}...`}
              className="h-8 pl-8 pr-3 rounded-md border text-xs w-64 outline-none focus:border-dignity"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs">
          {error}
        </div>
      )}

      {/* Table Container */}
      <div
        className="flex-1 rounded-lg border overflow-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {loading ? (
          <div className="h-48 flex items-center justify-center text-xs opacity-60">
            Loading {section}...
          </div>
        ) : filtered.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center gap-2.5 text-xs">
            <span className="opacity-65">
              No {section} found
              {activeNamespace && activeNamespace !== 'all'
                ? ` in namespace "${activeNamespace}".`
                : '.'}
            </span>
            {activeNamespace && activeNamespace !== 'all' && !search && (
              <button
                onClick={onSwitchAllNamespaces}
                className="h-7 px-3 rounded-md border border-dignity/50 text-dignity font-medium hover:bg-dignity/10 transition-colors"
              >
                Lihat All Namespaces
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead
              className="sticky top-0 z-10 border-b text-[11px] uppercase tracking-wider opacity-80"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {renderHeader(section, {
                allFilteredPodsSelected,
                toggleSelectAllPods,
                sortKey,
                sortDir,
                toggleSort,
                selectedCrd,
              })}
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/[0.08]">
              {filtered.map((item, idx) =>
                renderRow(section, item, idx, {
                  selectedPods,
                  togglePodSelect,
                  revealedSecrets,
                  setRevealedSecrets,
                  statusBadge,
                  onOpenYaml,
                  onOpenExec,
                  onOpenLogs,
                  onScaleWorkload,
                  onRestartWorkload,
                  onPodAction,
                  onNodeAction,
                  onSelectNamespace,
                  selectedCrd,
                  onSelectCrd,
                  execPickerPod,
                  setExecPickerPod,
                  podActionMenu,
                  setPodActionMenu,
                  copiedPod,
                  setCopiedPod,
                  compactPods,
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

function SortableTh({
  label,
  colKey,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string;
  colKey: string;
  sortKey: string;
  sortDir: 'asc' | 'desc';
  onSort: (k: string) => void;
}) {
  const active = sortKey === colKey;
  return (
    <th
      onClick={() => onSort(colKey)}
      className="p-2.5 cursor-pointer select-none hover:text-dignity transition-colors"
    >
      <span className="inline-flex items-center gap-1">
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-dignity" />
          ) : (
            <ArrowDown className="w-3 h-3 text-dignity" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-35" />
        )}
      </span>
    </th>
  );
}

function renderHeader(
  section: ResourceSection,
  podCtrl?: {
    allFilteredPodsSelected: boolean;
    toggleSelectAllPods: () => void;
    sortKey: string;
    sortDir: 'asc' | 'desc';
    toggleSort: (k: string) => void;
    selectedCrd?: CRDItem | null;
  }
) {
  switch (section) {
    case 'pods':
      return (
        <tr>
          <th className="p-2.5 w-8">
            <input
              type="checkbox"
              title="Select All Pods"
              checked={!!podCtrl?.allFilteredPodsSelected}
              onChange={() => podCtrl?.toggleSelectAllPods()}
            />
          </th>
          <SortableTh label="Pod Name & Host Node" colKey="name" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="Namespace" colKey="namespace" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="Phase" colKey="status" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="Restarts" colKey="restarts" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="CPU" colKey="cpu" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="Memory" colKey="memory" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <SortableTh label="Age" colKey="age" sortKey={podCtrl?.sortKey || ''} sortDir={podCtrl?.sortDir || 'asc'} onSort={(k) => podCtrl?.toggleSort(k)} />
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'deployments':
    case 'statefulsets':
    case 'daemonsets':
    case 'replicasets':
    case 'jobs':
    case 'cronjobs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Ready</th>
          <th className="p-2.5">Images</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'services':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Type</th>
          <th className="p-2.5">Cluster IP</th>
          <th className="p-2.5">External IP</th>
          <th className="p-2.5">Ports</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'ingresses':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Class</th>
          <th className="p-2.5">Hosts</th>
          <th className="p-2.5">Address</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'routes':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Host / Path</th>
          <th className="p-2.5">Target Service</th>
          <th className="p-2.5">TLS</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'networkpolicies':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Pod Selector</th>
          <th className="p-2.5">Policy Types</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'configmaps':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Keys</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'secrets':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Type</th>
          <th className="p-2.5">Keys / Data</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'pvs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Capacity</th>
          <th className="p-2.5">Access Modes</th>
          <th className="p-2.5">Status</th>
          <th className="p-2.5">Claim</th>
          <th className="p-2.5">StorageClass</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'pvcs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Status</th>
          <th className="p-2.5">Capacity</th>
          <th className="p-2.5">Volume</th>
          <th className="p-2.5">StorageClass</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'storageclasses':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Provisioner</th>
          <th className="p-2.5">Reclaim</th>
          <th className="p-2.5">Binding Mode</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'hpas':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Reference</th>
          <th className="p-2.5">Min / Max</th>
          <th className="p-2.5">Current / Desired</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'resourcequotas':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Used / Hard</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'nodes':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Status</th>
          <th className="p-2.5">Roles</th>
          <th className="p-2.5">Version</th>
          <th className="p-2.5">CPU / Mem</th>
          <th className="p-2.5">Taints</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'namespaces':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Status</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'limitranges':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Limits</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'pdbs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Min Avail / Max Unavail</th>
          <th className="p-2.5">Healthy / Desired</th>
          <th className="p-2.5">Allowed Disruptions</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'endpointslices':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Address Type</th>
          <th className="p-2.5">Ports</th>
          <th className="p-2.5">Endpoints</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'serviceaccounts':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Secrets</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'roles':
    case 'clusterroles':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          {section === 'roles' && <th className="p-2.5">Namespace</th>}
          <th className="p-2.5">Rules</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'rolebindings':
    case 'clusterrolebindings':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          {section === 'rolebindings' && <th className="p-2.5">Namespace</th>}
          <th className="p-2.5">Role Ref</th>
          <th className="p-2.5">Subjects</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'sccs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Priority</th>
          <th className="p-2.5">Privileged</th>
          <th className="p-2.5">RunAsUser</th>
          <th className="p-2.5">FSGroup</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'deploymentconfigs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Ready</th>
          <th className="p-2.5">Latest Version</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'buildconfigs':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Strategy</th>
          <th className="p-2.5">Source</th>
          <th className="p-2.5">Latest</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'builds':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Phase</th>
          <th className="p-2.5">Strategy</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'imagestreams':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Docker Repository</th>
          <th className="p-2.5">Tags</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'clusteroperators':
      return (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Version</th>
          <th className="p-2.5">Available</th>
          <th className="p-2.5">Progressing</th>
          <th className="p-2.5">Degraded</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      );
    case 'crds':
      return podCtrl?.selectedCrd ? (
        <tr>
          <th className="p-2.5">Name</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Kind</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">YAML</th>
        </tr>
      ) : (
        <tr>
          <th className="p-2.5">CRD Name</th>
          <th className="p-2.5">Kind</th>
          <th className="p-2.5">Group / Version</th>
          <th className="p-2.5">Scope</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5 text-right">Actions</th>
        </tr>
      );
    case 'helm':
      return (
        <tr>
          <th className="p-2.5">Release</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Rev</th>
          <th className="p-2.5">Status</th>
          <th className="p-2.5">Chart</th>
          <th className="p-2.5">App Version</th>
          <th className="p-2.5">Updated (WIB)</th>
        </tr>
      );
    case 'events':
      return (
        <tr>
          <th className="p-2.5">Type</th>
          <th className="p-2.5">Last Seen (WIB)</th>
          <th className="p-2.5">Age</th>
          <th className="p-2.5">Count</th>
          <th className="p-2.5">Namespace</th>
          <th className="p-2.5">Object</th>
          <th className="p-2.5">Reason</th>
          <th className="p-2.5">Message</th>
        </tr>
      );
  }
}

function renderRow(section: ResourceSection, raw: any, idx: number, ctx: any) {
  const trClass = 'hover:bg-wisdom/10 transition-colors';

  if (section === 'pods') {
    const p = raw as PodItem;
    const key = `${p.namespace}/${p.name}`;
    const containerNames = (p.containers || []).map((c) => c.name);
    const defaultContainer = containerNames[0] || '';
    const isRunning = (p.status || '').toLowerCase() === 'running';
    const barColor = (pct: number) =>
      pct >= 85 ? 'bg-rose-500' : pct >= 60 ? 'bg-amber-500 dark:bg-amber-400' : 'bg-emerald-600 dark:bg-emerald-400';
    const textPctColor = (pct: number) =>
      pct >= 85
        ? 'text-rose-700 dark:text-rose-400'
        : pct >= 60
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-emerald-700 dark:text-emerald-400';
    const padCell = ctx.compactPods ? 'px-2.5 py-1.5' : 'p-2.5';

    return (
      <tr key={key} className={trClass}>
        <td className={`${padCell} align-top ${ctx.compactPods ? 'pt-2' : 'pt-3.5'}`}>
          <input
            type="checkbox"
            className="accent-dignity cursor-pointer"
            checked={!!ctx.selectedPods[key]}
            onChange={() => ctx.togglePodSelect(p)}
          />
        </td>
        <td className={padCell}>
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isRunning ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'
              }`}
            />
            <span className="font-semibold text-[13px]">{p.name}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(p.name).catch(() => {});
                ctx.setCopiedPod(key);
                setTimeout(() => ctx.setCopiedPod(null), 1500);
              }}
              title="Copy Pod Name"
              className="p-0.5 rounded opacity-55 hover:opacity-100 hover:text-dignity transition-opacity"
            >
              {ctx.copiedPod === key ? (
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
          {!ctx.compactPods ? (
            <>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] opacity-75">
                {p.node && (
                  <span
                    className="px-1.5 py-0.5 rounded border font-mono text-[10px]"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    Node: {p.node}
                  </span>
                )}
                {p.podIp && <span className="font-mono text-[10px] opacity-85">IP: {p.podIp}</span>}
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {p.containers?.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => ctx.onOpenExec(p.namespace, p.name, c.name, containerNames)}
                    title={`Exec shell into container ${c.name}`}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-emerald-600/30 dark:border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:border-dignity hover:text-dignity transition-colors font-mono"
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] opacity-75">
              {p.node && <span className="font-mono">{p.node}</span>}
              {p.podIp && <span className="font-mono">({p.podIp})</span>}
              {p.containers?.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => ctx.onOpenExec(p.namespace, p.name, c.name, containerNames)}
                  className="px-1 rounded border border-emerald-600/30 text-emerald-700 dark:text-emerald-400 font-mono hover:border-dignity"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </td>
        <td className={padCell}>
          <span
            className="text-[11px] px-2 py-0.5 rounded border font-mono"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {p.namespace}
          </span>
        </td>
        <td className={padCell}>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border ${ctx.statusBadge(
              p.status
            )}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isRunning ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'
              }`}
            />
            {p.status}
            <span className="opacity-70 text-[10px]">({p.ready})</span>
          </span>
        </td>
        <td className={padCell}>
          <span
            className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-[11px] font-mono font-semibold border ${
              p.restarts > 0
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                : 'opacity-75'
            }`}
            style={{
              backgroundColor: p.restarts > 0 ? undefined : 'var(--bg-elevated)',
              borderColor: p.restarts > 0 ? undefined : 'var(--border-subtle)',
            }}
          >
            {p.restarts}
          </span>
        </td>
        <td
          className={`${padCell} min-w-[110px]`}
          title={
            p.cpuMilli >= 0
              ? p.cpuLimitMilli > 0
                ? `CPU: ${p.cpuMilli}m / ${p.cpuLimitMilli}m (Limit/Request)`
                : `CPU: ${p.cpuMilli}m (No limit/request set)`
              : 'CPU metrics unavailable'
          }
        >
          {p.cpuMilli >= 0 ? (
            <div className="space-y-1">
              <div className={`font-mono text-[11px] font-semibold ${textPctColor(p.cpuPercent)}`}>
                {p.cpuMilli}m{p.cpuLimitMilli > 0 ? ` (${p.cpuPercent}%)` : ''}
              </div>
              <div className="h-1 w-24 rounded-full bg-slate-200 dark:bg-slate-700/40 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor(p.cpuPercent)}`}
                  style={{ width: `${p.cpuLimitMilli > 0 ? Math.max(p.cpuPercent, 3) : 15}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="opacity-50">-</span>
          )}
        </td>
        <td
          className={`${padCell} min-w-[120px]`}
          title={
            p.memoryMiB >= 0
              ? p.memLimitMiB > 0
                ? `Memory: ${p.memoryMiB}Mi / ${p.memLimitMiB}Mi (Limit/Request)`
                : `Memory: ${p.memoryMiB}Mi (No limit/request set)`
              : 'Memory metrics unavailable'
          }
        >
          {p.memoryMiB >= 0 ? (
            <div className="space-y-1">
              <div className={`font-mono text-[11px] font-semibold ${textPctColor(p.memPercent)}`}>
                {p.memoryMiB}Mi{p.memLimitMiB > 0 ? ` (${p.memPercent}%)` : ''}
              </div>
              <div className="h-1 w-24 rounded-full bg-slate-200 dark:bg-slate-700/40 overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor(p.memPercent)}`}
                  style={{ width: `${p.memLimitMiB > 0 ? Math.max(p.memPercent, 3) : 15}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="opacity-50">-</span>
          )}
        </td>
        <td className={`${padCell} font-mono text-[11px]`}>{p.age}</td>
        <td className={`${padCell} text-right whitespace-nowrap`}>
          <div className="inline-flex items-center gap-1 relative">
            {/* 1. Live Logs */}
            <button
              onClick={() =>
                ctx.onOpenLogs([{ namespace: p.namespace, pod: p.name, container: defaultContainer }], p.name)
              }
              title="Live Logs"
              className="p-1.5 rounded border hover:border-dignity text-sky-600 dark:text-sky-400"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>

            {/* 2. Exec Shell (with Container Picker if > 1 container) */}
            <div className="relative">
              <button
                onClick={() => {
                  if (containerNames.length > 1) {
                    ctx.setPodActionMenu(null);
                    ctx.setExecPickerPod(ctx.execPickerPod === key ? null : key);
                  } else {
                    ctx.onOpenExec(p.namespace, p.name, defaultContainer, containerNames);
                  }
                }}
                title={
                  ctx.execPickerPod === key
                    ? undefined
                    : containerNames.length > 1
                    ? `Exec Shell (${containerNames.length} containers)`
                    : 'Exec Shell'
                }
                className="p-1.5 rounded border hover:border-dignity text-dignity inline-flex items-center gap-0.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Terminal className="w-3.5 h-3.5" />
                {containerNames.length > 1 && <ChevronDown className="w-2.5 h-2.5" />}
              </button>

              {ctx.execPickerPod === key && containerNames.length > 1 && (
                <div
                  className="absolute right-0 top-8 z-30 w-44 rounded-md border shadow-xl py-1 text-left"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="px-2.5 py-1 text-[10px] uppercase tracking-wider opacity-60 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    Select Container
                  </div>
                  {containerNames.map((cName) => (
                    <button
                      key={cName}
                      onClick={() => {
                        ctx.setExecPickerPod(null);
                        ctx.onOpenExec(p.namespace, p.name, cName, containerNames);
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-dignity/15 flex items-center gap-2"
                    >
                      <Terminal className="w-3 h-3 text-dignity" />
                      <span className="font-mono">{cName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. View / Edit YAML */}
            <button
              onClick={() => ctx.onOpenYaml('Pod', p.namespace, p.name)}
              title="View / Edit YAML"
              className="p-1.5 rounded border hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <FileCode2 className="w-3.5 h-3.5" />
            </button>

            {/* 4. Pod Actions Dropdown (Scale to 0 / Start / Restart / Delete) */}
            <div className="relative">
              <button
                onClick={() => {
                  ctx.setExecPickerPod(null);
                  ctx.setPodActionMenu(ctx.podActionMenu === key ? null : key);
                }}
                title={ctx.podActionMenu === key ? undefined : 'Pod Actions'}
                className="p-1.5 rounded border hover:border-dignity"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {ctx.podActionMenu === key && (
                <div
                  className="absolute right-0 top-8 z-30 w-40 rounded-md border shadow-xl py-1 text-left"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {isRunning ? (
                    <button
                      onClick={() => {
                        ctx.setPodActionMenu(null);
                        ctx.onPodAction(p.namespace, p.name, 'stop');
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center gap-2"
                    >
                      <Square className="w-3 h-3" /> Scale to 0
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        ctx.setPodActionMenu(null);
                        ctx.onPodAction(p.namespace, p.name, 'start');
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center gap-2"
                    >
                      <Play className="w-3 h-3" /> Start (Scale 1)
                    </button>
                  )}
                  <button
                    onClick={() => {
                      ctx.setPodActionMenu(null);
                      ctx.onPodAction(p.namespace, p.name, 'restart');
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center gap-2"
                  >
                    <RefreshCw className="w-3 h-3" /> Restart Pod
                  </button>
                  <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
                  <button
                    onClick={() => {
                      ctx.setPodActionMenu(null);
                      ctx.onPodAction(p.namespace, p.name, 'delete');
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center gap-2"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </td>
      </tr>
    );
  }

  if (
    section === 'deployments' ||
    section === 'statefulsets' ||
    section === 'daemonsets' ||
    section === 'replicasets' ||
    section === 'jobs' ||
    section === 'cronjobs'
  ) {
    const w = raw as WorkloadItem;
    const canScale = w.kind === 'Deployment' || w.kind === 'StatefulSet' || w.kind === 'ReplicaSet';
    const canRestart = w.kind === 'Deployment' || w.kind === 'StatefulSet' || w.kind === 'DaemonSet';
    return (
      <tr key={`${w.namespace}/${w.name}`} className={trClass}>
        <td className="p-2.5 font-medium">
          <div>{w.name}</div>
          {w.schedule && <div className="text-[10px] opacity-65 font-mono">Cron: {w.schedule}</div>}
        </td>
        <td className="p-2.5 opacity-80">{w.namespace}</td>
        <td className="p-2.5 font-mono">{w.ready}</td>
        <td className="p-2.5 max-w-xs truncate font-mono text-[11px] opacity-80">
          {w.images?.join(', ') || '-'}
        </td>
        <td className="p-2.5">{w.age}</td>
        <td className="p-2.5 text-right whitespace-nowrap space-x-1">
          {canScale && (
            <button
              onClick={() => ctx.onScaleWorkload(w.kind, w.namespace, w.name, w.replicas)}
              title="Scale Replicas"
              className="p-1.5 rounded border hover:border-dignity text-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Scale className="w-3.5 h-3.5" />
            </button>
          )}
          {canRestart && (
            <button
              onClick={() => ctx.onRestartWorkload(w.kind, w.namespace, w.name)}
              title="Rolling Restart"
              className="p-1.5 rounded border hover:border-dignity text-amber-400"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => ctx.onOpenYaml(w.kind, w.namespace, w.name)}
            title="View / Edit YAML"
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'services') {
    const s = raw as ServiceItem;
    return (
      <tr key={`${s.namespace}/${s.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{s.name}</td>
        <td className="p-2.5 opacity-80">{s.namespace}</td>
        <td className="p-2.5">{s.type}</td>
        <td className="p-2.5 font-mono">{s.clusterIp}</td>
        <td className="p-2.5 font-mono">{s.externalIp || '-'}</td>
        <td className="p-2.5 font-mono text-[11px]">{s.ports?.join(', ') || '-'}</td>
        <td className="p-2.5">{s.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('Service', s.namespace, s.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'ingresses') {
    const ing = raw as IngressItem;
    return (
      <tr key={`${ing.namespace}/${ing.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{ing.name}</td>
        <td className="p-2.5 opacity-80">{ing.namespace}</td>
        <td className="p-2.5">{ing.className || '-'}</td>
        <td className="p-2.5 font-mono">{ing.hosts?.join(', ') || '*'}</td>
        <td className="p-2.5 font-mono">{ing.address || '-'}</td>
        <td className="p-2.5">{ing.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('Ingress', ing.namespace, ing.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'routes') {
    const r = raw as RouteItem;
    return (
      <tr key={`${r.namespace}/${r.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{r.name}</td>
        <td className="p-2.5 opacity-80">{r.namespace}</td>
        <td className="p-2.5 font-mono">
          {r.host}
          {r.path || ''}
        </td>
        <td className="p-2.5">{r.targetService}</td>
        <td className="p-2.5">{r.tls}</td>
        <td className="p-2.5">{r.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('Route', r.namespace, r.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'networkpolicies') {
    const np = raw as NetworkPolicyItem;
    return (
      <tr key={`${np.namespace}/${np.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{np.name}</td>
        <td className="p-2.5 opacity-80">{np.namespace}</td>
        <td className="p-2.5 font-mono text-[11px]">{np.podSelector || '<all>'}</td>
        <td className="p-2.5">{np.policyTypes?.join(', ') || '-'}</td>
        <td className="p-2.5">{np.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('NetworkPolicy', np.namespace, np.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'configmaps') {
    const cm = raw as ConfigMapItem;
    return (
      <tr key={`${cm.namespace}/${cm.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{cm.name}</td>
        <td className="p-2.5 opacity-80">{cm.namespace}</td>
        <td className="p-2.5 font-mono text-[11px]">{cm.keys?.join(', ') || '-'}</td>
        <td className="p-2.5">{cm.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('ConfigMap', cm.namespace, cm.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'secrets') {
    const sec = raw as SecretItem;
    const key = `${sec.namespace}/${sec.name}`;
    const revealed = !!ctx.revealedSecrets[key];
    return (
      <tr key={key} className={trClass}>
        <td className="p-2.5 font-medium">{sec.name}</td>
        <td className="p-2.5 opacity-80">{sec.namespace}</td>
        <td className="p-2.5 text-[11px]">{sec.type}</td>
        <td className="p-2.5 font-mono text-[11px] max-w-md">
          {revealed
            ? Object.entries(sec.data || {}).map(([k, v]) => (
                <div key={k} className="truncate">
                  <span className="text-dignity">{k}:</span> {v}
                </div>
              ))
            : sec.keys?.join(', ') || '-'}
        </td>
        <td className="p-2.5">{sec.age}</td>
        <td className="p-2.5 text-right whitespace-nowrap space-x-1">
          <button
            onClick={() =>
              ctx.setRevealedSecrets((prev: any) => ({ ...prev, [key]: !prev[key] }))
            }
            title={revealed ? 'Hide Secret' : 'Reveal Secret'}
            className="p-1.5 rounded border hover:border-dignity text-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => ctx.onOpenYaml('Secret', sec.namespace, sec.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'pvs') {
    const pv = raw as PVItem;
    return (
      <tr key={pv.name} className={trClass}>
        <td className="p-2.5 font-medium">{pv.name}</td>
        <td className="p-2.5">{pv.capacity}</td>
        <td className="p-2.5">{pv.accessModes}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(pv.status)}`}>
            {pv.status}
          </span>
        </td>
        <td className="p-2.5 font-mono text-[11px]">{pv.claim || '-'}</td>
        <td className="p-2.5">{pv.storageClass || '-'}</td>
        <td className="p-2.5">{pv.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('PersistentVolume', '', pv.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'pvcs') {
    const pvc = raw as PVCItem;
    return (
      <tr key={`${pvc.namespace}/${pvc.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{pvc.name}</td>
        <td className="p-2.5 opacity-80">{pvc.namespace}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(pvc.status)}`}>
            {pvc.status}
          </span>
        </td>
        <td className="p-2.5">{pvc.capacity}</td>
        <td className="p-2.5 font-mono text-[11px]">{pvc.volume || '-'}</td>
        <td className="p-2.5">{pvc.storageClass || '-'}</td>
        <td className="p-2.5">{pvc.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('PersistentVolumeClaim', pvc.namespace, pvc.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'storageclasses') {
    const sc = raw as StorageClassItem;
    return (
      <tr key={sc.name} className={trClass}>
        <td className="p-2.5 font-medium">
          {sc.name} {sc.isDefault && <span className="text-[10px] text-dignity">(default)</span>}
        </td>
        <td className="p-2.5 font-mono text-[11px]">{sc.provisioner}</td>
        <td className="p-2.5">{sc.reclaimPolicy}</td>
        <td className="p-2.5">{sc.bindingMode}</td>
        <td className="p-2.5">{sc.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('StorageClass', '', sc.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'hpas') {
    const h = raw as HPAItem;
    return (
      <tr key={`${h.namespace}/${h.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{h.name}</td>
        <td className="p-2.5 opacity-80">{h.namespace}</td>
        <td className="p-2.5 font-mono text-[11px]">{h.reference}</td>
        <td className="p-2.5">
          {h.minReplicas} / {h.maxReplicas}
        </td>
        <td className="p-2.5">
          {h.currentReplicas} / {h.desiredReplicas}
        </td>
        <td className="p-2.5">{h.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('HorizontalPodAutoscaler', h.namespace, h.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'resourcequotas') {
    const rq = raw as ResourceQuotaItem;
    return (
      <tr key={`${rq.namespace}/${rq.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{rq.name}</td>
        <td className="p-2.5 opacity-80">{rq.namespace}</td>
        <td className="p-2.5 font-mono text-[11px]">
          {Object.entries(rq.hard || {})
            .map(([k, v]) => `${k}: ${rq.used?.[k] || '0'}/${v}`)
            .join(' · ')}
        </td>
        <td className="p-2.5">{rq.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('ResourceQuota', rq.namespace, rq.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'nodes') {
    const n = raw as NodeItem;
    const nodeStatus = n.status || '';
    const isReady = nodeStatus.startsWith('Ready') && !n.unschedulable;
    return (
      <tr key={n.name} className={trClass}>
        <td className="p-2.5 font-medium">
          <div>{n.name}</div>
          <div className="text-[10px] opacity-65 font-mono">
            {n.internalIp} · {n.arch}
          </div>
        </td>
        <td className="p-2.5">
          <span
            className={`text-[11px] px-2 py-0.5 rounded-full border ${
              isReady
                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
            }`}
          >
            {nodeStatus || 'Unknown'}
          </span>
        </td>
        <td className="p-2.5">{n.roles}</td>
        <td className="p-2.5 font-mono text-[11px]">{n.version}</td>
        <td className="p-2.5 font-mono text-[11px]">
          {n.cpuCapacity} vCPU / {Math.round(n.memCapacityMi / 1024)}Gi
        </td>
        <td className="p-2.5 text-[11px] font-mono max-w-xs truncate">
          {n.taints?.length ? n.taints.join(', ') : '-'}
        </td>
        <td className="p-2.5">{n.age}</td>
        <td className="p-2.5 text-right whitespace-nowrap space-x-1">
          <button
            onClick={() => ctx.onNodeAction(n.name, n.unschedulable ? 'uncordon' : 'cordon')}
            title={n.unschedulable ? 'Uncordon Node' : 'Cordon Node (disable scheduling)'}
            className={`p-1.5 rounded border hover:border-dignity ${
              n.unschedulable ? 'text-emerald-400' : 'text-amber-400'
            }`}
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {n.unschedulable ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => ctx.onNodeAction(n.name, 'drain')}
            title="Drain Node (cordon + evict pods)"
            className="p-1.5 rounded border hover:border-rose-400 text-rose-400"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => ctx.onOpenYaml('Node', '', n.name)}
            title="View / Edit YAML"
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'namespaces') {
    const ns = raw as NamespaceItem;
    return (
      <tr key={ns.name} className={trClass}>
        <td className="p-2.5 font-medium">{ns.name}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(ns.status)}`}>
            {ns.status}
          </span>
        </td>
        <td className="p-2.5">{ns.age}</td>
        <td className="p-2.5 text-right whitespace-nowrap space-x-1">
          <button
            onClick={() => ctx.onSelectNamespace(ns.name)}
            title={`Switch active namespace to ${ns.name}`}
            className="px-2 py-1 rounded border hover:border-dignity text-dignity inline-flex items-center gap-1 text-[11px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FolderOpen className="w-3 h-3" /> Open
          </button>
          <button
            onClick={() => ctx.onOpenYaml('Namespace', '', ns.name)}
            title="View / Edit YAML"
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'limitranges') {
    const lr = raw as LimitRangeItem;
    return (
      <tr key={`${lr.namespace}/${lr.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{lr.name}</td>
        <td className="p-2.5 opacity-80">{lr.namespace}</td>
        <td className="p-2.5 font-mono text-[11px]">{lr.limits?.join(' · ') || '-'}</td>
        <td className="p-2.5">{lr.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('LimitRange', lr.namespace, lr.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'pdbs') {
    const pdb = raw as PDBItem;
    return (
      <tr key={`${pdb.namespace}/${pdb.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{pdb.name}</td>
        <td className="p-2.5 opacity-80">{pdb.namespace}</td>
        <td className="p-2.5 font-mono">
          {pdb.minAvailable} / {pdb.maxUnavailable}
        </td>
        <td className="p-2.5 font-mono">
          {pdb.currentHealthy} / {pdb.desiredHealthy}
        </td>
        <td className="p-2.5 font-mono">{pdb.allowedDisruptions}</td>
        <td className="p-2.5">{pdb.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('PodDisruptionBudget', pdb.namespace, pdb.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'endpointslices') {
    const es = raw as EndpointSliceItem;
    return (
      <tr key={`${es.namespace}/${es.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{es.name}</td>
        <td className="p-2.5 opacity-80">{es.namespace}</td>
        <td className="p-2.5">{es.addressType}</td>
        <td className="p-2.5 font-mono text-[11px]">{es.ports?.join(', ') || '-'}</td>
        <td className="p-2.5 font-mono text-[11px] max-w-xs truncate">
          {es.endpoints?.join(', ') || '-'}
        </td>
        <td className="p-2.5">{es.age}</td>
        <td className="p-2.5 text-right">
          <button
            onClick={() => ctx.onOpenYaml('EndpointSlice', es.namespace, es.name)}
            className="p-1.5 rounded border hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'serviceaccounts') {
    const sa = raw as ServiceAccountItem;
    return (
      <tr key={`${sa.namespace}/${sa.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{sa.name}</td>
        <td className="p-2.5 opacity-80">{sa.namespace}</td>
        <td className="p-2.5">{sa.secrets}</td>
        <td className="p-2.5">{sa.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('ServiceAccount', sa.namespace, sa.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'roles' || section === 'clusterroles') {
    const r = raw as RoleItem;
    const kind = section === 'roles' ? 'Role' : 'ClusterRole';
    return (
      <tr key={`${r.namespace}/${r.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{r.name}</td>
        {section === 'roles' && <td className="p-2.5 opacity-80">{r.namespace}</td>}
        <td className="p-2.5">{r.rules} rules</td>
        <td className="p-2.5">{r.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml(kind, r.namespace, r.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'rolebindings' || section === 'clusterrolebindings') {
    const rb = raw as RoleBindingItem;
    const kind = section === 'rolebindings' ? 'RoleBinding' : 'ClusterRoleBinding';
    return (
      <tr key={`${rb.namespace}/${rb.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{rb.name}</td>
        {section === 'rolebindings' && <td className="p-2.5 opacity-80">{rb.namespace}</td>}
        <td className="p-2.5 font-mono text-[11px]">{rb.roleRef}</td>
        <td className="p-2.5 font-mono text-[11px] max-w-xs truncate">{rb.subjects?.join(', ') || '-'}</td>
        <td className="p-2.5">{rb.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml(kind, rb.namespace, rb.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'sccs') {
    const scc = raw as SCCItem;
    return (
      <tr key={scc.name} className={trClass}>
        <td className="p-2.5 font-medium">{scc.name}</td>
        <td className="p-2.5 font-mono">{scc.priority}</td>
        <td className="p-2.5">{scc.allowPrivileged ? 'Yes' : 'No'}</td>
        <td className="p-2.5 font-mono text-[11px]">{scc.runAsUser}</td>
        <td className="p-2.5 font-mono text-[11px]">{scc.fsGroup}</td>
        <td className="p-2.5">{scc.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('SecurityContextConstraints', '', scc.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'deploymentconfigs') {
    const dc = raw as DeploymentConfigItem;
    return (
      <tr key={`${dc.namespace}/${dc.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{dc.name}</td>
        <td className="p-2.5 opacity-80">{dc.namespace}</td>
        <td className="p-2.5 font-mono">{dc.ready}</td>
        <td className="p-2.5 font-mono">v{dc.latestVersion}</td>
        <td className="p-2.5">{dc.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('DeploymentConfig', dc.namespace, dc.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'buildconfigs') {
    const bc = raw as BuildConfigItem;
    return (
      <tr key={`${bc.namespace}/${bc.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{bc.name}</td>
        <td className="p-2.5 opacity-80">{bc.namespace}</td>
        <td className="p-2.5">{bc.strategy}</td>
        <td className="p-2.5">{bc.sourceType}</td>
        <td className="p-2.5 font-mono">#{bc.latestVersion}</td>
        <td className="p-2.5">{bc.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('BuildConfig', bc.namespace, bc.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'builds') {
    const b = raw as BuildItem;
    return (
      <tr key={`${b.namespace}/${b.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{b.name}</td>
        <td className="p-2.5 opacity-80">{b.namespace}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(b.phase === 'Complete' ? 'Succeeded' : b.phase)}`}>
            {b.phase}
          </span>
        </td>
        <td className="p-2.5">{b.strategy}</td>
        <td className="p-2.5">{b.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('Build', b.namespace, b.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'imagestreams') {
    const is = raw as ImageStreamItem;
    return (
      <tr key={`${is.namespace}/${is.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{is.name}</td>
        <td className="p-2.5 opacity-80">{is.namespace}</td>
        <td className="p-2.5 font-mono text-[11px] max-w-xs truncate">{is.dockerRepo || '-'}</td>
        <td className="p-2.5 font-mono text-[11px]">{is.tags?.join(', ') || '-'}</td>
        <td className="p-2.5">{is.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('ImageStream', is.namespace, is.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'clusteroperators') {
    const co = raw as ClusterOperatorItem;
    const healthy = co.available === 'True' && co.degraded === 'False';
    return (
      <tr key={co.name} className={trClass}>
        <td className="p-2.5 font-medium">{co.name}</td>
        <td className="p-2.5 font-mono text-[11px]">{co.version}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(healthy ? 'Running' : 'Warning')}`}>
            {co.available}
          </span>
        </td>
        <td className="p-2.5">{co.progressing}</td>
        <td className="p-2.5">{co.degraded}</td>
        <td className="p-2.5">{co.age}</td>
        <td className="p-2.5 text-right">
          <button onClick={() => ctx.onOpenYaml('ClusterOperator', '', co.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'crds') {
    if (ctx.selectedCrd) {
      const inst = raw as CRDInstanceItem;
      return (
        <tr key={`${inst.namespace}/${inst.name}`} className={trClass}>
          <td className="p-2.5 font-medium">{inst.name}</td>
          <td className="p-2.5 opacity-80">{inst.namespace || '-'}</td>
          <td className="p-2.5 font-mono text-[11px]">{inst.kind}</td>
          <td className="p-2.5">{inst.age}</td>
          <td className="p-2.5 text-right">
            <button
              onClick={() =>
                ctx.onOpenYaml(inst.kind, inst.namespace, inst.name, {
                  group: ctx.selectedCrd.group,
                  version: ctx.selectedCrd.version,
                  plural: ctx.selectedCrd.plural,
                })
              }
              className="p-1.5 rounded border hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <FileCode2 className="w-3.5 h-3.5" />
            </button>
          </td>
        </tr>
      );
    }
    const crd = raw as CRDItem;
    return (
      <tr key={crd.name} className={trClass}>
        <td className="p-2.5 font-medium">{crd.name}</td>
        <td className="p-2.5 font-mono text-[11px] text-dignity">{crd.kind}</td>
        <td className="p-2.5 font-mono text-[11px]">{crd.group}/{crd.version}</td>
        <td className="p-2.5">{crd.scope}</td>
        <td className="p-2.5">{crd.age}</td>
        <td className="p-2.5 text-right whitespace-nowrap space-x-1">
          <button
            onClick={() => ctx.onSelectCrd(crd)}
            className="px-2 py-1 rounded border hover:border-dignity text-dignity text-[11px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            Instances →
          </button>
          <button onClick={() => ctx.onOpenYaml('CustomResourceDefinition', '', crd.name)} className="p-1.5 rounded border hover:border-dignity" style={{ borderColor: 'var(--border-subtle)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }

  if (section === 'helm') {
    const h = raw as HelmReleaseItem;
    return (
      <tr key={`${h.namespace}/${h.name}`} className={trClass}>
        <td className="p-2.5 font-medium">{h.name}</td>
        <td className="p-2.5 opacity-80">{h.namespace}</td>
        <td className="p-2.5 font-mono">v{h.revision}</td>
        <td className="p-2.5">
          <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(h.status === 'deployed' ? 'Running' : h.status)}`}>
            {h.status}
          </span>
        </td>
        <td className="p-2.5 font-mono text-[11px]">{h.chart}</td>
        <td className="p-2.5 font-mono text-[11px]">{h.appVersion || '-'}</td>
        <td className="p-2.5 font-mono text-[11px]">{h.updated}</td>
      </tr>
    );
  }

  // Events & Audit
  const ev = raw as EventItem;
  return (
    <tr key={`${ev.namespace}-${ev.object}-${ev.reason}-${idx}`} className={trClass}>
      <td className="p-2.5">
        <span className={`text-[11px] px-2 py-0.5 rounded-full border ${ctx.statusBadge(ev.type)}`}>
          {ev.type}
        </span>
      </td>
      <td className="p-2.5 font-mono text-[11px] whitespace-nowrap">{ev.lastSeen}</td>
      <td className="p-2.5 whitespace-nowrap">{ev.age}</td>
      <td className="p-2.5 font-semibold">{ev.count}x</td>
      <td className="p-2.5 opacity-80">{ev.namespace}</td>
      <td className="p-2.5 font-mono text-[11px]">{ev.object}</td>
      <td className="p-2.5 font-medium">{ev.reason}</td>
      <td className="p-2.5 max-w-md">{ev.message}</td>
    </tr>
  );
}

import React, { useState } from 'react';
import komodoIcon from '../../assets/komodo-icon.png';
import {
  Activity,
  Anchor,
  Box,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cog,
  Cpu,
  Database,
  Disc,
  FileCode2,
  FolderKanban,
  GitFork,
  Globe,
  Hammer,
  HardDrive,
  HelpCircle,
  Key,
  KeyRound,
  Layers,
  LayoutDashboard,
  Link2,
  LockKeyhole,
  Network,
  Package,
  PlayCircle,
  Puzzle,
  Repeat,
  Route,
  Scale,
  Server,
  ServerCog,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { ResourceSection } from '../../types/komodo';

interface SidebarProps {
  activeSection: ResourceSection;
  onSelectSection: (s: ResourceSection) => void;
  onOpenInfo: () => void;
  isOKD: boolean;
}

interface NavGroup {
  label: string;
  okdOnly?: boolean;
  items: { id: ResourceSection; label: string; icon: React.ReactNode }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Cluster & Governance',
    items: [
      { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'nodes', label: 'Nodes', icon: <ServerCog className="w-4 h-4" /> },
      { id: 'namespaces', label: 'Namespaces', icon: <FolderKanban className="w-4 h-4" /> },
      { id: 'resourcequotas', label: 'ResourceQuotas', icon: <Scale className="w-4 h-4" /> },
      { id: 'limitranges', label: 'LimitRanges', icon: <SlidersHorizontal className="w-4 h-4" /> },
      { id: 'pdbs', label: 'PodDisruptionBudgets', icon: <ShieldCheck className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Workloads',
    items: [
      { id: 'pods', label: 'Pods', icon: <Box className="w-4 h-4" /> },
      { id: 'deployments', label: 'Deployments', icon: <Layers className="w-4 h-4" /> },
      { id: 'statefulsets', label: 'StatefulSets', icon: <Server className="w-4 h-4" /> },
      { id: 'daemonsets', label: 'DaemonSets', icon: <Cpu className="w-4 h-4" /> },
      { id: 'replicasets', label: 'ReplicaSets', icon: <Repeat className="w-4 h-4" /> },
      { id: 'jobs', label: 'Jobs', icon: <PlayCircle className="w-4 h-4" /> },
      { id: 'cronjobs', label: 'CronJobs', icon: <Clock className="w-4 h-4" /> },
      { id: 'hpas', label: 'HPA', icon: <TrendingUp className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Network',
    items: [
      { id: 'services', label: 'Services', icon: <Network className="w-4 h-4" /> },
      { id: 'ingresses', label: 'Ingresses', icon: <Globe className="w-4 h-4" /> },
      { id: 'routes', label: 'OKD Routes', icon: <Route className="w-4 h-4" /> },
      { id: 'endpointslices', label: 'EndpointSlices', icon: <GitFork className="w-4 h-4" /> },
      { id: 'networkpolicies', label: 'NetworkPolicies', icon: <Shield className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Config & Storage',
    items: [
      { id: 'configmaps', label: 'ConfigMaps', icon: <FileCode2 className="w-4 h-4" /> },
      { id: 'secrets', label: 'Secrets', icon: <KeyRound className="w-4 h-4" /> },
      { id: 'pvcs', label: 'PVCs', icon: <HardDrive className="w-4 h-4" /> },
      { id: 'pvs', label: 'PersistentVolumes', icon: <Database className="w-4 h-4" /> },
      { id: 'storageclasses', label: 'StorageClasses', icon: <Disc className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Access Control',
    items: [
      { id: 'serviceaccounts', label: 'ServiceAccounts', icon: <UserCheck className="w-4 h-4" /> },
      { id: 'roles', label: 'Roles', icon: <Key className="w-4 h-4" /> },
      { id: 'rolebindings', label: 'RoleBindings', icon: <Link2 className="w-4 h-4" /> },
      { id: 'clusterroles', label: 'ClusterRoles', icon: <ShieldAlert className="w-4 h-4" /> },
      { id: 'clusterrolebindings', label: 'ClusterRoleBindings', icon: <Users className="w-4 h-4" /> },
      { id: 'sccs', label: 'OKD SCC', icon: <LockKeyhole className="w-4 h-4" /> },
    ],
  },
  {
    label: 'OKD Platform',
    okdOnly: true,
    items: [
      { id: 'deploymentconfigs', label: 'DeploymentConfigs', icon: <Boxes className="w-4 h-4" /> },
      { id: 'buildconfigs', label: 'BuildConfigs', icon: <Hammer className="w-4 h-4" /> },
      { id: 'builds', label: 'Builds', icon: <Wrench className="w-4 h-4" /> },
      { id: 'imagestreams', label: 'ImageStreams', icon: <Package className="w-4 h-4" /> },
      { id: 'clusteroperators', label: 'ClusterOperators', icon: <Cog className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Extensions & Helm',
    items: [
      { id: 'crds', label: 'CRDs', icon: <Puzzle className="w-4 h-4" /> },
      { id: 'helm', label: 'Helm Releases', icon: <Anchor className="w-4 h-4" /> },
    ],
  },
  {
    label: 'Observability',
    items: [{ id: 'events', label: 'Events & Audit', icon: <Activity className="w-4 h-4" /> }],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onOpenInfo,
  isOKD,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const visibleGroups = NAV_GROUPS.filter((g) => !g.okdOnly || isOKD);

  return (
    <aside
      className={`relative ${
        collapsed ? 'w-16' : 'w-60'
      } shrink-0 flex flex-col border-r select-none transition-all duration-200`}
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Clean Circular Gold-Ring Toggle Button */}
      <button
        onClick={() => setCollapsed((v) => !v)}
        title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        className="absolute top-1/2 -translate-y-1/2 -right-3.5 z-30 w-7 h-7 rounded-full bg-wisdom border-2 border-dignity text-dignity flex items-center justify-center shadow-lg hover:scale-105 hover:bg-wisdom-accent transition-all"
      >
        {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Brand Header */}
      <div
        className={`h-14 px-3 flex items-center border-b border-white/10 ${
          collapsed ? 'justify-center' : 'gap-2.5'
        }`}
      >
        <img
          src={komodoIcon}
          alt="KomodoPro"
          onClick={() => collapsed && setCollapsed(false)}
          title={collapsed ? 'Expand sidebar' : 'KomodoPro v1.2.6'}
          className="w-8 h-8 rounded-lg object-cover border border-dignity/50 shadow-md shrink-0 cursor-pointer"
        />
        {!collapsed && (
          <div className="leading-tight min-w-0">
            <div className="text-white font-semibold text-sm tracking-wide flex items-center gap-1.5">
              <span>KomodoPro</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-dignity/20 text-dignity font-mono font-semibold border border-dignity/30">
                v1.2.6
              </span>
            </div>
            <div className="text-[11px] text-slate-300/80 truncate">Kubernetes Multi-Cluster</div>
          </div>
        )}
      </div>

      {/* Navigation Tree (scrollable with hidden scrollbar) */}
      <nav className="flex-1 overflow-y-auto no-scrollbar px-2 py-3 space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-dignity/80">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectSection(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center ${
                      collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2.5 py-1.5'
                    } rounded-md text-[13px] transition-colors ${
                      active
                        ? 'bg-dignity/20 text-dignity font-medium border-l-2 border-dignity'
                        : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className={active ? 'text-dignity' : 'text-slate-300/80'}>{item.icon}</span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: Guide, Changelog & About */}
      <div className="p-2 border-t border-white/10">
        <button
          onClick={onOpenInfo}
          title="Guide, Changelog & About"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center py-2' : 'justify-between px-2.5 py-1.5'
          } rounded-md text-[12px] text-slate-200/85 hover:bg-white/10 hover:text-dignity transition-colors`}
        >
          <span className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-dignity" />
            {!collapsed && <span>Guide &amp; Changelog</span>}
          </span>
          {!collapsed && <span className="text-[10px] opacity-65">WIB</span>}
        </button>
      </div>
    </aside>
  );
};

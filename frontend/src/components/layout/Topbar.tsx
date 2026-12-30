import React from 'react';
import {
  Cloud,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  Settings2,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { Quit, WindowMinimise, WindowToggleMaximise } from '../../../wailsjs/runtime/runtime';
import { Cluster, ClusterStatus } from '../../types/komodo';
import { ThemeMode } from '../../hooks/useTheme';

interface TopbarProps {
  clusters: Cluster[];
  activeCluster: Cluster | null;
  onSelectCluster: (clusterId: string) => void;
  clusterStatus: ClusterStatus | null;
  namespaces: string[];
  activeNamespace: string;
  onSelectNamespace: (ns: string) => void;
  onRefresh: () => void;
  autoRefreshSec: number;
  onChangeAutoRefresh: (sec: number) => void;
  onOpenClusterManager: () => void;
  onOpenAwsSso: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const NO_DRAG: React.CSSProperties = { '--wails-draggable': 'no-drag' } as React.CSSProperties;

export const Topbar: React.FC<TopbarProps> = ({
  clusters,
  activeCluster,
  onSelectCluster,
  clusterStatus,
  namespaces,
  activeNamespace,
  onSelectNamespace,
  onRefresh,
  autoRefreshSec,
  onChangeAutoRefresh,
  onOpenClusterManager,
  onOpenAwsSso,
  theme,
  onToggleTheme,
}) => {
  const isEKS = activeCluster?.authProvider === 'aws_sso_eks';
  const errLower = (clusterStatus?.error || '').toLowerCase();
  const awsSsoExpired =
    isEKS &&
    (errLower.includes('sso session expired') ||
      errLower.includes('not logged in') ||
      !!clusterStatus?.tokenExpired);
  const awsSsoActive = isEKS && !!clusterStatus?.connected && !awsSsoExpired;

  const distroBadge = (distro?: string) => {
    const d = (distro || 'vanilla').toLowerCase();
    if (d === 'okd') return 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30';
    if (d === 'eks') return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
    return 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30';
  };

  return (
    <header
      onDoubleClick={() => WindowToggleMaximise()}
      className="h-12 shrink-0 pl-4 pr-1 flex items-center justify-between border-b gap-3 select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        '--wails-draggable': 'drag',
      } as React.CSSProperties}
    >
      {/* Left: Cluster & Namespace Switchers */}
      <div className="flex items-center gap-2.5 min-w-0" style={NO_DRAG}>
        {/* Cluster Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium opacity-70">Cluster:</span>
          <select
            value={activeCluster?.id || ''}
            onChange={(e) => onSelectCluster(e.target.value)}
            className="h-8 px-2.5 rounded-md text-xs font-medium border outline-none focus:ring-1 focus:ring-dignity max-w-[240px]"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {clusters.length === 0 ? (
              <option value="">No clusters configured</option>
            ) : (
              <option value="">-- Pilih Cluster Kubernetes --</option>
            )}
            {clusters.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.distro.toUpperCase()}] {c.name}
              </option>
            ))}
          </select>

          {activeCluster && (
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase ${distroBadge(
                activeCluster.distro
              )}`}
            >
              {activeCluster.distro}
            </span>
          )}
        </div>

        {/* Cluster Health Capsule */}
        {activeCluster && clusterStatus && (
          <div
            title={
              clusterStatus.error ||
              `${clusterStatus.version} · ${clusterStatus.readyNodes}/${clusterStatus.nodeCount} Nodes Ready`
            }
            className={`hidden md:inline-flex items-center gap-2 text-[11px] font-medium px-2.5 h-7 rounded-md border whitespace-nowrap shrink-0 ${
              clusterStatus.connected
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-500 border-rose-500/30'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                clusterStatus.connected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
              }`}
            />
            {clusterStatus.connected ? (
              <>
                <span className="font-mono">
                  {(clusterStatus.version || 'Connected').split('-')[0]}
                </span>
                {clusterStatus.nodeCount > 0 && (
                  <>
                    <span className="opacity-35">|</span>
                    <span>
                      {clusterStatus.readyNodes}/{clusterStatus.nodeCount} Nodes
                    </span>
                  </>
                )}
              </>
            ) : (
              <span>{clusterStatus.tokenExpired ? 'Token Expired (401)' : 'Disconnected'}</span>
            )}
          </div>
        )}

        {/* Namespace Switcher */}
        {activeCluster && (
          <div className="flex items-center gap-1.5 ml-2">
            <span className="text-xs font-medium opacity-70">Namespace:</span>
            <select
              value={activeNamespace}
              onChange={(e) => onSelectNamespace(e.target.value)}
              className="h-8 px-2.5 rounded-md text-xs font-medium border outline-none focus:ring-1 focus:ring-dignity max-w-[190px]"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="all">All Namespaces</option>
              {namespaces.map((ns) => (
                <option key={ns} value={ns}>
                  {ns}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Actions + Frameless Window Controls */}
      <div className="flex items-center gap-2 shrink-0" style={NO_DRAG}>
        {/* Refresh + Auto-Refresh Interval */}
        <div
          className="inline-flex items-center h-8 rounded-md border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            onClick={onRefresh}
            title="Refresh resources"
            className="h-full px-2.5 text-xs font-medium flex items-center gap-1.5 hover:bg-white/5 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${autoRefreshSec > 0 ? 'text-emerald-400' : ''}`}
            />
            <span className="hidden lg:inline">Refresh</span>
          </button>
          <select
            value={autoRefreshSec}
            onChange={(e) => onChangeAutoRefresh(parseInt(e.target.value, 10))}
            title="Auto-refresh interval"
            className="h-full px-1.5 text-[11px] font-mono border-l outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: autoRefreshSec > 0 ? 'var(--accent-gold)' : 'var(--text-primary)',
            }}
          >
            <option value={0}>Off</option>
            <option value={5}>5s</option>
            <option value={15}>15s</option>
            <option value={30}>30s</option>
          </select>
        </div>

        <button
          onClick={onOpenAwsSso}
          title={
            awsSsoExpired
              ? 'Sesi AWS SSO expired — klik untuk Re-login'
              : 'AWS SSO Profiles & Device Login'
          }
          className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
            awsSsoExpired
              ? 'bg-amber-500/15 border-amber-500/60 text-amber-500 hover:bg-amber-500/25'
              : 'hover:border-dignity'
          }`}
          style={{
            backgroundColor: awsSsoExpired ? undefined : 'var(--bg-elevated)',
            borderColor: awsSsoExpired ? undefined : 'var(--border-subtle)',
          }}
        >
          <Cloud className="w-3.5 h-3.5 text-amber-400" />
          <span>{awsSsoExpired ? 'AWS SSO · Re-login' : 'AWS SSO'}</span>
          {awsSsoActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
          {awsSsoExpired && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />}
        </button>

        <button
          onClick={onOpenClusterManager}
          className="h-8 px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 bg-wisdom text-white border border-dignity/50 hover:bg-wisdom-accent transition-colors"
        >
          {clusters.length === 0 ? (
            <Plus className="w-3.5 h-3.5 text-dignity" />
          ) : (
            <Settings2 className="w-3.5 h-3.5 text-dignity" />
          )}
          <span>Clusters</span>
        </button>

        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="h-8 w-8 rounded-md border flex items-center justify-center hover:border-dignity transition-colors"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-dignity" />
          ) : (
            <Moon className="w-4 h-4 text-wisdom" />
          )}
        </button>

        {/* Custom Frameless Window Controls (Antigravity / VS Code style) */}
        <div
          className="flex items-center ml-1 pl-2 border-l h-7"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => WindowMinimise()}
            title="Minimize"
            className="h-8 w-9 flex items-center justify-center rounded hover:bg-white/10 opacity-75 hover:opacity-100 transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => WindowToggleMaximise()}
            title="Maximize / Restore"
            className="h-8 w-9 flex items-center justify-center rounded hover:bg-white/10 opacity-75 hover:opacity-100 transition-colors"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={() => Quit()}
            title="Close"
            className="h-8 w-9 flex items-center justify-center rounded hover:bg-rose-600 hover:text-white opacity-75 hover:opacity-100 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

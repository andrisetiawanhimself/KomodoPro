import React from 'react';
import {
  AlertTriangle,
  Box,
  FileText,
  Layers,
  ServerCog,
  Terminal,
} from 'lucide-react';
import { ClusterOverview, LogTarget, ResourceSection } from '../../types/komodo';

interface OverviewDashboardProps {
  overview: ClusterOverview | null;
  loading: boolean;
  activeNamespace: string;
  onNavigate: (s: ResourceSection) => void;
  onOpenLogs: (targets: LogTarget[], title: string) => void;
  onOpenExec: (namespace: string, pod: string, container: string, containers: string[]) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  overview,
  loading,
  activeNamespace,
  onNavigate,
  onOpenLogs,
  onOpenExec,
}) => {
  if (loading && !overview) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs opacity-60">
        Loading cluster overview...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs opacity-60">
        Unable to load cluster overview.
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div>
        <h1 className="text-base font-semibold">Cluster Overview</h1>
        <p className="text-[11px] opacity-65 mt-0.5">
          Ringkasan kesehatan cluster, kapasitas node, pod bermasalah, dan warning terbaru (Scope:{' '}
          {activeNamespace === 'all' ? 'All Namespaces' : activeNamespace}).
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          onClick={() => onNavigate('nodes')}
          className="p-3.5 rounded-lg border cursor-pointer hover:border-dignity transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs opacity-75">
            <span>Nodes Ready</span>
            <ServerCog className="w-4 h-4 text-dignity" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono">
            {overview.nodesTotal > 0 ? `${overview.nodesReady}/${overview.nodesTotal}` : 'Restricted'}
          </div>
          <div className="mt-1 text-[11px] opacity-65">
            {overview.nodesTotal > 0
              ? `${overview.totalCpuCores} vCPU · ${overview.totalMemoryGiB} GiB RAM${
                  overview.nodesCordoned > 0 ? ` · ${overview.nodesCordoned} cordoned` : ''
                }`
              : 'Node-level metrics hidden by RBAC'}
          </div>
        </div>

        <div
          onClick={() => onNavigate('pods')}
          className="p-3.5 rounded-lg border cursor-pointer hover:border-dignity transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs opacity-75">
            <span>Pods Health</span>
            <Box className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono">
            {overview.podsRunning}/{overview.podsTotal}
          </div>
          <div className="mt-1 text-[11px] flex items-center gap-2">
            <span className="text-emerald-400">{overview.podsRunning} Running</span>
            {overview.podsPending > 0 && (
              <span className="text-amber-400">{overview.podsPending} Pending</span>
            )}
            {overview.podsFailed > 0 && (
              <span className="text-rose-400">{overview.podsFailed} Error</span>
            )}
          </div>
        </div>

        <div
          onClick={() => onNavigate('deployments')}
          className="p-3.5 rounded-lg border cursor-pointer hover:border-dignity transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs opacity-75">
            <span>Deployments Ready</span>
            <Layers className="w-4 h-4 text-sky-400" />
          </div>
          <div className="mt-2 text-xl font-bold font-mono">
            {overview.deploymentsReady}/{overview.deploymentsTotal}
          </div>
          <div className="mt-1 text-[11px] opacity-65">Active rollout controllers</div>
        </div>

        <div
          onClick={() => onNavigate('events')}
          className="p-3.5 rounded-lg border cursor-pointer hover:border-dignity transition-colors"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-xs opacity-75">
            <span>Warning Events</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div
            className={`mt-2 text-xl font-bold font-mono ${
              overview.warningCount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {overview.warningCount}
          </div>
          <div className="mt-1 text-[11px] opacity-65">Klik untuk buka Events &amp; Audit</div>
        </div>
      </div>

      {/* Bottom 2 Panels: Problem Pods + Recent Warnings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Problem / Restarting Pods */}
        <div
          className="rounded-lg border overflow-hidden flex flex-col"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="px-4 py-2.5 border-b flex items-center justify-between text-xs font-semibold"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <span>Pods Bermasalah / Restart Tertinggi</span>
            <button onClick={() => onNavigate('pods')} className="text-dignity hover:underline font-normal">
              Semua Pods →
            </button>
          </div>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {!overview.problemPods || overview.problemPods.length === 0 ? (
              <div className="p-6 text-center opacity-60">Semua Pod sehat tanpa restart.</div>
            ) : (
              overview.problemPods.map((p) => {
                const cNames = (p.containers || []).map((c) => c.name);
                const c0 = cNames[0] || '';
                return (
                  <div
                    key={`${p.namespace}/${p.name}`}
                    className="px-3.5 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-[11px] opacity-65">
                        {p.namespace} · <span className="text-amber-400">{p.status}</span> ·{' '}
                        {p.restarts} restarts
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() =>
                          onOpenLogs([{ namespace: p.namespace, pod: p.name, container: c0 }], p.name)
                        }
                        title="Live Logs"
                        className="p-1.5 rounded border hover:border-dignity text-sky-400"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onOpenExec(p.namespace, p.name, c0, cNames)}
                        title="Exec Shell"
                        className="p-1.5 rounded border hover:border-dignity text-dignity"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Terminal className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Warning Events */}
        <div
          className="rounded-lg border overflow-hidden flex flex-col"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="px-4 py-2.5 border-b flex items-center justify-between text-xs font-semibold"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <span>Warning Events Terbaru</span>
            <button onClick={() => onNavigate('events')} className="text-dignity hover:underline font-normal">
              Semua Events →
            </button>
          </div>
          <div className="divide-y text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
            {!overview.recentWarnings || overview.recentWarnings.length === 0 ? (
              <div className="p-6 text-center opacity-60">Tidak ada Warning event terbaru.</div>
            ) : (
              overview.recentWarnings.map((ev, i) => (
                <div key={i} className="px-3.5 py-2 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-400">
                      {ev.reason} · <span className="font-mono text-[11px]">{ev.object}</span>
                    </span>
                    <span className="text-[10px] opacity-60 whitespace-nowrap">
                      {ev.age} ({ev.count}x)
                    </span>
                  </div>
                  <div className="text-[11px] opacity-80 line-clamp-2">{ev.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

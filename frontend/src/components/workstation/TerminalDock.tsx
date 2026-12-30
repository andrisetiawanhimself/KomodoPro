import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Maximize2,
  Minimize2,
  Plus,
  Terminal,
  X,
} from 'lucide-react';
import { DockTab } from '../../types/komodo';
import { ThemeMode } from '../../hooks/useTheme';
import { PodExecTerminal } from './PodExecTerminal';
import { LiveLogViewer } from './LiveLogViewer';

interface TerminalDockProps {
  tabs: DockTab[];
  activeTabId: string | null;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onOpenContainerExec: (
    clusterId: string,
    clusterName: string,
    namespace: string,
    pod: string,
    container: string,
    containers: string[]
  ) => void;
  theme: ThemeMode;
}

export const TerminalDock: React.FC<TerminalDockProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onOpenContainerExec,
  theme,
}) => {
  const [dockMode, setDockMode] = useState<'normal' | 'minimized' | 'maximized'>('normal');
  const [dockHeight, setDockHeight] = useState(340);
  const [containerMenuOpen, setContainerMenuOpen] = useState(false);
  const draggingRef = useRef(false);

  if (tabs.length === 0) return null;

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const isMaximized = dockMode === 'maximized';
  const isMinimized = dockMode === 'minimized';

  const handleResizeStart = (e: React.MouseEvent) => {
    if (dockMode !== 'normal') return;
    e.preventDefault();
    draggingRef.current = true;
    const startY = e.clientY;
    const startH = dockHeight;

    const onMove = (ev: MouseEvent) => {
      if (!draggingRef.current) return;
      const delta = startY - ev.clientY;
      const next = Math.min(Math.max(startH + delta, 180), window.innerHeight * 0.85);
      setDockHeight(next);
    };

    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div
      className={`${
        isMaximized
          ? 'fixed top-12 left-0 right-0 bottom-0 z-40'
          : 'shrink-0 border-t relative'
      } flex flex-col shadow-2xl`}
      style={{
        height: isMaximized ? undefined : isMinimized ? 'auto' : `${dockHeight}px`,
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Drag-to-Resize Handle */}
      {dockMode === 'normal' && (
        <div
          onMouseDown={handleResizeStart}
          title="Drag to resize terminal height"
          className="h-1.5 w-full cursor-ns-resize hover:bg-dignity/60 transition-colors flex items-center justify-center shrink-0"
        >
          <div className="w-12 h-0.5 rounded-full bg-dignity/40" />
        </div>
      )}

      {/* Breadcrumb Context Bar (for Exec sessions, hidden when minimized) */}
      {!isMinimized && activeTab?.type === 'exec' && (
        <div
          className="px-3 py-1 border-b flex items-center justify-between text-[11px] shrink-0"
          style={{
            backgroundColor: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 text-slate-200 min-w-0">
            <span className="px-2 py-0.5 rounded bg-dignity/20 text-dignity border border-dignity/50 font-semibold truncate max-w-[180px]">
              {activeTab.clusterName}
            </span>
            <span className="opacity-50">/</span>
            <span className="opacity-85 truncate">{activeTab.namespace}</span>
            <span className="opacity-50">/</span>
            <span className="font-mono font-medium truncate">{activeTab.pod}</span>
            <span className="opacity-50">/</span>
            <span className="px-2 py-0.5 rounded bg-wisdom text-dignity border border-dignity/60 font-mono font-semibold">
              {activeTab.container}
            </span>

            {activeTab.containers && activeTab.containers.length > 1 && (
              <div className="relative">
                <button
                  onClick={() => setContainerMenuOpen((v) => !v)}
                  title="Open another container shell in this pod"
                  className="h-5 px-1.5 rounded border border-dashed border-dignity/60 text-dignity hover:bg-dignity/15 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Container</span>
                </button>
                {containerMenuOpen && (
                  <div
                    className="absolute left-0 top-6 z-50 w-44 rounded-md border shadow-xl py-1"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {activeTab.containers.map((cName) => (
                      <button
                        key={cName}
                        onClick={() => {
                          setContainerMenuOpen(false);
                          onOpenContainerExec(
                            activeTab.clusterId,
                            activeTab.clusterName,
                            activeTab.namespace,
                            activeTab.pod,
                            cName,
                            activeTab.containers
                          );
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs hover:bg-dignity/15 flex items-center justify-between"
                      >
                        <span className="font-mono">{cName}</span>
                        {cName === activeTab.container && (
                          <span className="text-[10px] text-emerald-400">active</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Bar */}
      <div
        className="h-9 px-2 flex items-center justify-between border-b shrink-0 overflow-x-auto"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center gap-1 min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => {
                  onSelectTab(tab.id);
                  if (isMinimized) setDockMode('normal');
                }}
                className={`h-7 px-2.5 rounded-t flex items-center gap-2 text-xs cursor-pointer select-none border ${
                  active
                    ? 'bg-wisdom text-white border-dignity/60 font-medium'
                    : 'border-transparent opacity-75 hover:opacity-100'
                }`}
              >
                {tab.type === 'exec' ? (
                  <Terminal className="w-3.5 h-3.5 text-dignity" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-sky-400" />
                )}
                <span className="truncate max-w-[240px]">{tab.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="p-0.5 rounded hover:bg-white/15"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Minimize & Fullscreen Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setDockMode(isMinimized ? 'normal' : 'minimized')}
            title={isMinimized ? 'Restore dock' : 'Minimize dock'}
            className="h-7 w-7 rounded flex items-center justify-center hover:bg-white/10"
          >
            {isMinimized ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setDockMode(isMaximized ? 'normal' : 'maximized')}
            title={isMaximized ? 'Exit fullscreen dock' : 'Fullscreen dock'}
            className="h-7 w-7 rounded flex items-center justify-center hover:bg-white/10"
          >
            {isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5 text-dignity" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Tab Content (kept mounted when minimized so streams/PTY stay alive) */}
      <div className={`flex-1 relative overflow-hidden ${isMinimized ? 'hidden' : 'block'}`}>
        {tabs.map((tab) => {
          const active = tab.id === activeTabId;
          return (
            <div key={tab.id} className={`absolute inset-0 ${active ? 'block' : 'hidden'}`}>
              {tab.type === 'exec' ? (
                <PodExecTerminal
                  sessionId={tab.id}
                  clusterId={tab.clusterId}
                  namespace={tab.namespace}
                  pod={tab.pod}
                  container={tab.container}
                  theme={theme}
                  active={active && !isMinimized}
                />
              ) : (
                <LiveLogViewer streamId={tab.id} clusterId={tab.clusterId} targets={tab.targets} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import { EventsOn } from '../../../wailsjs/runtime/runtime';
import {
  CloseExecSession,
  ResizeExecSession,
  SendExecInput,
  StartExecSession,
} from '../../../wailsjs/go/bindings/StreamAPI';
import { ExecEvent } from '../../types/komodo';
import { ThemeMode } from '../../hooks/useTheme';

interface PodExecTerminalProps {
  sessionId: string;
  clusterId: string;
  namespace: string;
  pod: string;
  container: string;
  theme: ThemeMode;
  active: boolean;
}

const KOMODO_DARK_THEME = {
  background: '#011326',
  foreground: '#e2e8f0',
  cursor: '#E9C170',
  cursorAccent: '#011326',
  selectionBackground: 'rgba(233, 193, 112, 0.3)',
  black: '#0f172a',
  red: '#f87171',
  green: '#4ade80',
  yellow: '#E9C170',
  blue: '#60a5fa',
  magenta: '#c084fc',
  cyan: '#22d3ee',
  white: '#f8fafc',
};

const KOMODO_LIGHT_THEME = {
  background: '#ffffff',
  foreground: '#0f172a',
  cursor: '#043666',
  cursorAccent: '#ffffff',
  selectionBackground: 'rgba(4, 54, 102, 0.2)',
  black: '#0f172a',
  red: '#dc2626',
  green: '#16a34a',
  yellow: '#b45309',
  blue: '#043666',
  magenta: '#9333ea',
  cyan: '#0891b2',
  white: '#f8fafc',
};

export const PodExecTerminal: React.FC<PodExecTerminalProps> = ({
  sessionId,
  clusterId,
  namespace,
  pod,
  container,
  theme,
  active,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
      theme: theme === 'dark' ? KOMODO_DARK_THEME : KOMODO_LIGHT_THEME,
      scrollback: 5000,
      allowProposedApi: true,
    });

    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);

    try {
      const webgl = new WebglAddon();
      webgl.onContextLoss(() => webgl.dispose());
      term.loadAddon(webgl);
    } catch {
      // Fallback to canvas renderer if WebGL context unavailable
    }

    fit.fit();
    termRef.current = term;
    fitRef.current = fit;

    // Copy/Paste shortcuts (Ctrl+Shift+C / Ctrl+Shift+V) + right-click paste
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type === 'keydown' && ev.ctrlKey && ev.shiftKey && ev.code === 'KeyC') {
        const sel = term.getSelection();
        if (sel) navigator.clipboard.writeText(sel).catch(() => {});
        return false;
      }
      if (ev.type === 'keydown' && ev.ctrlKey && ev.shiftKey && ev.code === 'KeyV') {
        navigator.clipboard
          .readText()
          .then((txt) => {
            if (txt) SendExecInput(sessionId, txt).catch(() => {});
          })
          .catch(() => {});
        return false;
      }
      return true;
    });

    const unsub = EventsOn(`k8s:exec:${sessionId}`, (ev: ExecEvent) => {
      if (!ev) return;
      term.write(ev.data || '');
    });

    const dataDisposable = term.onData((data) => {
      SendExecInput(sessionId, data).catch(() => {});
    });

    const resizeDisposable = term.onResize(({ cols, rows }) => {
      ResizeExecSession(sessionId, cols, rows);
    });

    StartExecSession(sessionId, clusterId, namespace, pod, container, '/bin/sh', term.cols, term.rows).catch(
      (err) => {
        term.writeln(`\r\n[Failed to start exec: ${err}]`);
      }
    );

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
      } catch {
        // ignore
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      dataDisposable.dispose();
      resizeDisposable.dispose();
      unsub();
      CloseExecSession(sessionId).catch(() => {});
      term.dispose();
    };
  }, [sessionId, clusterId, namespace, pod, container]);

  // Sync theme dynamically without resetting PTY session
  useEffect(() => {
    if (termRef.current) {
      termRef.current.options.theme = theme === 'dark' ? KOMODO_DARK_THEME : KOMODO_LIGHT_THEME;
    }
  }, [theme]);

  // Refit when tab becomes active or dock resizes
  useEffect(() => {
    if (active && fitRef.current) {
      setTimeout(() => {
        try {
          fitRef.current?.fit();
          termRef.current?.focus();
        } catch {
          // ignore
        }
      }, 40);
    }
  }, [active]);

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const sel = termRef.current?.getSelection();
    if (sel) {
      navigator.clipboard.writeText(sel).catch(() => {});
      termRef.current?.clearSelection();
    } else {
      navigator.clipboard
        .readText()
        .then((txt) => {
          if (txt) SendExecInput(sessionId, txt).catch(() => {});
        })
        .catch(() => {});
    }
  };

  return (
    <div
      ref={containerRef}
      onContextMenu={handleContextMenu}
      className="w-full h-full overflow-hidden p-1.5"
      style={{
        backgroundColor: theme === 'dark' ? '#011326' : '#ffffff',
      }}
    />
  );
};

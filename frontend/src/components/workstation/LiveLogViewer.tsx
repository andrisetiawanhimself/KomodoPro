import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Hash,
  Pause,
  Play,
  Search,
  Trash2,
  WrapText,
  X,
} from 'lucide-react';
import { EventsOn } from '../../../wailsjs/runtime/runtime';
import { StartLogStream, StopLogStream } from '../../../wailsjs/go/bindings/StreamAPI';
import { SaveTextFile } from '../../../wailsjs/go/bindings/SettingsAPI';
import { LogLineEvent, LogTarget } from '../../types/komodo';

interface LiveLogViewerProps {
  streamId: string;
  clusterId: string;
  targets: LogTarget[];
}

const POD_COLORS = [
  'text-sky-400',
  'text-emerald-400',
  'text-amber-400',
  'text-purple-400',
  'text-cyan-400',
  'text-pink-400',
];

export const LiveLogViewer: React.FC<LiveLogViewerProps> = ({ streamId, clusterId, targets }) => {
  const [lines, setLines] = useState<LogLineEvent[]>([]);
  const [levelFilter, setLevelFilter] = useState<'all' | 'error' | 'warn' | 'info'>('all');
  const [search, setSearch] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [wrapLines, setWrapLines] = useState(false);
  const [follow, setFollow] = useState(true);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);

  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const bottomRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const searchInputRef = useRef<HTMLInputElement>(null);

  const podColorMap = useMemo(() => {
    const m = new Map<string, string>();
    targets.forEach((t, idx) => m.set(t.pod, POD_COLORS[idx % POD_COLORS.length]));
    return m;
  }, [targets]);

  useEffect(() => {
    setLines([]);
    const unsub = EventsOn(`k8s:log:${streamId}`, (ev: LogLineEvent) => {
      if (!ev || pausedRef.current) return;
      setLines((prev) => {
        const next = prev.length > 4000 ? prev.slice(prev.length - 3500) : prev;
        return [...next, ev];
      });
    });

    StartLogStream(streamId, clusterId, targets, 300, true).catch((err) => {
      setLines((prev) => [
        ...prev,
        { pod: 'system', container: '', timestamp: '', level: 'error', line: String(err), system: true },
      ]);
    });

    return () => {
      unsub();
      StopLogStream(streamId).catch(() => {});
    };
  }, [streamId, clusterId, JSON.stringify(targets)]);

  // Ctrl+F focuses search bar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Only filter by level (keep full context visible when searching!)
  const visibleLines = useMemo(() => {
    return lines.filter((l) => levelFilter === 'all' || l.level === levelFilter);
  }, [lines, levelFilter]);

  const query = search.trim();
  const queryLower = query.toLowerCase();

  // Collect matching row indices inside visibleLines
  const matchIndices = useMemo(() => {
    if (!queryLower) return [];
    const hits: number[] = [];
    visibleLines.forEach((l, idx) => {
      if (l.line.toLowerCase().includes(queryLower) || l.pod.toLowerCase().includes(queryLower)) {
        hits.push(idx);
      }
    });
    return hits;
  }, [visibleLines, queryLower]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [queryLower, levelFilter]);

  const scrollToMatch = (matchPos: number) => {
    if (matchIndices.length === 0) return;
    const wrapped = ((matchPos % matchIndices.length) + matchIndices.length) % matchIndices.length;
    setActiveMatchIdx(wrapped);
    setFollow(false);
    const lineIdx = matchIndices[wrapped];
    rowRefs.current[lineIdx]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  useEffect(() => {
    if (follow && !paused) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [visibleLines.length, follow, paused]);

  const counts = useMemo(() => {
    let err = 0;
    let warn = 0;
    for (const l of lines) {
      if (l.level === 'error') err++;
      else if (l.level === 'warn') warn++;
    }
    return { err, warn, total: lines.length };
  }, [lines]);

  const buildPlainText = () =>
    visibleLines
      .map((l) => `${l.timestamp ? l.timestamp + ' ' : ''}[${l.pod}] ${l.line}`)
      .join('\n');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(buildPlainText());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = async () => {
    const name = targets.length === 1 ? `${targets[0].pod}.log` : `multi-pod-${targets.length}.log`;
    await SaveTextFile(name, buildPlainText());
  };

  const activeLineIndex = matchIndices.length > 0 ? matchIndices[activeMatchIdx] : -1;

  const renderHighlighted = (text: string, isActiveRow: boolean) => {
    if (!query) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      part.toLowerCase() === queryLower ? (
        <mark
          key={i}
          className={`px-0.5 rounded-sm ${
            isActiveRow
              ? 'bg-dignity text-slate-950 font-bold ring-1 ring-white'
              : 'bg-dignity/35 text-dignity font-semibold'
          }`}
        >
          {part}
        </mark>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  return (
    <div
      className="h-full flex flex-col"
      style={{ backgroundColor: 'var(--log-bg)', color: 'var(--log-fg)' }}
    >
      {/* Toolbar */}
      <div
        className="px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        {/* Level Filters */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setLevelFilter('all')}
            className={`px-2 py-0.5 rounded border ${
              levelFilter === 'all' ? 'bg-wisdom text-white border-dignity/60' : 'opacity-75'
            }`}
            style={{ borderColor: levelFilter === 'all' ? undefined : 'var(--border-subtle)' }}
          >
            All ({counts.total})
          </button>
          <button
            onClick={() => setLevelFilter('error')}
            className={`px-2 py-0.5 rounded border ${
              levelFilter === 'error' ? 'bg-rose-600 text-white border-rose-400' : 'text-rose-400'
            }`}
            style={{ borderColor: levelFilter === 'error' ? undefined : 'var(--border-subtle)' }}
          >
            Errors ({counts.err})
          </button>
          <button
            onClick={() => setLevelFilter('warn')}
            className={`px-2 py-0.5 rounded border ${
              levelFilter === 'warn' ? 'bg-amber-600 text-white border-amber-400' : 'text-amber-400'
            }`}
            style={{ borderColor: levelFilter === 'warn' ? undefined : 'var(--border-subtle)' }}
          >
            Warnings ({counts.warn})
          </button>
          <button
            onClick={() => setLevelFilter('info')}
            className={`px-2 py-0.5 rounded border ${
              levelFilter === 'info' ? 'bg-sky-600 text-white border-sky-400' : 'text-sky-400'
            }`}
            style={{ borderColor: levelFilter === 'info' ? undefined : 'var(--border-subtle)' }}
          >
            Info
          </button>
        </div>

        {/* Find-in-Log (Highlight + Prev/Next) & Toggles */}
        <div className="flex items-center gap-1.5">
          <div
            className="inline-flex items-center h-7 rounded border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: query ? 'var(--accent-gold)' : 'var(--border-subtle)',
            }}
          >
            <Search className="w-3.5 h-3.5 ml-2 opacity-50 shrink-0" />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  scrollToMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
                }
              }}
              placeholder="Find in logs (Ctrl+F)..."
              className="h-full px-2 text-xs w-44 outline-none bg-transparent"
              style={{ color: 'var(--text-primary)' }}
            />
            {query && (
              <>
                <span className="text-[11px] font-mono px-1.5 opacity-75 whitespace-nowrap">
                  {matchIndices.length > 0 ? `${activeMatchIdx + 1}/${matchIndices.length}` : '0/0'}
                </span>
                <button
                  onClick={() => scrollToMatch(activeMatchIdx - 1)}
                  disabled={matchIndices.length === 0}
                  title="Previous match (Shift+Enter)"
                  className="h-full px-1 border-l hover:bg-white/10 disabled:opacity-35"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => scrollToMatch(activeMatchIdx + 1)}
                  disabled={matchIndices.length === 0}
                  title="Next match (Enter)"
                  className="h-full px-1 border-l hover:bg-white/10 disabled:opacity-35"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setSearch('')}
                  title="Clear search"
                  className="h-full px-1 border-l hover:bg-white/10"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="w-3 h-3" />
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setShowLineNumbers((v) => !v)}
            title="Toggle line numbers"
            className={`h-7 px-2 rounded border flex items-center gap-1 ${
              showLineNumbers ? 'border-dignity text-dignity' : 'opacity-65'
            }`}
            style={{ borderColor: showLineNumbers ? undefined : 'var(--border-subtle)' }}
          >
            <Hash className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setWrapLines((v) => !v)}
            title="Toggle word wrap"
            className={`h-7 px-2 rounded border flex items-center gap-1 ${
              wrapLines ? 'border-dignity text-dignity' : 'opacity-65'
            }`}
            style={{ borderColor: wrapLines ? undefined : 'var(--border-subtle)' }}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setPaused((v) => !v)}
            title={paused ? 'Resume stream' : 'Pause stream'}
            className="h-7 px-2 rounded border flex items-center gap-1 hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            onClick={() => setFollow((v) => !v)}
            className={`h-7 px-2 rounded border ${
              follow ? 'border-dignity text-dignity font-medium' : 'opacity-65'
            }`}
            style={{ borderColor: follow ? undefined : 'var(--border-subtle)' }}
          >
            Follow
          </button>

          <button
            onClick={handleCopy}
            title="Copy visible logs"
            className="h-7 px-2 rounded border flex items-center gap-1 hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={handleDownload}
            title="Download .log"
            className="h-7 px-2 rounded border flex items-center gap-1 hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setLines([])}
            title="Clear logs"
            className="h-7 px-2 rounded border flex items-center gap-1 hover:border-rose-400 text-rose-400"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log Stream Body */}
      <div className="flex-1 overflow-auto font-mono text-[12px] leading-5 p-2 select-text">
        {visibleLines.length === 0 ? (
          <div className="h-full flex items-center justify-center opacity-50 text-xs">
            Waiting for log lines...
          </div>
        ) : (
          visibleLines.map((item, idx) => {
            const isActiveRow = idx === activeLineIndex;
            const levelClass =
              item.level === 'error'
                ? 'text-rose-500 dark:text-rose-400 bg-rose-500/5'
                : item.level === 'warn'
                ? 'text-amber-600 dark:text-amber-300 bg-amber-500/5'
                : '';
            return (
              <div
                key={idx}
                ref={(el) => {
                  rowRefs.current[idx] = el;
                }}
                className={`flex gap-2 px-1.5 rounded hover:bg-white/5 ${levelClass} ${
                  isActiveRow ? 'ring-1 ring-dignity/70 bg-dignity/10' : ''
                } ${wrapLines ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'}`}
              >
                {showLineNumbers && (
                  <span className="w-10 shrink-0 text-right opacity-40 select-none">{idx + 1}</span>
                )}
                {targets.length > 1 && (
                  <span className={`shrink-0 font-semibold ${podColorMap.get(item.pod) || 'text-dignity'}`}>
                    [{item.pod}]
                  </span>
                )}
                {item.timestamp && (
                  <span className="shrink-0 opacity-45">{item.timestamp.slice(11, 19)}</span>
                )}
                <span>{renderHighlighted(item.line, isActiveRow)}</span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};

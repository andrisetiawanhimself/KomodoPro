import React, { useEffect, useState } from 'react';
import { AlertTriangle, Minus, Play, Plus, RefreshCw, Scale, Trash2, X } from 'lucide-react';

export interface ActionDialogConfig {
  mode: 'confirm' | 'scale';
  variant?: 'danger' | 'warning' | 'success' | 'info';
  title: string;
  description: string;
  confirmLabel?: string;
  initialReplicas?: number;
  onConfirm: (replicas?: number) => Promise<void> | void;
}

interface ActionDialogModalProps {
  dialog: ActionDialogConfig | null;
  onClose: () => void;
}

export const ActionDialogModal: React.FC<ActionDialogModalProps> = ({ dialog, onClose }) => {
  const [replicas, setReplicas] = useState<number>(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (dialog) {
      setReplicas(dialog.initialReplicas ?? 1);
      setBusy(false);
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, busy, onClose]);

  if (!dialog) return null;

  const variant = dialog.variant || (dialog.mode === 'scale' ? 'info' : 'warning');

  const iconBadge = () => {
    if (dialog.mode === 'scale') {
      return (
        <div className="w-10 h-10 rounded-xl bg-dignity/15 border border-dignity/40 text-dignity flex items-center justify-center shrink-0">
          <Scale className="w-5 h-5" />
        </div>
      );
    }
    if (variant === 'danger') {
      return (
        <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-400 flex items-center justify-center shrink-0">
          <Trash2 className="w-5 h-5" />
        </div>
      );
    }
    if (variant === 'success') {
      return (
        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
          <Play className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
        {dialog.title.toLowerCase().includes('restart') ? (
          <RefreshCw className="w-5 h-5" />
        ) : (
          <AlertTriangle className="w-5 h-5" />
        )}
      </div>
    );
  };

  const confirmBtnClass =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : variant === 'success'
      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
      : 'bg-dignity hover:bg-dignity-highlight text-slate-950';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await dialog.onConfirm(dialog.mode === 'scale' ? Math.max(0, replicas) : undefined);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Top Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-wisdom via-dignity to-wisdom" />

        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {iconBadge()}
              <div>
                <h3 className="text-sm font-semibold">{dialog.title}</h3>
                <p className="text-xs opacity-75 mt-1 leading-relaxed">{dialog.description}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="p-1 rounded-md opacity-60 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {dialog.mode === 'scale' && (
            <div
              className="p-3.5 rounded-lg border space-y-3"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium opacity-80">Target Replicas</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setReplicas((r) => Math.max(0, r - 1))}
                    className="w-8 h-8 rounded-md border flex items-center justify-center hover:border-dignity"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    autoFocus
                    value={replicas}
                    onChange={(e) => setReplicas(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                    className="w-20 h-8 text-center rounded-md border font-mono text-sm font-semibold outline-none focus:border-dignity"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setReplicas((r) => r + 1)}
                    className="w-8 h-8 rounded-md border flex items-center justify-center hover:border-dignity"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] opacity-60 mr-1">Quick:</span>
                {[0, 1, 2, 3, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReplicas(n)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors ${
                      replicas === n ? 'bg-dignity text-slate-950 border-dignity font-semibold' : 'opacity-75 hover:border-dignity'
                    }`}
                    style={{ borderColor: replicas === n ? undefined : 'var(--border-subtle)' }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-8 px-3.5 rounded-md border text-xs font-medium hover:border-dignity transition-colors"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`h-8 px-4 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 ${confirmBtnClass}`}
            >
              {busy ? 'Memproses...' : dialog.confirmLabel || (dialog.mode === 'scale' ? 'Apply Scale' : 'Konfirmasi')}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

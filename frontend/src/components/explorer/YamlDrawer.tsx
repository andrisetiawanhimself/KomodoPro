import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Save, X } from 'lucide-react';
import {
  ApplyResourceYAML,
  GetDynamicResourceYAML,
  GetResourceYAML,
} from '../../../wailsjs/go/bindings/ResourceAPI';
import { SaveTextFile } from '../../../wailsjs/go/bindings/SettingsAPI';

interface YamlDrawerProps {
  open: boolean;
  clusterId: string;
  kind: string;
  namespace: string;
  name: string;
  dynamicGvr?: { group: string; version: string; plural: string };
  onClose: () => void;
  onApplied?: () => void;
}

export const YamlDrawer: React.FC<YamlDrawerProps> = ({
  open,
  clusterId,
  kind,
  namespace,
  name,
  dynamicGvr,
  onClose,
  onApplied,
}) => {
  const [yamlText, setYamlText] = useState('');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !clusterId || !name) return;
    setLoading(true);
    setMessage(null);
    const loader = dynamicGvr
      ? GetDynamicResourceYAML(
          clusterId,
          dynamicGvr.group,
          dynamicGvr.version,
          dynamicGvr.plural,
          namespace,
          name
        )
      : GetResourceYAML(clusterId, kind, namespace, name);
    loader
      .then((res) => setYamlText(res))
      .catch((err) => setMessage({ type: 'err', text: String(err) }))
      .finally(() => setLoading(false));
  }, [open, clusterId, kind, namespace, name, dynamicGvr]);

  if (!open) return null;

  const handleApply = async () => {
    setApplying(true);
    setMessage(null);
    try {
      const res = await ApplyResourceYAML(clusterId, yamlText);
      setMessage({ type: 'ok', text: res });
      onApplied?.();
    } catch (err) {
      setMessage({ type: 'err', text: String(err) });
    } finally {
      setApplying(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(yamlText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = async () => {
    await SaveTextFile(`${kind.toLowerCase()}-${name}.yaml`, yamlText);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]">
      <div
        className="w-full max-w-3xl h-full flex flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div
          className="h-14 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">
              {kind} / {name}
            </div>
            <div className="text-[11px] opacity-70">
              Namespace: {namespace || 'cluster-scoped'} · Editable Manifest
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="h-8 px-2.5 rounded border text-xs flex items-center gap-1.5 hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={handleDownload}
              className="h-8 px-2.5 rounded border text-xs flex items-center gap-1.5 hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <button
              onClick={handleApply}
              disabled={applying || loading}
              className="h-8 px-3 rounded bg-dignity text-slate-950 text-xs font-semibold flex items-center gap-1.5 hover:bg-dignity-highlight disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{applying ? 'Applying...' : 'Apply YAML'}</span>
            </button>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded border flex items-center justify-center hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`px-4 py-2 text-xs border-b ${
              message.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="flex-1 p-3 overflow-hidden">
          {loading ? (
            <div className="h-full flex items-center justify-center text-xs opacity-70">
              Loading YAML manifest...
            </div>
          ) : (
            <textarea
              value={yamlText}
              onChange={(e) => setYamlText(e.target.value)}
              spellCheck={false}
              className="w-full h-full p-3 rounded-md border font-mono text-xs leading-relaxed outline-none resize-none focus:ring-1 focus:ring-dignity"
              style={{
                backgroundColor: 'var(--log-bg)',
                color: 'var(--log-fg)',
                borderColor: 'var(--border-subtle)',
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Plus, RefreshCw, ShieldAlert, Star, Trash2, X } from 'lucide-react';
import {
  DeleteCluster,
  IntrospectToken,
  ListAWSProfiles,
  ListNamespaces,
  SaveCluster,
  SetFavorite,
  SyncKubeconfig,
} from '../../../wailsjs/go/bindings/ClusterAPI';
import { AWSProfile, Cluster, JWTInfo, SaveClusterInput } from '../../types/komodo';
import { ActionDialogConfig, ActionDialogModal } from '../modals/ActionDialogModal';

interface ClusterManagerModalProps {
  open: boolean;
  clusters: Cluster[];
  onClose: () => void;
  onChanged: () => void;
}

const EMPTY_FORM: SaveClusterInput = {
  id: '',
  name: '',
  distro: 'okd',
  authProvider: 'okd_token',
  endpoint: '',
  caCertPem: '',
  skipTlsVerify: true,
  defaultNamespace: 'default',
  awsProfile: '',
  awsRegion: 'ap-southeast-3',
  eksClusterName: '',
  bearerToken: '',
  isFavorite: false,
};

export const ClusterManagerModal: React.FC<ClusterManagerModalProps> = ({
  open,
  clusters,
  onClose,
  onChanged,
}) => {
  const [form, setForm] = useState<SaveClusterInput>(EMPTY_FORM);
  const [jwtPreview, setJwtPreview] = useState<JWTInfo | null>(null);
  const [awsProfiles, setAwsProfiles] = useState<AWSProfile[]>([]);
  const [saving, setSaving] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<ActionDialogConfig | null>(null);
  const [availableNamespaces, setAvailableNamespaces] = useState<string[]>([]);
  const [manualNsMode, setManualNsMode] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrMsg('');
    setSyncMsg('');
    ListAWSProfiles()
      .then((p) => setAwsProfiles(p || []))
      .catch(() => setAwsProfiles([]));
  }, [open]);

  useEffect(() => {
    if (!form.bearerToken.trim()) {
      setJwtPreview(null);
      return;
    }
    const t = setTimeout(() => {
      IntrospectToken(form.bearerToken.trim())
        .then((info) => setJwtPreview(info))
        .catch(() => setJwtPreview(null));
    }, 200);
    return () => clearTimeout(t);
  }, [form.bearerToken]);

  if (!open) return null;

  const handleEdit = (c: Cluster) => {
    setForm({
      id: c.id,
      name: c.name,
      distro: c.distro,
      authProvider: c.authProvider,
      endpoint: c.endpoint,
      caCertPem: c.caCertPem || '',
      skipTlsVerify: c.skipTlsVerify,
      defaultNamespace: c.defaultNamespace || 'default',
      awsProfile: c.awsProfile || '',
      awsRegion: c.awsRegion || 'ap-southeast-3',
      eksClusterName: c.eksClusterName || '',
      bearerToken: '',
      isFavorite: c.isFavorite,
    });
    setErrMsg('');
    setManualNsMode(false);
    setAvailableNamespaces(c.defaultNamespace ? [c.defaultNamespace] : ['default']);
    ListNamespaces(c.id)
      .then((nss) => {
        if (nss && nss.length > 0) {
          const merged = Array.from(
            new Set([...(c.defaultNamespace ? [c.defaultNamespace] : []), ...nss])
          ).sort();
          setAvailableNamespaces(merged);
        }
      })
      .catch(() => {});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrMsg('');
    try {
      await SaveCluster(form);
      setForm(EMPTY_FORM);
      setJwtPreview(null);
      onChanged();
    } catch (err) {
      setErrMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncMsg('Syncing ~/.kube/config...');
    try {
      const res = await SyncKubeconfig('');
      setSyncMsg(`Found ${res.found} contexts · Added ${res.added} · Updated ${res.updated}`);
      onChanged();
    } catch (err) {
      setSyncMsg(`Sync error: ${err}`);
    }
  };

  const handleDelete = (id: string, name: string) => {
    setConfirmDialog({
      mode: 'confirm',
      variant: 'danger',
      title: 'Hapus Cluster',
      description: `Anda yakin ingin menghapus konfigurasi cluster "${name}" dari KomodoPro?`,
      confirmLabel: 'Hapus Cluster',
      onConfirm: async () => {
        await DeleteCluster(id);
        if (form.id === id) setForm(EMPTY_FORM);
        onChanged();
      },
    });
  };

  const handleToggleFav = async (c: Cluster) => {
    await SetFavorite(c.id, !c.isFavorite);
    onChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className="w-full max-w-5xl max-h-[88vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Header */}
        <div
          className="h-14 px-5 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2 className="text-sm font-semibold">Cluster & Credential Manager</h2>
            <p className="text-[11px] opacity-70">
              Kredensial disimpan lokal terenkripsi AES-256-GCM + Windows DPAPI
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSync}
              className="h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync ~/.kube/config</span>
            </button>
            <button
              onClick={onClose}
              className="h-8 w-8 rounded-md border flex items-center justify-center hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {syncMsg && (
          <div className="px-5 py-1.5 text-xs bg-wisdom/20 border-b border-dignity/30 text-dignity">
            {syncMsg}
          </div>
        )}

        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left: Cluster List */}
          <div
            className="md:col-span-5 border-r overflow-y-auto p-3 space-y-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-xs font-semibold opacity-75">Saved Clusters ({clusters.length})</span>
              <button
                onClick={() => setForm(EMPTY_FORM)}
                className="text-xs text-dignity hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> New
              </button>
            </div>

            {clusters.map((c) => (
              <div
                key={c.id}
                onClick={() => handleEdit(c)}
                className={`p-2.5 rounded-lg border cursor-pointer transition-colors ${
                  form.id === c.id ? 'border-dignity bg-dignity/10' : 'hover:border-dignity/50'
                }`}
                style={{
                  borderColor: form.id === c.id ? undefined : 'var(--border-subtle)',
                  backgroundColor: form.id === c.id ? undefined : 'var(--bg-elevated)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFav(c);
                      }}
                      className="shrink-0"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          c.isFavorite ? 'fill-dignity text-dignity' : 'opacity-40 hover:opacity-80'
                        }`}
                      />
                    </button>
                    <span className="text-xs font-semibold truncate">{c.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-wisdom/30 border border-dignity/30">
                      {c.distro}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(c.id, c.name);
                      }}
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-1 text-[11px] opacity-65 truncate">{c.endpoint}</div>
                <div className="mt-1 flex items-center justify-between text-[10px] opacity-60">
                  <span>{c.authProvider}</span>
                  <span>{c.source}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Add / Edit Form */}
          <form onSubmit={handleSubmit} className="md:col-span-7 overflow-y-auto p-5 space-y-3.5 text-xs">
            <div className="text-sm font-semibold">
              {form.id ? `Edit Cluster: ${form.name}` : 'Add New Cluster'}
            </div>

            {errMsg && (
              <div className="p-2.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400">
                {errMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 opacity-75">Cluster Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. okd-prod-imigrasi"
                  className="w-full h-8 px-2.5 rounded border outline-none focus:border-dignity"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="opacity-75">Default Namespace</label>
                  {availableNamespaces.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setManualNsMode((v) => !v)}
                      className="text-[10px] text-dignity hover:underline"
                    >
                      {manualNsMode ? 'Pilih dari list' : 'Ketik manual'}
                    </button>
                  )}
                </div>
                {!manualNsMode && availableNamespaces.length > 0 ? (
                  <select
                    value={form.defaultNamespace}
                    onChange={(e) => {
                      if (e.target.value === '__manual__') {
                        setManualNsMode(true);
                      } else {
                        setForm({ ...form, defaultNamespace: e.target.value });
                      }
                    }}
                    className="w-full h-8 px-2.5 rounded border outline-none focus:border-dignity"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {availableNamespaces.map((ns) => (
                      <option key={ns} value={ns}>
                        {ns}
                      </option>
                    ))}
                    <option value="__manual__">✏️ Ketik manual...</option>
                  </select>
                ) : (
                  <input
                    value={form.defaultNamespace}
                    onChange={(e) => setForm({ ...form, defaultNamespace: e.target.value })}
                    placeholder="default"
                    className="w-full h-8 px-2.5 rounded border outline-none focus:border-dignity"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 opacity-75">Distribution</label>
                <select
                  value={form.distro}
                  onChange={(e) => {
                    const distro = e.target.value;
                    setForm({
                      ...form,
                      distro,
                      authProvider: distro === 'eks' ? 'aws_sso_eks' : 'okd_token',
                    });
                  }}
                  className="w-full h-8 px-2.5 rounded border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <option value="okd">Red Hat OKD / OpenShift</option>
                  <option value="eks">AWS EKS</option>
                  <option value="vanilla">Vanilla Kubernetes</option>
                  <option value="k3s">K3s</option>
                </select>
              </div>

              <div>
                <label className="block mb-1 opacity-75">Auth Provider (Isolated)</label>
                <select
                  value={form.authProvider}
                  onChange={(e) => setForm({ ...form, authProvider: e.target.value })}
                  className="w-full h-8 px-2.5 rounded border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <option value="okd_token">OKD / K8s Bearer Token</option>
                  <option value="aws_sso_eks">AWS SSO (Native EKS Token)</option>
                  <option value="kubeconfig_cert">Kubeconfig Client Cert</option>
                  <option value="kubeconfig_exec">Kubeconfig Exec</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block mb-1 opacity-75">API Server Endpoint</label>
              <input
                required
                value={form.endpoint}
                onChange={(e) => setForm({ ...form, endpoint: e.target.value })}
                placeholder="https://api.okd.example.go.id:6443"
                className="w-full h-8 px-2.5 rounded border outline-none focus:border-dignity font-mono"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
            </div>

            {form.authProvider === 'aws_sso_eks' ? (
              <div className="p-3 rounded-lg border space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-amber-400">AWS EKS via AWS SSO</div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block mb-1 opacity-75">AWS Profile</label>
                    <select
                      value={form.awsProfile}
                      onChange={(e) => {
                        const prof = awsProfiles.find((p) => p.name === e.target.value);
                        setForm({
                          ...form,
                          awsProfile: e.target.value,
                          awsRegion: prof?.region || form.awsRegion,
                        });
                      }}
                      className="w-full h-8 px-2 rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <option value="">-- Select Profile --</option>
                      {awsProfiles.map((p) => (
                        <option key={p.name} value={p.name}>
                          {p.name} {p.sessionActive ? '✓' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 opacity-75">AWS Region</label>
                    <input
                      value={form.awsRegion}
                      onChange={(e) => setForm({ ...form, awsRegion: e.target.value })}
                      placeholder="ap-southeast-3"
                      className="w-full h-8 px-2 rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 opacity-75">EKS Cluster Name</label>
                    <input
                      value={form.eksClusterName}
                      onChange={(e) => setForm({ ...form, eksClusterName: e.target.value })}
                      placeholder="dokim-production-cluster"
                      className="w-full h-8 px-2 rounded border outline-none"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block opacity-75 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-dignity" />
                  Bearer Token {form.id && '(kosongkan jika tidak ingin mengganti)'}
                </label>
                <textarea
                  rows={3}
                  value={form.bearerToken}
                  onChange={(e) => setForm({ ...form, bearerToken: e.target.value })}
                  placeholder="eyJhbGciOiJSUzI1NiIs... atau sha256~..."
                  className="w-full p-2.5 rounded border font-mono text-[11px] outline-none focus:border-dignity"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                />
                {jwtPreview && (
                  <div
                    className="p-2.5 rounded border text-[11px] space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: jwtPreview.isExpired ? '#ef4444' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>JWT Introspection ({jwtPreview.tokenKind})</span>
                      {jwtPreview.isJwt && (
                        <span
                          className={`flex items-center gap-1 ${
                            jwtPreview.isExpired ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {jwtPreview.isExpired ? (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" /> Expired
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                            </>
                          )}
                        </span>
                      )}
                    </div>
                    {jwtPreview.subject && <div>Subject: {jwtPreview.subject}</div>}
                    {jwtPreview.serviceAccount && (
                      <div>
                        ServiceAccount: {jwtPreview.namespace}/{jwtPreview.serviceAccount}
                      </div>
                    )}
                    {jwtPreview.expiresAt && (
                      <div>Expires: {new Date(jwtPreview.expiresAt).toLocaleString('id-ID')}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.skipTlsVerify}
                onChange={(e) => setForm({ ...form, skipTlsVerify: e.target.checked })}
              />
              <span>Skip TLS Certificate Verification (InsecureSkipVerify)</span>
            </label>

            <div className="pt-2 flex justify-end gap-2">
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="h-8 px-3 rounded border hover:border-dignity"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Cancel Edit
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="h-8 px-4 rounded bg-dignity text-slate-950 font-semibold hover:bg-dignity-highlight disabled:opacity-50"
              >
                {saving ? 'Saving...' : form.id ? 'Update Cluster' : 'Save Cluster'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ActionDialogModal dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
};

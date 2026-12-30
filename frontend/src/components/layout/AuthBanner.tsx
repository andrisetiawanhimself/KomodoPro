import React, { useState } from 'react';
import { AlertTriangle, KeyRound } from 'lucide-react';
import { Cluster, ClusterStatus } from '../../types/komodo';

interface AuthBannerProps {
  cluster: Cluster | null;
  status: ClusterStatus | null;
  onUpdateOKDToken: (clusterId: string, token: string) => Promise<void>;
  onOpenAwsSso: () => void;
}

export const AuthBanner: React.FC<AuthBannerProps> = ({
  cluster,
  status,
  onUpdateOKDToken,
  onOpenAwsSso,
}) => {
  const [showInput, setShowInput] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [saving, setSaving] = useState(false);

  if (!cluster || !status) return null;

  const isEKS = cluster.authProvider === 'aws_sso_eks';
  const errLower = (status.error || '').toLowerCase();
  const awsExpired =
    isEKS && (errLower.includes('sso session expired') || errLower.includes('not logged in') || status.tokenExpired);
  const okdExpired = !isEKS && status.tokenExpired;

  if (!awsExpired && !okdExpired) return null;

  const handleSaveToken = async () => {
    if (!tokenInput.trim()) return;
    setSaving(true);
    try {
      await onUpdateOKDToken(cluster.id, tokenInput.trim());
      setTokenInput('');
      setShowInput(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 py-2.5 bg-amber-500/15 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 text-amber-300 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="font-medium text-amber-900 dark:text-amber-100">
          {awsExpired
            ? `Sesi AWS SSO untuk profile "${cluster.awsProfile || 'default'}" telah kedaluwarsa atau belum login.`
            : `Token autentikasi cluster "${cluster.name}" tidak valid atau sudah expired (HTTP 401).`}
        </span>
      </div>

      {awsExpired ? (
        <button
          onClick={onOpenAwsSso}
          className="px-3 py-1 rounded bg-amber-500 text-slate-950 font-semibold hover:bg-amber-400 transition-colors"
        >
          Login AWS SSO Sekarang
        </button>
      ) : (
        <div className="flex items-center gap-2">
          {showInput ? (
            <>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste bearer token baru..."
                className="h-7 px-2.5 rounded border text-xs w-64 outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                onClick={handleSaveToken}
                disabled={saving}
                className="h-7 px-3 rounded bg-dignity text-slate-950 font-semibold hover:bg-dignity-highlight disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Token'}
              </button>
              <button
                onClick={() => setShowInput(false)}
                className="h-7 px-2 rounded border border-amber-500/40 opacity-80 hover:opacity-100"
              >
                Batal
              </button>
            </>
          ) : (
            <button
              onClick={() => setShowInput(true)}
              className="px-3 py-1 rounded bg-dignity text-slate-950 font-semibold flex items-center gap-1.5 hover:bg-dignity-highlight transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Update Bearer Token
            </button>
          )}
        </div>
      )}
    </div>
  );
};

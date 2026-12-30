import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, ExternalLink, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import { ListAWSProfiles, PollAWSSSOLogin, StartAWSSSOLogin } from '../../../wailsjs/go/bindings/ClusterAPI';
import { AWSProfile, DeviceAuthSession } from '../../types/komodo';

interface AwsSsoModalProps {
  open: boolean;
  onClose: () => void;
  onLoggedIn: () => void;
}

export const AwsSsoModal: React.FC<AwsSsoModalProps> = ({ open, onClose, onLoggedIn }) => {
  const [profiles, setProfiles] = useState<AWSProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [authSession, setAuthSession] = useState<DeviceAuthSession | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const loadProfiles = () => {
    setLoading(true);
    ListAWSProfiles()
      .then((res) => setProfiles(res || []))
      .catch((err) => setErrMsg(String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!open) {
      setAuthSession(null);
      setStatusMsg('');
      setErrMsg('');
      return;
    }
    loadProfiles();
  }, [open]);

  if (!open) return null;

  const handleLogin = async (profileName: string) => {
    setErrMsg('');
    setStatusMsg(`Memulai AWS SSO Device Authorization untuk "${profileName}"...`);
    try {
      const sess = await StartAWSSSOLogin(profileName);
      setAuthSession(sess);
      setStatusMsg(`Silakan klik "Approve" di browser. Kode verifikasi: ${sess.userCode}`);
      const exp = await PollAWSSSOLogin(sess);
      setStatusMsg(`Login AWS SSO berhasil! Sesi aktif hingga ${exp}`);
      setAuthSession(null);
      loadProfiles();
      onLoggedIn();
    } catch (err) {
      setErrMsg(String(err));
      setAuthSession(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className="w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="h-14 px-5 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold">AWS SSO Session Manager</h2>
              <p className="text-[11px] opacity-70">Native Go OIDC Device Flow · Kompatibel ~/.aws/config</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadProfiles}
              className="h-8 px-2.5 rounded border text-xs flex items-center gap-1 hover:border-dignity"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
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

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          {authSession && (
            <div className="p-3.5 rounded-lg border border-dignity bg-dignity/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-dignity flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Menunggu konfirmasi browser untuk profile "{authSession.profile}"
                </span>
                <span className="font-mono text-sm font-bold px-2.5 py-0.5 rounded bg-wisdom text-dignity border border-dignity/50">
                  {authSession.userCode}
                </span>
              </div>
              <div className="text-[11px] opacity-80 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Browser otomatis dibuka ke: {authSession.verificationUri}</span>
              </div>
            </div>
          )}

          {statusMsg && !authSession && (
            <div className="p-2.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              {statusMsg}
            </div>
          )}
          {errMsg && (
            <div className="p-2.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400">
              {errMsg}
            </div>
          )}

          {profiles.length === 0 ? (
            <div className="py-8 text-center opacity-70">
              Tidak ada profile ditemukan di <code>~/.aws/config</code>.
            </div>
          ) : (
            <div className="space-y-2">
              {profiles.map((p) => (
                <div
                  key={p.name}
                  className="p-3 rounded-lg border flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{p.name}</span>
                      {p.sessionActive ? (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
                          <XCircle className="w-3 h-3" /> Expired / Offline
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] opacity-70 truncate">
                      Region: {p.region || '-'} · Account: {p.ssoAccountId || '-'} · Role: {p.ssoRoleName || '-'}
                    </div>
                    {p.expiresAt && (
                      <div className="text-[10px] opacity-60">
                        SSO Expires: {new Date(p.expiresAt).toLocaleString('id-ID')}
                      </div>
                    )}
                  </div>

                  {p.ssoStartUrl && (
                    <button
                      onClick={() => handleLogin(p.name)}
                      disabled={!!authSession}
                      className="h-8 px-3 rounded bg-dignity text-slate-950 font-semibold hover:bg-dignity-highlight disabled:opacity-50 shrink-0"
                    >
                      {p.sessionActive ? 'Re-login' : 'Login SSO'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

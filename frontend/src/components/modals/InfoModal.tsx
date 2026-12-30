import React, { useState } from 'react';
import { BookOpen, History, Info, X } from 'lucide-react';
import komodoIcon from '../../assets/komodo-icon.png';

interface InfoModalProps {
  open: boolean;
  onClose: () => void;
}

const CHANGELOG = [
  {
    version: 'v1.2.6',
    date: '2026-12-31',
    items: [
      'Icon baru transparan untuk KomodoPro.exe & Sidebar.',
      'Light Mode: track progress bar lebih cerah (#E2E8F0) & kontras teks hijau/kuning (#047857 / #B45309).',
      'Dark Mode: garis antar baris tabel lebih halus, layer kedalaman warna lebih jelas, dan checkbox adaptif (color-scheme: dark).',
      'Pods UX: toggle Compact row, tooltip detail CPU/Memory %, label "Scale to 0" + peringatan dampak, divider sebelum Delete, sembunyikan tooltip saat menu terbuka, dan badge OKD ungu.',
    ],
  },
  {
    version: 'v1.2.5',
    date: '2026-12-31',
    items: [
      'Default Auto-Refresh diatur ke 5s.',
      'Fix warna dropdown <select option> di Dark/Light Mode agar kontras dan konsisten.',
    ],
  },
  {
    version: 'v1.2.4',
    date: '2026-12-31',
    items: [
      'Upgrade pencarian Live Logs menjadi Find-in-Log (tanpa menyembunyikan baris konteks): highlight teks yang cocok, counter jumlah hasil, tombol Previous/Next, serta shortcut Ctrl+F & Enter/Shift+Enter.',
    ],
  },
  {
    version: 'v1.2.3',
    date: '2026-12-31',
    items: [
      'Menambahkan tombol Minimize Dock (melipat dock ke tab bar tanpa memutus sesi Terminal/Logs) dan memperbaiki Fullscreen Dock (top-12 hingga bawah layar).',
    ],
  },
  {
    version: 'v1.2.2',
    date: '2026-12-31',
    items: [
      'Upgrade tampilan tabel Pods: kolom POD NAME & HOST NODE (dengan tombol copy, Node/IP, badge container), pill Namespace & Phase, badge Restarts, serta kolom terpisah CPU & MEMORY dengan persentase & progress bar.',
      'Menyesuaikan teks Visual Standard di halaman About agar bersifat umum.',
    ],
  },
  {
    version: 'v1.2.1',
    date: '2026-12-31',
    items: [
      'Fix blank white screen saat berpindah menu di sidebar (sinkronisasi reset resourceData + null-safety pada tabel Nodes).',
      'Menambahkan React ErrorBoundary agar UI tidak pernah blank putih jika terjadi error runtime.',
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-12-31',
    items: [
      'Phase 2B (Access Control): ServiceAccounts, Roles, RoleBindings, ClusterRoles, ClusterRoleBindings, dan OKD SCC.',
      'Phase 2B (OKD Platform): DeploymentConfigs, BuildConfigs, Builds, ImageStreams, dan ClusterOperators (otomatis tampil di cluster OKD).',
      'Phase 2B (Extensions & Helm): Dynamic CRDs Explorer (drill-down ke Custom Resource + Edit/Apply YAML) dan Helm v3 Releases (zero-CLI native secret decoder).',
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-12-31',
    items: [
      'Phase 2A: Cluster Overview Dashboard (KPI Nodes, Pods Health, Deployments, Problem Pods, Recent Warnings).',
      'Nodes Explorer dengan Taints, kapasitas CPU/Mem, serta aksi Cordon / Uncordon & Drain.',
      'Menu baru: Namespaces, LimitRanges, PodDisruptionBudgets (PDB), dan EndpointSlices.',
      'Reorganisasi Sidebar: HPA dipindah ke Workloads; ResourceQuotas, LimitRanges, dan PDB di grup Cluster & Governance.',
    ],
  },
  {
    version: 'v1.0.9',
    date: '2026-12-31',
    items: [
      'Toggle sidebar disederhanakan menjadi tombol bulat navy berpinggir emas.',
      'Penjelasan singkat fungsi setiap menu resource (Pods, Services, Deployments, dll).',
      'Default Namespace di Cluster Manager kini berupa dropdown namespace eksisting + opsi ketik manual.',
      'Perbaikan embedding icon KomodoPro pada Windows binary (.exe).',
    ],
  },
  {
    version: 'v1.0.8',
    date: '2026-12-31',
    items: [
      'Frameless Custom Titlebar ala Antigravity/VS Code: bar hitam OS dihilangkan, tombol Minimize/Maximize/Close menyatu dengan Topbar + drag area.',
      'Auto-Refresh interval selector (Off / 5s / 15s / 30s) dengan silent background polling tanpa flicker.',
    ],
  },
  {
    version: 'v1.0.7',
    date: '2026-12-31',
    items: [
      'Mengganti seluruh popup browser standar (confirm/prompt) dengan ActionDialogModal bertema Ditjen Imigrasi (termasuk Scale stepper & preset).',
      'Toggle sidebar lengkung organik bergaris emas + hidden scrollbar pada sidebar.',
      'Setiap menu di sidebar kini memiliki ikon unik sesuai fungsinya (tanpa duplikasi).',
    ],
  },
  {
    version: 'v1.0.6',
    date: '2026-12-31',
    items: [
      'Multi-container Exec picker (pilih container seperti nginx/apgakum) + breadcrumb cluster/namespace/pod/container & tombol +Container di Terminal.',
      'Drag-to-resize Terminal & Live Logs dock ke atas/bawah secara bebas.',
      'Urutan aksi Pods: Live Logs, Exec Shell, View/Edit YAML, dan Pod Actions (Stop/Start kondisional, Restart, Delete).',
      'Toggle collapse/expand Sidebar dipindah ke tengah garis kanan sidebar.',
    ],
  },
  {
    version: 'v1.0.5',
    date: '2026-12-31',
    items: [
      'Sidebar collapse/expand toggle untuk ruang kerja lebih luas.',
      'Sorting kolom pada tabel Pods (Name, Namespace, Status, Restarts, CPU/Mem, Node, Age) + checkbox Select All.',
      'Subtitle sidebar diubah menjadi "Kubernetes Multi-Cluster" (title window tetap KOMODO).',
      'Menu Info & Guide (Panduan, Changelog v1.0.0–v1.0.5, About).',
    ],
  },
  {
    version: 'v1.0.4',
    date: '2026-12-30',
    items: [
      'Title window: "Kubernetes Operations Management & Deployment Orchestrator".',
      'Tombol AWS SSO status-aware (titik hijau aktif / badge "AWS SSO · Re-login" saat expired).',
      'Empty-state hint + tombol cepat "Lihat All Namespaces".',
      'Pembersihan Topbar (hapus icon folder Namespace & tombol Sync Kubeconfig redundan).',
    ],
  },
  {
    version: 'v1.0.3',
    date: '2026-12-30',
    items: [
      'Default "-- Pilih Cluster Kubernetes --" saat aplikasi dibuka (tidak auto-connect).',
      'Label "Namespace:" di Topbar & fix race condition perpindahan cluster OKD.',
    ],
  },
  {
    version: 'v1.0.2',
    date: '2026-12-30',
    items: [
      'Fix OKD CheckStatus & ListNamespaces fallback ke OpenShift Projects (project.openshift.io/v1) untuk token namespace-scoped.',
    ],
  },
  {
    version: 'v1.0.1',
    date: '2026-12-30',
    items: [
      'Start window Maximised (1280x760 normal) agar tombol Minimize/Maximize/Close selalu terlihat.',
      'Custom icon Komodo + Kubernetes, badge versi di kiri atas, dan kapsul status cluster satu baris.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-12-30',
    items: [
      'Rilis awal KomodoPro: Zero-CLI Pure Go (client-go + aws-sdk-go-v2 + SQLite AES-256-GCM/DPAPI).',
      'Resource Explorer (Workloads + Scale/Restart, Pods + Metrics, Network + OKD Routes, Config & Storage + Secrets Reveal, Events WIB).',
      'Pod Exec Terminal (xterm.js WebGL), Single/Multi-Pod Live Logs, YAML Viewer & Apply YAML, Ditjen Imigrasi Light/Dark Mode.',
    ],
  },
];

export const InfoModal: React.FC<InfoModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'guide' | 'changelog' | 'about'>('guide');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className="w-full max-w-2xl max-h-[85vh] rounded-xl border shadow-2xl flex flex-col overflow-hidden"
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
          <div className="flex items-center gap-2.5">
            <img src={komodoIcon} alt="KomodoPro" className="w-7 h-7 rounded-md" />
            <div>
              <div className="text-sm font-semibold">KomodoPro v1.2.6 — Pusat Informasi</div>
              <div className="text-[11px] opacity-70">Guide · Changelog · About</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-md border flex items-center justify-center hover:border-dignity"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="px-5 pt-2 flex gap-2 border-b text-xs shrink-0"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => setTab('guide')}
            className={`px-3 py-2 flex items-center gap-1.5 border-b-2 transition-colors ${
              tab === 'guide'
                ? 'border-dignity text-dignity font-semibold'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Guide
          </button>
          <button
            onClick={() => setTab('changelog')}
            className={`px-3 py-2 flex items-center gap-1.5 border-b-2 transition-colors ${
              tab === 'changelog'
                ? 'border-dignity text-dignity font-semibold'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Changelog
          </button>
          <button
            onClick={() => setTab('about')}
            className={`px-3 py-2 flex items-center gap-1.5 border-b-2 transition-colors ${
              tab === 'about'
                ? 'border-dignity text-dignity font-semibold'
                : 'border-transparent opacity-70 hover:opacity-100'
            }`}
          >
            <Info className="w-3.5 h-3.5" /> About
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4 leading-relaxed">
          {tab === 'guide' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-dignity mb-1">1. Koneksi Cluster (OKD & AWS EKS)</div>
                <p className="opacity-85">
                  Context dari <code>~/.kube/config</code> otomatis di-import saat startup. Untuk cluster <b>AWS EKS</b>, klik tombol <b>AWS SSO</b> di kanan atas untuk login via Device Code di browser. Untuk <b>OKD</b>, token disimpan terenkripsi lokal (AES-256-GCM + Windows DPAPI).
                </p>
              </div>
              <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-dignity mb-1">2. Multi-Pod Live Logs & Exec Terminal</div>
                <p className="opacity-85">
                  Centang beberapa pod sekaligus (atau gunakan checkbox <b>Select All</b>) lalu klik <b>Stream Multi-Pod Logs</b>. Untuk masuk ke shell container, klik ikon terminal (<code>&gt;_</code>) — mendukung Tab auto-complete, Ctrl+Shift+C/V, dan resize PTY otomatis.
                </p>
              </div>
              <div className="p-3 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="font-semibold text-dignity mb-1">3. Edit & Apply YAML</div>
                <p className="opacity-85">
                  Klik ikon YAML pada resource apa pun untuk melihat manifest bersih, edit langsung, lalu klik <b>Apply YAML</b>.
                </p>
              </div>
            </div>
          )}

          {tab === 'changelog' && (
            <div className="space-y-3">
              {CHANGELOG.map((rel) => (
                <div
                  key={rel.version}
                  className="p-3 rounded-lg border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-dignity">{rel.version}</span>
                    <span className="text-[11px] opacity-60">{rel.date}</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 opacity-85">
                    {rel.items.map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <img src={komodoIcon} alt="KomodoPro" className="w-12 h-12 rounded-xl border border-dignity/40" />
                <div>
                  <div className="text-sm font-bold">KomodoPro v1.2.6</div>
                  <div className="opacity-75">
                    Kubernetes Operations Management &amp; Deployment Orchestrator
                  </div>
                </div>
              </div>
              <p className="opacity-85">
                Aplikasi desktop standalone multi-cluster Kubernetes &amp; Red Hat OKD/OpenShift berbasis <b>Wails v2</b> (Go + React/TypeScript), dirancang agar berjalan <b>100% Zero-CLI</b> di Windows tanpa perlu instalasi manual <code>kubectl</code>, <code>oc</code>, maupun <code>aws</code> CLI.
              </p>
              <div className="p-3 rounded-lg border text-[11px] opacity-80 space-y-1" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>• Visual Standard: Wisdom Blue &amp; Dignity Gold</div>
                <div>• Security: SQLite lokal + Enkripsi AES-256-GCM &amp; Windows DPAPI</div>
                <div>• Timezone: Local WIB (UTC+7) untuk Events &amp; Audit</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

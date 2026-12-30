# KomodoPro

**Kubernetes Operations Management & Deployment Orchestrator** — Standalone Multi-Cluster Kubernetes & Red Hat OpenShift (OKD) Desktop Cockpit built with **Wails v2** (Go + React + TypeScript + Tailwind CSS + xterm.js WebGL).

## Key Features
- **100% Zero-CLI Native Binary**: Built with `k8s.io/client-go` and `aws-sdk-go-v2` — no manual `kubectl`, `oc`, or `aws` CLI installation required.
- **Multi-Cluster & Credential Manager**:
  - Auto-sync `~/.kube/config` on startup.
  - Red Hat OKD / OpenShift Bearer JWT introspection + `401` expiry detection.
  - AWS EKS via AWS SSO OIDC Device-Code login + presigned STS token (`k8s-aws-v1.*`) with strict provider isolation.
  - Local SQLite storage (`modernc.org/sqlite`) encrypted with **AES-256-GCM** & Windows DPAPI.
- **Cluster & Resource Explorer**:
  - **Overview Dashboard**: Node readiness, Pods health, Deployments, problem pods, and recent warnings.
  - **Cluster & Governance**: Nodes (Cordon / Uncordon / Drain), Namespaces, ResourceQuotas, LimitRanges, PodDisruptionBudgets.
  - **Workloads**: Pods (CPU/Mem % progress bars, Compact mode, Scale to 0 / Start / Restart / Delete), Deployments, StatefulSets, DaemonSets, ReplicaSets, Jobs, CronJobs, HPA.
  - **Network, Config & Storage**: Services, Ingresses, OKD Routes, EndpointSlices, NetworkPolicies, ConfigMaps, Secrets (Reveal), PV/PVC, StorageClasses.
  - **Access Control & Platform**: RBAC (ServiceAccounts, Roles, RoleBindings, ClusterRoles, ClusterRoleBindings), OKD SCC, OKD Platform (DeploymentConfigs, BuildConfigs, Builds, ImageStreams, ClusterOperators), Dynamic CRDs Explorer, and Helm v3 Releases.
  - **YAML Viewer / Editor + Apply YAML** & **Events (WIB UTC+7)**.
- **Workstation Terminal & Live Logs**:
  - Multi-container **Pod Exec PTY Terminal** (`xterm.js` WebGL, Tab auto-complete, real-time resize).
  - **Single & Multi-Pod Live Logs** with level filtering, Find-in-Log highlight (`Prev`/`Next`, `Ctrl+F`), line numbers, wrap, pause/follow, and export.
- **Visual Standard**: Wisdom Blue & Dignity Gold with full Light & Dark Mode support.

## Quick Download (Windows PowerShell)
Download the latest `KomodoPro.exe` directly to your Desktop:
```powershell
Invoke-WebRequest -Uri "https://github.com/andrisetiawanhimself/KomodoPro/releases/latest/download/KomodoPro.exe" -OutFile "$env:USERPROFILE\Desktop\KomodoPro.exe"
```

> **Note for Windows Server 2019 / Windows 10 LTSC**: Requires [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (already pre-installed on Windows 10/11 Desktop).

## Development & Build
```bash
# 1. Install frontend dependencies & build
cd frontend && npm install && npm run build && cd ..

# 2. Build Windows standalone executable
wails build -skipbindings -s
```

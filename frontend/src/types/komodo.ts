export type Distro = 'okd' | 'eks' | 'vanilla' | 'k3s';
export type AuthProvider = 'okd_token' | 'aws_sso_eks' | 'kubeconfig_cert' | 'kubeconfig_exec';

export interface Cluster {
  id: string;
  name: string;
  distro: Distro | string;
  authProvider: AuthProvider | string;
  endpoint: string;
  caCertPem: string;
  skipTlsVerify: boolean;
  defaultNamespace: string;
  awsProfile: string;
  awsRegion: string;
  eksClusterName: string;
  kubeContextName: string;
  tokenExpiresAt?: string;
  source: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveClusterInput {
  id: string;
  name: string;
  distro: string;
  authProvider: string;
  endpoint: string;
  caCertPem: string;
  skipTlsVerify: boolean;
  defaultNamespace: string;
  awsProfile: string;
  awsRegion: string;
  eksClusterName: string;
  bearerToken: string;
  isFavorite: boolean;
}

export interface ClusterStatus {
  clusterId: string;
  connected: boolean;
  tokenExpired: boolean;
  version: string;
  nodeCount: number;
  readyNodes: number;
  error?: string;
}

export interface JWTInfo {
  isJwt: boolean;
  tokenKind: string;
  subject: string;
  namespace: string;
  serviceAccount: string;
  issuer: string;
  issuedAt?: string;
  expiresAt?: string;
  isExpired: boolean;
  expiresInSeconds: number;
}

export interface AWSProfile {
  name: string;
  region: string;
  ssoSession?: string;
  ssoStartUrl?: string;
  ssoRegion?: string;
  ssoAccountId?: string;
  ssoRoleName?: string;
  sessionActive: boolean;
  expiresAt?: string;
}

export interface DeviceAuthSession {
  profile: string;
  ssoSession: string;
  startUrl: string;
  ssoRegion: string;
  clientId: string;
  clientSecret: string;
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
}

export interface KubeconfigSyncResult {
  path: string;
  found: number;
  added: number;
  updated: number;
  contexts: string[];
  warnings?: string[];
}

export interface WorkloadItem {
  kind: string;
  name: string;
  namespace: string;
  ready: string;
  replicas: number;
  available: number;
  age: string;
  createdAt: string;
  images: string[];
  schedule?: string;
  suspended?: boolean;
  statusText?: string;
}

export interface ContainerInfo {
  name: string;
  image: string;
  ready: boolean;
  restartCount: number;
  state: string;
}

export interface PodItem {
  name: string;
  namespace: string;
  status: string;
  ready: string;
  restarts: number;
  node: string;
  podIp: string;
  cpuMilli: number;
  memoryMiB: number;
  cpuLimitMilli: number;
  memLimitMiB: number;
  cpuPercent: number;
  memPercent: number;
  age: string;
  createdAt: string;
  containers: ContainerInfo[];
}

export interface ServiceItem {
  name: string;
  namespace: string;
  type: string;
  clusterIp: string;
  externalIp: string;
  ports: string[];
  age: string;
}

export interface IngressItem {
  name: string;
  namespace: string;
  className: string;
  hosts: string[];
  address: string;
  age: string;
}

export interface RouteItem {
  name: string;
  namespace: string;
  host: string;
  path: string;
  targetService: string;
  tls: string;
  age: string;
}

export interface NetworkPolicyItem {
  name: string;
  namespace: string;
  podSelector: string;
  policyTypes: string[];
  age: string;
}

export interface ConfigMapItem {
  name: string;
  namespace: string;
  keys: string[];
  data: Record<string, string>;
  age: string;
}

export interface SecretItem {
  name: string;
  namespace: string;
  type: string;
  keys: string[];
  data: Record<string, string>;
  age: string;
}

export interface PVItem {
  name: string;
  capacity: string;
  accessModes: string;
  reclaimPolicy: string;
  status: string;
  claim: string;
  storageClass: string;
  age: string;
}

export interface PVCItem {
  name: string;
  namespace: string;
  status: string;
  volume: string;
  capacity: string;
  accessModes: string;
  storageClass: string;
  age: string;
}

export interface StorageClassItem {
  name: string;
  provisioner: string;
  reclaimPolicy: string;
  bindingMode: string;
  isDefault: boolean;
  age: string;
}

export interface HPAItem {
  name: string;
  namespace: string;
  reference: string;
  minReplicas: number;
  maxReplicas: number;
  currentReplicas: number;
  desiredReplicas: number;
  age: string;
}

export interface ResourceQuotaItem {
  name: string;
  namespace: string;
  hard: Record<string, string>;
  used: Record<string, string>;
  age: string;
}

export interface EventItem {
  namespace: string;
  type: string;
  reason: string;
  object: string;
  message: string;
  source: string;
  count: number;
  lastSeen: string;
  age: string;
  unixTime: number;
}

export interface LogTarget {
  namespace: string;
  pod: string;
  container: string;
}

export interface LogLineEvent {
  pod: string;
  container: string;
  timestamp: string;
  level: 'error' | 'warn' | 'info';
  line: string;
  system?: boolean;
}

export interface ExecEvent {
  type: 'data' | 'exit' | 'error';
  data: string;
}

export type DockTab =
  | {
      id: string;
      type: 'exec';
      title: string;
      clusterId: string;
      clusterName: string;
      namespace: string;
      pod: string;
      container: string;
      containers: string[];
    }
  | {
      id: string;
      type: 'logs';
      title: string;
      clusterId: string;
      targets: LogTarget[];
    };

export interface NodeItem {
  name: string;
  status: string;
  roles: string;
  version: string;
  osImage: string;
  arch: string;
  internalIp: string;
  cpuCapacity: string;
  memCapacityMi: number;
  taints: string[];
  unschedulable: boolean;
  age: string;
}

export interface NamespaceItem {
  name: string;
  status: string;
  age: string;
  labels?: Record<string, string>;
}

export interface LimitRangeItem {
  name: string;
  namespace: string;
  limits: string[];
  age: string;
}

export interface PDBItem {
  name: string;
  namespace: string;
  minAvailable: string;
  maxUnavailable: string;
  currentHealthy: number;
  desiredHealthy: number;
  allowedDisruptions: number;
  age: string;
}

export interface EndpointSliceItem {
  name: string;
  namespace: string;
  addressType: string;
  ports: string[];
  endpoints: string[];
  age: string;
}

export interface ClusterOverview {
  nodesTotal: number;
  nodesReady: number;
  nodesCordoned: number;
  totalCpuCores: number;
  totalMemoryGiB: number;
  podsTotal: number;
  podsRunning: number;
  podsPending: number;
  podsFailed: number;
  deploymentsTotal: number;
  deploymentsReady: number;
  warningCount: number;
  problemPods: PodItem[];
  recentWarnings: EventItem[];
}

export interface ServiceAccountItem {
  name: string;
  namespace: string;
  secrets: number;
  age: string;
}

export interface RoleItem {
  name: string;
  namespace: string;
  rules: number;
  age: string;
}

export interface RoleBindingItem {
  name: string;
  namespace: string;
  roleRef: string;
  subjects: string[];
  age: string;
}

export interface SCCItem {
  name: string;
  priority: string;
  allowPrivileged: boolean;
  runAsUser: string;
  fsGroup: string;
  age: string;
}

export interface DeploymentConfigItem {
  name: string;
  namespace: string;
  ready: string;
  latestVersion: number;
  age: string;
}

export interface BuildConfigItem {
  name: string;
  namespace: string;
  strategy: string;
  sourceType: string;
  latestVersion: number;
  age: string;
}

export interface BuildItem {
  name: string;
  namespace: string;
  phase: string;
  strategy: string;
  age: string;
}

export interface ImageStreamItem {
  name: string;
  namespace: string;
  dockerRepo: string;
  tags: string[];
  age: string;
}

export interface ClusterOperatorItem {
  name: string;
  version: string;
  available: string;
  progressing: string;
  degraded: string;
  age: string;
}

export interface CRDItem {
  name: string;
  group: string;
  version: string;
  kind: string;
  plural: string;
  scope: string;
  age: string;
}

export interface CRDInstanceItem {
  name: string;
  namespace: string;
  kind: string;
  age: string;
}

export interface HelmReleaseItem {
  name: string;
  namespace: string;
  revision: number;
  status: string;
  chart: string;
  appVersion: string;
  updated: string;
  age: string;
}

export type ResourceSection =
  | 'overview'
  | 'nodes'
  | 'namespaces'
  | 'resourcequotas'
  | 'limitranges'
  | 'pdbs'
  | 'pods'
  | 'deployments'
  | 'statefulsets'
  | 'daemonsets'
  | 'replicasets'
  | 'jobs'
  | 'cronjobs'
  | 'hpas'
  | 'services'
  | 'ingresses'
  | 'routes'
  | 'endpointslices'
  | 'networkpolicies'
  | 'configmaps'
  | 'secrets'
  | 'pvs'
  | 'pvcs'
  | 'storageclasses'
  | 'serviceaccounts'
  | 'roles'
  | 'rolebindings'
  | 'clusterroles'
  | 'clusterrolebindings'
  | 'sccs'
  | 'deploymentconfigs'
  | 'buildconfigs'
  | 'builds'
  | 'imagestreams'
  | 'clusteroperators'
  | 'crds'
  | 'helm'
  | 'events';

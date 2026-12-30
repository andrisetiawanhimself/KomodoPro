export namespace auth {
	
	export class AWSProfile {
	    name: string;
	    region: string;
	    ssoSession?: string;
	    ssoStartUrl?: string;
	    ssoRegion?: string;
	    ssoAccountId?: string;
	    ssoRoleName?: string;
	    sessionActive: boolean;
	    // Go type: time
	    expiresAt?: any;
	
	    static createFrom(source: any = {}) {
	        return new AWSProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.region = source["region"];
	        this.ssoSession = source["ssoSession"];
	        this.ssoStartUrl = source["ssoStartUrl"];
	        this.ssoRegion = source["ssoRegion"];
	        this.ssoAccountId = source["ssoAccountId"];
	        this.ssoRoleName = source["ssoRoleName"];
	        this.sessionActive = source["sessionActive"];
	        this.expiresAt = this.convertValues(source["expiresAt"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DeviceAuthSession {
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
	
	    static createFrom(source: any = {}) {
	        return new DeviceAuthSession(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.profile = source["profile"];
	        this.ssoSession = source["ssoSession"];
	        this.startUrl = source["startUrl"];
	        this.ssoRegion = source["ssoRegion"];
	        this.clientId = source["clientId"];
	        this.clientSecret = source["clientSecret"];
	        this.deviceCode = source["deviceCode"];
	        this.userCode = source["userCode"];
	        this.verificationUri = source["verificationUri"];
	        this.verificationUriComplete = source["verificationUriComplete"];
	        this.expiresIn = source["expiresIn"];
	        this.interval = source["interval"];
	    }
	}
	export class JWTInfo {
	    isJwt: boolean;
	    tokenKind: string;
	    subject: string;
	    namespace: string;
	    serviceAccount: string;
	    issuer: string;
	    // Go type: time
	    issuedAt?: any;
	    // Go type: time
	    expiresAt?: any;
	    isExpired: boolean;
	    expiresInSeconds: number;
	
	    static createFrom(source: any = {}) {
	        return new JWTInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.isJwt = source["isJwt"];
	        this.tokenKind = source["tokenKind"];
	        this.subject = source["subject"];
	        this.namespace = source["namespace"];
	        this.serviceAccount = source["serviceAccount"];
	        this.issuer = source["issuer"];
	        this.issuedAt = this.convertValues(source["issuedAt"], null);
	        this.expiresAt = this.convertValues(source["expiresAt"], null);
	        this.isExpired = source["isExpired"];
	        this.expiresInSeconds = source["expiresInSeconds"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class KubeconfigSyncResult {
	    path: string;
	    found: number;
	    added: number;
	    updated: number;
	    contexts: string[];
	    warnings?: string[];
	
	    static createFrom(source: any = {}) {
	        return new KubeconfigSyncResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.path = source["path"];
	        this.found = source["found"];
	        this.added = source["added"];
	        this.updated = source["updated"];
	        this.contexts = source["contexts"];
	        this.warnings = source["warnings"];
	    }
	}

}

export namespace bindings {
	
	export class SaveClusterInput {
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
	
	    static createFrom(source: any = {}) {
	        return new SaveClusterInput(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.distro = source["distro"];
	        this.authProvider = source["authProvider"];
	        this.endpoint = source["endpoint"];
	        this.caCertPem = source["caCertPem"];
	        this.skipTlsVerify = source["skipTlsVerify"];
	        this.defaultNamespace = source["defaultNamespace"];
	        this.awsProfile = source["awsProfile"];
	        this.awsRegion = source["awsRegion"];
	        this.eksClusterName = source["eksClusterName"];
	        this.bearerToken = source["bearerToken"];
	        this.isFavorite = source["isFavorite"];
	    }
	}

}

export namespace k8s {
	
	export class ClusterStatus {
	    clusterId: string;
	    connected: boolean;
	    tokenExpired: boolean;
	    version: string;
	    nodeCount: number;
	    readyNodes: number;
	    error?: string;
	
	    static createFrom(source: any = {}) {
	        return new ClusterStatus(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.clusterId = source["clusterId"];
	        this.connected = source["connected"];
	        this.tokenExpired = source["tokenExpired"];
	        this.version = source["version"];
	        this.nodeCount = source["nodeCount"];
	        this.readyNodes = source["readyNodes"];
	        this.error = source["error"];
	    }
	}
	export class ConfigMapItem {
	    name: string;
	    namespace: string;
	    keys: string[];
	    data: Record<string, string>;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new ConfigMapItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.keys = source["keys"];
	        this.data = source["data"];
	        this.age = source["age"];
	    }
	}
	export class ContainerInfo {
	    name: string;
	    image: string;
	    ready: boolean;
	    restartCount: number;
	    state: string;
	
	    static createFrom(source: any = {}) {
	        return new ContainerInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.image = source["image"];
	        this.ready = source["ready"];
	        this.restartCount = source["restartCount"];
	        this.state = source["state"];
	    }
	}
	export class EventItem {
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
	
	    static createFrom(source: any = {}) {
	        return new EventItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.namespace = source["namespace"];
	        this.type = source["type"];
	        this.reason = source["reason"];
	        this.object = source["object"];
	        this.message = source["message"];
	        this.source = source["source"];
	        this.count = source["count"];
	        this.lastSeen = source["lastSeen"];
	        this.age = source["age"];
	        this.unixTime = source["unixTime"];
	    }
	}
	export class HPAItem {
	    name: string;
	    namespace: string;
	    reference: string;
	    minReplicas: number;
	    maxReplicas: number;
	    currentReplicas: number;
	    desiredReplicas: number;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new HPAItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.reference = source["reference"];
	        this.minReplicas = source["minReplicas"];
	        this.maxReplicas = source["maxReplicas"];
	        this.currentReplicas = source["currentReplicas"];
	        this.desiredReplicas = source["desiredReplicas"];
	        this.age = source["age"];
	    }
	}
	export class IngressItem {
	    name: string;
	    namespace: string;
	    className: string;
	    hosts: string[];
	    address: string;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new IngressItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.className = source["className"];
	        this.hosts = source["hosts"];
	        this.address = source["address"];
	        this.age = source["age"];
	    }
	}
	export class LogTarget {
	    namespace: string;
	    pod: string;
	    container: string;
	
	    static createFrom(source: any = {}) {
	        return new LogTarget(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.namespace = source["namespace"];
	        this.pod = source["pod"];
	        this.container = source["container"];
	    }
	}
	export class NetworkPolicyItem {
	    name: string;
	    namespace: string;
	    podSelector: string;
	    policyTypes: string[];
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new NetworkPolicyItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.podSelector = source["podSelector"];
	        this.policyTypes = source["policyTypes"];
	        this.age = source["age"];
	    }
	}
	export class PVCItem {
	    name: string;
	    namespace: string;
	    status: string;
	    volume: string;
	    capacity: string;
	    accessModes: string;
	    storageClass: string;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new PVCItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.status = source["status"];
	        this.volume = source["volume"];
	        this.capacity = source["capacity"];
	        this.accessModes = source["accessModes"];
	        this.storageClass = source["storageClass"];
	        this.age = source["age"];
	    }
	}
	export class PVItem {
	    name: string;
	    capacity: string;
	    accessModes: string;
	    reclaimPolicy: string;
	    status: string;
	    claim: string;
	    storageClass: string;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new PVItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.capacity = source["capacity"];
	        this.accessModes = source["accessModes"];
	        this.reclaimPolicy = source["reclaimPolicy"];
	        this.status = source["status"];
	        this.claim = source["claim"];
	        this.storageClass = source["storageClass"];
	        this.age = source["age"];
	    }
	}
	export class PodItem {
	    name: string;
	    namespace: string;
	    status: string;
	    ready: string;
	    restarts: number;
	    node: string;
	    podIp: string;
	    cpuMilli: number;
	    memoryMiB: number;
	    age: string;
	    createdAt: string;
	    containers: ContainerInfo[];
	    labels?: Record<string, string>;
	
	    static createFrom(source: any = {}) {
	        return new PodItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.status = source["status"];
	        this.ready = source["ready"];
	        this.restarts = source["restarts"];
	        this.node = source["node"];
	        this.podIp = source["podIp"];
	        this.cpuMilli = source["cpuMilli"];
	        this.memoryMiB = source["memoryMiB"];
	        this.age = source["age"];
	        this.createdAt = source["createdAt"];
	        this.containers = this.convertValues(source["containers"], ContainerInfo);
	        this.labels = source["labels"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ResourceQuotaItem {
	    name: string;
	    namespace: string;
	    hard: Record<string, string>;
	    used: Record<string, string>;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new ResourceQuotaItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.hard = source["hard"];
	        this.used = source["used"];
	        this.age = source["age"];
	    }
	}
	export class RouteItem {
	    name: string;
	    namespace: string;
	    host: string;
	    path: string;
	    targetService: string;
	    tls: string;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new RouteItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.host = source["host"];
	        this.path = source["path"];
	        this.targetService = source["targetService"];
	        this.tls = source["tls"];
	        this.age = source["age"];
	    }
	}
	export class SecretItem {
	    name: string;
	    namespace: string;
	    type: string;
	    keys: string[];
	    data: Record<string, string>;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new SecretItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.type = source["type"];
	        this.keys = source["keys"];
	        this.data = source["data"];
	        this.age = source["age"];
	    }
	}
	export class ServiceItem {
	    name: string;
	    namespace: string;
	    type: string;
	    clusterIp: string;
	    externalIp: string;
	    ports: string[];
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new ServiceItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.type = source["type"];
	        this.clusterIp = source["clusterIp"];
	        this.externalIp = source["externalIp"];
	        this.ports = source["ports"];
	        this.age = source["age"];
	    }
	}
	export class StorageClassItem {
	    name: string;
	    provisioner: string;
	    reclaimPolicy: string;
	    bindingMode: string;
	    isDefault: boolean;
	    age: string;
	
	    static createFrom(source: any = {}) {
	        return new StorageClassItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.provisioner = source["provisioner"];
	        this.reclaimPolicy = source["reclaimPolicy"];
	        this.bindingMode = source["bindingMode"];
	        this.isDefault = source["isDefault"];
	        this.age = source["age"];
	    }
	}
	export class WorkloadItem {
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
	    labels?: Record<string, string>;
	
	    static createFrom(source: any = {}) {
	        return new WorkloadItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.name = source["name"];
	        this.namespace = source["namespace"];
	        this.ready = source["ready"];
	        this.replicas = source["replicas"];
	        this.available = source["available"];
	        this.age = source["age"];
	        this.createdAt = source["createdAt"];
	        this.images = source["images"];
	        this.schedule = source["schedule"];
	        this.suspended = source["suspended"];
	        this.statusText = source["statusText"];
	        this.labels = source["labels"];
	    }
	}

}

export namespace storage {
	
	export class Cluster {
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
	    kubeContextName: string;
	    // Go type: time
	    tokenExpiresAt?: any;
	    source: string;
	    isFavorite: boolean;
	    // Go type: time
	    createdAt: any;
	    // Go type: time
	    updatedAt: any;
	
	    static createFrom(source: any = {}) {
	        return new Cluster(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.distro = source["distro"];
	        this.authProvider = source["authProvider"];
	        this.endpoint = source["endpoint"];
	        this.caCertPem = source["caCertPem"];
	        this.skipTlsVerify = source["skipTlsVerify"];
	        this.defaultNamespace = source["defaultNamespace"];
	        this.awsProfile = source["awsProfile"];
	        this.awsRegion = source["awsRegion"];
	        this.eksClusterName = source["eksClusterName"];
	        this.kubeContextName = source["kubeContextName"];
	        this.tokenExpiresAt = this.convertValues(source["tokenExpiresAt"], null);
	        this.source = source["source"];
	        this.isFavorite = source["isFavorite"];
	        this.createdAt = this.convertValues(source["createdAt"], null);
	        this.updatedAt = this.convertValues(source["updatedAt"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class LocalAuditLog {
	    id: string;
	    clusterId: string;
	    namespace: string;
	    action: string;
	    targetKind: string;
	    targetName: string;
	    details: string;
	    // Go type: time
	    createdAt: any;
	
	    static createFrom(source: any = {}) {
	        return new LocalAuditLog(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.clusterId = source["clusterId"];
	        this.namespace = source["namespace"];
	        this.action = source["action"];
	        this.targetKind = source["targetKind"];
	        this.targetName = source["targetName"];
	        this.details = source["details"];
	        this.createdAt = this.convertValues(source["createdAt"], null);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}


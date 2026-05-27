from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from enum import Enum


class PodStatus(str, Enum):
    Running = "Running"
    Pending = "Pending"
    Succeeded = "Succeeded"
    Failed = "Failed"
    CrashLoopBackOff = "CrashLoopBackOff"
    Terminated = "Terminated"
    Unknown = "Unknown"


class NodeConditionType(str, Enum):
    Ready = "Ready"
    MemoryPressure = "MemoryPressure"
    DiskPressure = "DiskPressure"
    PIDPressure = "PIDPressure"
    NetworkUnavailable = "NetworkUnavailable"


class ResourceMetrics(BaseModel):
    cpu_cores: float = 0.0
    memory_bytes: int = 0
    cpu_millicores: int = 0


class PodModel(BaseModel):
    name: str
    namespace: str
    node_name: Optional[str] = None
    status: PodStatus = PodStatus.Unknown
    phase: str = "Unknown"
    restart_count: int = 0
    cpu_request_millicores: int = 0
    memory_request_bytes: int = 0
    cpu_limit_millicores: int = 0
    memory_limit_bytes: int = 0
    labels: Dict[str, str] = {}
    deployment: Optional[str] = None
    start_time: Optional[str] = None
    pod_ip: Optional[str] = None
    ready: bool = False
    containers: List[Dict[str, Any]] = []


class DeploymentModel(BaseModel):
    name: str
    namespace: str
    replicas: int = 0
    ready_replicas: int = 0
    available_replicas: int = 0
    labels: Dict[str, str] = {}
    pods: List[str] = []


class ServiceModel(BaseModel):
    name: str
    namespace: str
    service_type: str = "ClusterIP"
    cluster_ip: Optional[str] = None
    ports: List[Dict[str, Any]] = []
    selector: Dict[str, str] = {}


class ConfigMapModel(BaseModel):
    name: str
    namespace: str
    data_keys: List[str] = []


class SecretModel(BaseModel):
    name: str
    namespace: str
    secret_type: str = "Opaque"


class NamespaceModel(BaseModel):
    name: str
    status: str = "Active"
    pods: List[PodModel] = []
    deployments: List[DeploymentModel] = []
    services: List[ServiceModel] = []
    config_maps: List[ConfigMapModel] = []
    secrets: List[SecretModel] = []


class NodeCondition(BaseModel):
    type: str
    status: str
    reason: Optional[str] = None
    message: Optional[str] = None


class NodeModel(BaseModel):
    name: str
    role: str = "worker"  # "control-plane" or "worker"
    status: str = "Ready"  # "Ready", "NotReady"
    cordoned: bool = False
    capacity_cpu_millicores: int = 0
    capacity_memory_bytes: int = 0
    allocatable_cpu_millicores: int = 0
    allocatable_memory_bytes: int = 0
    used_cpu_millicores: int = 0
    used_memory_bytes: int = 0
    cpu_pressure: float = 0.0   # 0.0 - 1.0
    memory_pressure: float = 0.0  # 0.0 - 1.0
    kernel_version: str = ""
    kubelet_version: str = ""
    os_image: str = ""
    pod_count: int = 0
    max_pods: int = 110
    internal_ip: str = ""
    conditions: List[NodeCondition] = []
    namespaces: List[NamespaceModel] = []


class ClusterEvent(BaseModel):
    id: str
    event_type: str  # "Normal", "Warning"
    reason: str
    message: str
    namespace: str
    object_name: str
    object_kind: str
    timestamp: str
    count: int = 1


class ClusterState(BaseModel):
    mock_mode: bool = False
    cluster_name: str = "kubecity-cluster"
    nodes: List[NodeModel] = []
    events: List[ClusterEvent] = []
    total_pods: int = 0
    running_pods: int = 0
    crashed_pods: int = 0
    pending_pods: int = 0
    total_nodes: int = 0
    ready_nodes: int = 0
    timestamp: str = ""

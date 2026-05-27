import random
import time
import asyncio
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from models import (
    ClusterState, NodeModel, NamespaceModel, PodModel, DeploymentModel,
    ServiceModel, ConfigMapModel, SecretModel, ClusterEvent, NodeCondition,
    PodStatus
)
import uuid

START_TIME = time.time()

NAMESPACES = ["production", "staging", "monitoring", "dev", "kube-system"]
NAMESPACE_COLORS = {
    "production": "cyan",
    "staging": "purple",
    "monitoring": "orange",
    "dev": "green",
    "kube-system": "pink",
}

DEPLOYMENTS = {
    "production": ["api-gateway", "user-service", "payment-service", "frontend"],
    "staging": ["api-gateway", "user-service", "feature-branch"],
    "monitoring": ["prometheus", "grafana", "alertmanager"],
    "dev": ["sandbox-app", "debug-service"],
    "kube-system": ["coredns", "metrics-server"],
}

event_counter = 0
disaster_active = False
disaster_start_time: Optional[float] = None
_state: Optional[ClusterState] = None
_events: List[ClusterEvent] = []


def _mb(mb: int) -> int:
    return mb * 1024 * 1024


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _random_start_time(hours_ago: int = 24) -> str:
    delta = timedelta(hours=random.randint(0, hours_ago), minutes=random.randint(0, 59))
    return (datetime.now(timezone.utc) - delta).isoformat()


def _make_pod(name: str, namespace: str, deployment: str, node: str,
              status: PodStatus = PodStatus.Running, restart_count: int = 0) -> PodModel:
    cpu_req = random.randint(50, 500)
    mem_req = _mb(random.randint(64, 512))
    return PodModel(
        name=name,
        namespace=namespace,
        node_name=node,
        status=status,
        phase=status.value if status != PodStatus.CrashLoopBackOff else "Running",
        restart_count=restart_count,
        cpu_request_millicores=cpu_req,
        memory_request_bytes=mem_req,
        cpu_limit_millicores=cpu_req * 2,
        memory_limit_bytes=mem_req * 2,
        labels={"app": deployment, "env": namespace},
        deployment=deployment,
        start_time=_random_start_time(),
        pod_ip=f"10.{random.randint(0,255)}.{random.randint(0,255)}.{random.randint(1,254)}",
        ready=status == PodStatus.Running,
        containers=[{
            "name": deployment,
            "image": f"registry.io/{deployment}:latest",
            "ready": status == PodStatus.Running,
            "restart_count": restart_count,
            "state": status.value,
        }]
    )


def _make_event(reason: str, message: str, namespace: str,
                obj_name: str, obj_kind: str = "Pod",
                event_type: str = "Warning") -> ClusterEvent:
    global event_counter
    event_counter += 1
    return ClusterEvent(
        id=str(uuid.uuid4()),
        event_type=event_type,
        reason=reason,
        message=message,
        namespace=namespace,
        object_name=obj_name,
        object_kind=obj_kind,
        timestamp=_now(),
        count=1,
    )


def build_initial_state() -> ClusterState:
    nodes = []

    # Node 0: control-plane
    cp_node = NodeModel(
        name="kubecity-control-plane",
        role="control-plane",
        status="Ready",
        cordoned=False,
        capacity_cpu_millicores=4000,
        capacity_memory_bytes=_mb(8192),
        allocatable_cpu_millicores=3800,
        allocatable_memory_bytes=_mb(7800),
        used_cpu_millicores=800,
        used_memory_bytes=_mb(2100),
        cpu_pressure=0.21,
        memory_pressure=0.27,
        kernel_version="6.5.0-1014-azure",
        kubelet_version="v1.29.2",
        os_image="Ubuntu 22.04.3 LTS",
        pod_count=0,
        max_pods=110,
        internal_ip="10.0.0.1",
        conditions=[
            NodeCondition(type="Ready", status="True"),
            NodeCondition(type="MemoryPressure", status="False"),
            NodeCondition(type="DiskPressure", status="False"),
        ],
        namespaces=[]
    )

    # Node 1: worker-1 (normal)
    w1_node = NodeModel(
        name="kubecity-worker-1",
        role="worker",
        status="Ready",
        cordoned=False,
        capacity_cpu_millicores=8000,
        capacity_memory_bytes=_mb(16384),
        allocatable_cpu_millicores=7800,
        allocatable_memory_bytes=_mb(15800),
        used_cpu_millicores=2400,
        used_memory_bytes=_mb(6200),
        cpu_pressure=0.31,
        memory_pressure=0.39,
        kernel_version="6.5.0-1014-azure",
        kubelet_version="v1.29.2",
        os_image="Ubuntu 22.04.3 LTS",
        pod_count=0,
        max_pods=110,
        internal_ip="10.0.0.2",
        conditions=[
            NodeCondition(type="Ready", status="True"),
            NodeCondition(type="MemoryPressure", status="False"),
            NodeCondition(type="DiskPressure", status="False"),
        ],
        namespaces=[]
    )

    # Node 2: worker-2 (high memory pressure)
    w2_node = NodeModel(
        name="kubecity-worker-2",
        role="worker",
        status="Ready",
        cordoned=False,
        capacity_cpu_millicores=8000,
        capacity_memory_bytes=_mb(16384),
        allocatable_cpu_millicores=7800,
        allocatable_memory_bytes=_mb(15800),
        used_cpu_millicores=6100,
        used_memory_bytes=_mb(14200),
        cpu_pressure=0.78,
        memory_pressure=0.87,
        kernel_version="6.5.0-1014-azure",
        kubelet_version="v1.29.2",
        os_image="Ubuntu 22.04.3 LTS",
        pod_count=0,
        max_pods=110,
        internal_ip="10.0.0.3",
        conditions=[
            NodeCondition(type="Ready", status="True"),
            NodeCondition(type="MemoryPressure", status="True", reason="KubeletHasInsufficientMemory"),
        ],
        namespaces=[]
    )

    nodes_list = [cp_node, w1_node, w2_node]

    # Distribute namespaces across nodes
    ns_node_map = {
        "kube-system": "kubecity-control-plane",
        "monitoring": "kubecity-control-plane",
        "production": "kubecity-worker-1",
        "staging": "kubecity-worker-1",
        "dev": "kubecity-worker-2",
    }

    # Planned pod status distribution
    pod_status_plan = {
        ("production", "api-gateway"): [PodStatus.Running, PodStatus.Running],
        ("production", "user-service"): [PodStatus.Running, PodStatus.CrashLoopBackOff],
        ("production", "payment-service"): [PodStatus.Running],
        ("production", "frontend"): [PodStatus.Running, PodStatus.Pending],
        ("staging", "api-gateway"): [PodStatus.Running],
        ("staging", "user-service"): [PodStatus.CrashLoopBackOff],
        ("staging", "feature-branch"): [PodStatus.Running],
        ("monitoring", "prometheus"): [PodStatus.Running],
        ("monitoring", "grafana"): [PodStatus.Running],
        ("monitoring", "alertmanager"): [PodStatus.CrashLoopBackOff],
        ("dev", "sandbox-app"): [PodStatus.Running, PodStatus.Pending],
        ("dev", "debug-service"): [PodStatus.Terminated],
        ("kube-system", "coredns"): [PodStatus.Running, PodStatus.Running],
        ("kube-system", "metrics-server"): [PodStatus.Running],
    }

    for ns_name, node_name in ns_node_map.items():
        node = next(n for n in nodes_list if n.name == node_name)
        deployments = []
        ns_pods: List[PodModel] = []

        for dep_name in DEPLOYMENTS.get(ns_name, []):
            dep_pods = []
            statuses = pod_status_plan.get((ns_name, dep_name), [PodStatus.Running])

            for i, status in enumerate(statuses):
                restart = random.randint(1, 15) if status == PodStatus.CrashLoopBackOff else random.randint(0, 2)
                pod = _make_pod(
                    name=f"{dep_name}-{uuid.uuid4().hex[:5]}",
                    namespace=ns_name,
                    deployment=dep_name,
                    node=node_name,
                    status=status,
                    restart_count=restart,
                )
                dep_pods.append(pod)
                ns_pods.append(pod)

            dep = DeploymentModel(
                name=dep_name,
                namespace=ns_name,
                replicas=len(dep_pods),
                ready_replicas=sum(1 for p in dep_pods if p.status == PodStatus.Running),
                available_replicas=sum(1 for p in dep_pods if p.status == PodStatus.Running),
                labels={"app": dep_name},
                pods=[p.name for p in dep_pods],
            )
            deployments.append(dep)

        ns = NamespaceModel(
            name=ns_name,
            status="Active",
            pods=ns_pods,
            deployments=deployments,
            services=[
                ServiceModel(name=f"{d}-svc", namespace=ns_name,
                             service_type="ClusterIP",
                             cluster_ip=f"10.96.{random.randint(0,255)}.{random.randint(1,254)}",
                             ports=[{"port": 80, "targetPort": 8080, "protocol": "TCP"}],
                             selector={"app": d})
                for d in DEPLOYMENTS.get(ns_name, [])
            ],
            config_maps=[ConfigMapModel(name=f"{ns_name}-config", namespace=ns_name, data_keys=["config.yaml"])],
            secrets=[SecretModel(name=f"{ns_name}-secrets", namespace=ns_name)],
        )
        node.namespaces.append(ns)
        node.pod_count = sum(len(n.pods) for n in node.namespaces)

    # Build initial events
    initial_events = [
        _make_event("BackOff", "Back-off restarting failed container user-service", "production", "user-service-abc12"),
        _make_event("BackOff", "Back-off restarting failed container alertmanager", "monitoring", "alertmanager-xyz99"),
        _make_event("Scheduled", "Successfully assigned production/frontend pod", "production", "frontend-pend01", "Pod", "Normal"),
        _make_event("Pulling", "Pulling image registry.io/frontend:latest", "production", "frontend-pend01", "Pod", "Normal"),
        _make_event("MemoryPressure", "Node memory pressure is high", "kube-system", "kubecity-worker-2", "Node"),
    ]

    total_pods = sum(len(ns.pods) for node in nodes_list for ns in node.namespaces)
    running = sum(1 for node in nodes_list for ns in node.namespaces for p in ns.pods if p.status == PodStatus.Running)
    crashed = sum(1 for node in nodes_list for ns in node.namespaces for p in ns.pods if p.status == PodStatus.CrashLoopBackOff)
    pending = sum(1 for node in nodes_list for ns in node.namespaces for p in ns.pods if p.status == PodStatus.Pending)

    state = ClusterState(
        mock_mode=True,
        cluster_name="kubecity-demo",
        nodes=nodes_list,
        events=initial_events,
        total_pods=total_pods,
        running_pods=running,
        crashed_pods=crashed,
        pending_pods=pending,
        total_nodes=len(nodes_list),
        ready_nodes=sum(1 for n in nodes_list if n.status == "Ready"),
        timestamp=_now(),
    )
    return state


def get_state() -> ClusterState:
    global _state, _events
    if _state is None:
        _state = build_initial_state()
        _events = list(_state.events)
    _state.events = _events[:50]
    return _state


def add_event(event: ClusterEvent):
    global _events
    _events.insert(0, event)
    if len(_events) > 100:
        _events = _events[:100]


def trigger_disaster():
    global disaster_active, disaster_start_time, _state
    if _state is None:
        return
    disaster_active = True
    disaster_start_time = time.time()

    all_pods = [p for node in _state.nodes for ns in node.namespaces for p in ns.pods
                if p.status == PodStatus.Running]
    victims = random.sample(all_pods, min(3, len(all_pods)))

    for pod in victims:
        pod.status = PodStatus.CrashLoopBackOff
        pod.restart_count += random.randint(3, 10)
        pod.ready = False
        add_event(_make_event(
            "BackOff",
            f"DISASTER: Back-off restarting failed container {pod.name}",
            pod.namespace, pod.name
        ))

    # Put worker-2 under extreme pressure
    for node in _state.nodes:
        if node.role == "worker" and node.name.endswith("-2"):
            node.cpu_pressure = 0.97
            node.memory_pressure = 0.98
            node.used_cpu_millicores = int(node.capacity_cpu_millicores * 0.97)
            node.used_memory_bytes = int(node.capacity_memory_bytes * 0.98)
            add_event(_make_event(
                "NodeUnderPressure",
                f"DISASTER: Node {node.name} under extreme CPU and memory pressure",
                "kube-system", node.name, "Node"
            ))

    _recalculate_totals()
    add_event(_make_event(
        "Disaster",
        "DISASTER SIMULATION TRIGGERED — 3 pods crashed, 1 node under extreme pressure",
        "default", "kubecity-disaster-sim", "Event", "Warning"
    ))


def recover_disaster():
    global disaster_active, _state
    if _state is None:
        return
    disaster_active = False

    for node in _state.nodes:
        if node.role == "worker" and node.name.endswith("-2"):
            node.cpu_pressure = 0.78
            node.memory_pressure = 0.87
            node.used_cpu_millicores = int(node.capacity_cpu_millicores * 0.78)
            node.used_memory_bytes = int(node.capacity_memory_bytes * 0.87)

    for node in _state.nodes:
        for ns in node.namespaces:
            for pod in ns.pods:
                if pod.status == PodStatus.CrashLoopBackOff:
                    pod.status = PodStatus.Running
                    pod.ready = True
                    add_event(_make_event(
                        "Started",
                        f"Container {pod.name} recovered and started successfully",
                        pod.namespace, pod.name, "Pod", "Normal"
                    ))

    _recalculate_totals()
    add_event(_make_event(
        "Recovery",
        "AUTO-RECOVERY: All crashed pods restarted, node pressure normalized",
        "default", "kubecity-recovery", "Event", "Normal"
    ))


def _recalculate_totals():
    global _state
    if not _state:
        return
    all_pods = [p for node in _state.nodes for ns in node.namespaces for p in ns.pods]
    _state.total_pods = len(all_pods)
    _state.running_pods = sum(1 for p in all_pods if p.status == PodStatus.Running)
    _state.crashed_pods = sum(1 for p in all_pods if p.status == PodStatus.CrashLoopBackOff)
    _state.pending_pods = sum(1 for p in all_pods if p.status == PodStatus.Pending)
    _state.ready_nodes = sum(1 for n in _state.nodes if n.status == "Ready")
    _state.timestamp = _now()

    for node in _state.nodes:
        node.pod_count = sum(len(ns.pods) for ns in node.namespaces)


async def simulate_events():
    """Background task that simulates cluster events over time."""
    global _state, disaster_active, disaster_start_time

    elapsed_at_blackout = 30
    elapsed_at_recovery = 60
    blackout_done = False
    recovery_done = False

    while True:
        await asyncio.sleep(5)
        if _state is None:
            continue

        elapsed = time.time() - START_TIME

        # Node blackout at 30s
        if elapsed >= elapsed_at_blackout and not blackout_done:
            blackout_done = True
            for node in _state.nodes:
                if node.name == "kubecity-worker-1":
                    node.status = "NotReady"
                    add_event(_make_event(
                        "NodeNotReady",
                        "Node kubecity-worker-1 is now NotReady — connection lost",
                        "kube-system", "kubecity-worker-1", "Node"
                    ))

        # Node recovery at 60s
        if elapsed >= elapsed_at_recovery and not recovery_done:
            recovery_done = True
            for node in _state.nodes:
                if node.name == "kubecity-worker-1":
                    node.status = "Ready"
                    add_event(_make_event(
                        "NodeReady",
                        "Node kubecity-worker-1 is Ready again — pods rescheduling",
                        "kube-system", "kubecity-worker-1", "Node", "Normal"
                    ))

        # Disaster auto-recovery
        if disaster_active and disaster_start_time and (time.time() - disaster_start_time > 20):
            recover_disaster()

        # Random pod crash/restart every 45s
        if int(elapsed) % 45 == 0 and int(elapsed) > 0:
            all_running = [p for node in _state.nodes for ns in node.namespaces
                           for p in ns.pods if p.status == PodStatus.Running]
            if all_running and random.random() < 0.3:
                victim = random.choice(all_running)
                victim.status = PodStatus.CrashLoopBackOff
                victim.restart_count += 1
                victim.ready = False
                add_event(_make_event(
                    "BackOff",
                    f"Container {victim.name} crashed (random failure simulation)",
                    victim.namespace, victim.name
                ))
                await asyncio.sleep(15)
                if victim.status == PodStatus.CrashLoopBackOff:
                    victim.status = PodStatus.Running
                    victim.ready = True
                    add_event(_make_event(
                        "Started", f"Container {victim.name} restarted successfully",
                        victim.namespace, victim.name, "Pod", "Normal"
                    ))

        # Slight CPU/memory drift for realism
        for node in _state.nodes:
            if node.status == "Ready":
                node.cpu_pressure = max(0.05, min(0.99, node.cpu_pressure + random.uniform(-0.02, 0.02)))
                node.memory_pressure = max(0.05, min(0.99, node.memory_pressure + random.uniform(-0.01, 0.01)))

        _recalculate_totals()
        _state.events = _events[:50]

import os
import logging
from typing import Optional
from models import (
    ClusterState, NodeModel, NamespaceModel, PodModel, DeploymentModel,
    ServiceModel, ConfigMapModel, SecretModel, ClusterEvent, NodeCondition,
    PodStatus
)
from datetime import datetime, timezone
import uuid

logger = logging.getLogger(__name__)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_cpu(cpu_str: str) -> int:
    """Parse CPU string to millicores."""
    if not cpu_str:
        return 0
    if cpu_str.endswith("m"):
        return int(cpu_str[:-1])
    if cpu_str.endswith("n"):
        return int(cpu_str[:-1]) // 1_000_000
    try:
        return int(float(cpu_str) * 1000)
    except Exception:
        return 0


def _parse_memory(mem_str: str) -> int:
    """Parse memory string to bytes."""
    if not mem_str:
        return 0
    suffixes = {"Ki": 1024, "Mi": 1024**2, "Gi": 1024**3, "Ti": 1024**4,
                "K": 1000, "M": 1000**2, "G": 1000**3}
    for suffix, mult in suffixes.items():
        if mem_str.endswith(suffix):
            return int(mem_str[:-len(suffix)]) * mult
    try:
        return int(mem_str)
    except Exception:
        return 0


def _pod_status(pod) -> PodStatus:
    phase = pod.status.phase or "Unknown"
    if pod.status.container_statuses:
        for cs in pod.status.container_statuses:
            if cs.state and cs.state.waiting:
                reason = cs.state.waiting.reason or ""
                if "CrashLoopBackOff" in reason:
                    return PodStatus.CrashLoopBackOff
                if "Error" in reason:
                    return PodStatus.Failed
    if phase == "Running":
        return PodStatus.Running
    if phase == "Pending":
        return PodStatus.Pending
    if phase == "Succeeded":
        return PodStatus.Succeeded
    if phase == "Failed":
        return PodStatus.Failed
    return PodStatus.Unknown


def try_load_k8s():
    """Try to load kubernetes config. Returns (client, apps_client, events_client) or None."""
    try:
        from kubernetes import client, config as k8s_config
        try:
            k8s_config.load_incluster_config()
            logger.info("Loaded in-cluster kubernetes config")
        except Exception:
            kubeconfig = os.environ.get("KUBECONFIG", os.path.expanduser("~/.kube/config"))
            k8s_config.load_kube_config(config_file=kubeconfig)
            logger.info(f"Loaded kubeconfig from {kubeconfig}")
        v1 = client.CoreV1Api()
        apps_v1 = client.AppsV1Api()
        # Quick connectivity test
        v1.list_namespace(_request_timeout=3)
        return v1, apps_v1
    except Exception as e:
        logger.warning(f"Could not connect to Kubernetes cluster: {e}")
        return None


def fetch_real_cluster_state(v1, apps_v1) -> Optional[ClusterState]:
    try:
        nodes_resp = v1.list_node()
        ns_resp = v1.list_namespace()
        pods_resp = v1.list_pod_for_all_namespaces()
        deps_resp = apps_v1.list_deployment_for_all_namespaces()
        svcs_resp = v1.list_service_for_all_namespaces()
        cms_resp = v1.list_config_map_for_all_namespaces()
        secrets_resp = v1.list_secret_for_all_namespaces()
        events_resp = v1.list_event_for_all_namespaces(limit=50)

        # Build pod index by namespace
        pods_by_ns: dict = {}
        for pod in pods_resp.items:
            ns = pod.metadata.namespace
            pods_by_ns.setdefault(ns, []).append(pod)

        # Build deployment index
        deps_by_ns: dict = {}
        for dep in deps_resp.items:
            ns = dep.metadata.namespace
            deps_by_ns.setdefault(ns, []).append(dep)

        # Build service index
        svcs_by_ns: dict = {}
        for svc in svcs_resp.items:
            ns = svc.metadata.namespace
            svcs_by_ns.setdefault(ns, []).append(svc)

        cms_by_ns: dict = {}
        for cm in cms_resp.items:
            cms_by_ns.setdefault(cm.metadata.namespace, []).append(cm)

        secrets_by_ns: dict = {}
        for s in secrets_resp.items:
            secrets_by_ns.setdefault(s.metadata.namespace, []).append(s)

        # Build nodes
        node_models = []
        ns_names = [n.metadata.name for n in ns_resp.items]

        for node in nodes_resp.items:
            name = node.metadata.name
            labels = node.metadata.labels or {}
            role = "control-plane" if any(
                k in labels for k in ["node-role.kubernetes.io/control-plane",
                                      "node-role.kubernetes.io/master"]
            ) else "worker"

            conditions_raw = node.status.conditions or []
            conditions = [
                NodeCondition(
                    type=c.type,
                    status=c.status,
                    reason=c.reason,
                    message=c.message
                ) for c in conditions_raw
            ]

            ready = any(c.type == "Ready" and c.status == "True" for c in conditions_raw)
            cordoned = node.spec.unschedulable or False

            capacity = node.status.capacity or {}
            allocatable = node.status.allocatable or {}

            cap_cpu = _parse_cpu(capacity.get("cpu", "0"))
            cap_mem = _parse_memory(capacity.get("memory", "0"))
            alloc_cpu = _parse_cpu(allocatable.get("cpu", "0"))
            alloc_mem = _parse_memory(allocatable.get("memory", "0"))

            # Compute used resources from pod requests
            node_pods = [p for p in pods_resp.items if p.spec.node_name == name]
            used_cpu = 0
            used_mem = 0
            for pod in node_pods:
                for container in (pod.spec.containers or []):
                    if container.resources and container.resources.requests:
                        used_cpu += _parse_cpu(container.resources.requests.get("cpu", "0"))
                        used_mem += _parse_memory(container.resources.requests.get("memory", "0"))

            cpu_pressure = min(1.0, used_cpu / max(alloc_cpu, 1))
            mem_pressure = min(1.0, used_mem / max(alloc_mem, 1))

            node_info = node.status.node_info or {}

            # Build namespaces with pods belonging to this node
            namespaces = []
            for ns_name in ns_names:
                ns_pods_raw = [p for p in pods_by_ns.get(ns_name, [])
                               if p.spec.node_name == name]
                if not ns_pods_raw and ns_name not in ["kube-system"] and role != "control-plane":
                    continue

                pod_models = []
                for pod in ns_pods_raw:
                    status = _pod_status(pod)
                    restart_count = 0
                    containers = []
                    if pod.status.container_statuses:
                        for cs in pod.status.container_statuses:
                            restart_count += cs.restart_count or 0
                            state_str = "Unknown"
                            if cs.state:
                                if cs.state.running:
                                    state_str = "Running"
                                elif cs.state.waiting:
                                    state_str = cs.state.waiting.reason or "Waiting"
                                elif cs.state.terminated:
                                    state_str = "Terminated"
                            containers.append({
                                "name": cs.name,
                                "image": cs.image,
                                "ready": cs.ready,
                                "restart_count": cs.restart_count,
                                "state": state_str,
                            })

                    pod_labels = pod.metadata.labels or {}
                    dep_name = pod_labels.get("app") or pod_labels.get("app.kubernetes.io/name")

                    cpu_req = 0
                    mem_req = 0
                    cpu_lim = 0
                    mem_lim = 0
                    for c in (pod.spec.containers or []):
                        if c.resources:
                            if c.resources.requests:
                                cpu_req += _parse_cpu(c.resources.requests.get("cpu", "0"))
                                mem_req += _parse_memory(c.resources.requests.get("memory", "0"))
                            if c.resources.limits:
                                cpu_lim += _parse_cpu(c.resources.limits.get("cpu", "0"))
                                mem_lim += _parse_memory(c.resources.limits.get("memory", "0"))

                    pod_models.append(PodModel(
                        name=pod.metadata.name,
                        namespace=ns_name,
                        node_name=name,
                        status=status,
                        phase=pod.status.phase or "Unknown",
                        restart_count=restart_count,
                        cpu_request_millicores=cpu_req,
                        memory_request_bytes=mem_req,
                        cpu_limit_millicores=cpu_lim,
                        memory_limit_bytes=mem_lim,
                        labels=pod_labels,
                        deployment=dep_name,
                        start_time=pod.status.start_time.isoformat() if pod.status.start_time else None,
                        pod_ip=pod.status.pod_ip,
                        ready=pod.status.conditions and any(
                            c.type == "Ready" and c.status == "True"
                            for c in pod.status.conditions
                        ),
                        containers=containers,
                    ))

                dep_models = [
                    DeploymentModel(
                        name=d.metadata.name,
                        namespace=ns_name,
                        replicas=d.spec.replicas or 0,
                        ready_replicas=d.status.ready_replicas or 0,
                        available_replicas=d.status.available_replicas or 0,
                        labels=d.metadata.labels or {},
                        pods=[p.name for p in pod_models if p.deployment == d.metadata.name],
                    )
                    for d in deps_by_ns.get(ns_name, [])
                ]

                svc_models = [
                    ServiceModel(
                        name=s.metadata.name,
                        namespace=ns_name,
                        service_type=s.spec.type or "ClusterIP",
                        cluster_ip=s.spec.cluster_ip,
                        ports=[{"port": p.port, "targetPort": str(p.target_port),
                                "protocol": p.protocol} for p in (s.spec.ports or [])],
                        selector=s.spec.selector or {},
                    )
                    for s in svcs_by_ns.get(ns_name, [])
                ]

                namespaces.append(NamespaceModel(
                    name=ns_name,
                    status="Active",
                    pods=pod_models,
                    deployments=dep_models,
                    services=svc_models,
                    config_maps=[ConfigMapModel(name=cm.metadata.name, namespace=ns_name,
                                               data_keys=list((cm.data or {}).keys()))
                                 for cm in cms_by_ns.get(ns_name, [])],
                    secrets=[SecretModel(name=s.metadata.name, namespace=ns_name,
                                        secret_type=s.type or "Opaque")
                             for s in secrets_by_ns.get(ns_name, [])],
                ))

            node_model = NodeModel(
                name=name,
                role=role,
                status="Ready" if ready else "NotReady",
                cordoned=cordoned,
                capacity_cpu_millicores=cap_cpu,
                capacity_memory_bytes=cap_mem,
                allocatable_cpu_millicores=alloc_cpu,
                allocatable_memory_bytes=alloc_mem,
                used_cpu_millicores=used_cpu,
                used_memory_bytes=used_mem,
                cpu_pressure=cpu_pressure,
                memory_pressure=mem_pressure,
                kernel_version=node_info.kernel_version or "",
                kubelet_version=node_info.kubelet_version or "",
                os_image=node_info.os_image or "",
                pod_count=len(node_pods),
                max_pods=int(allocatable.get("pods", "110")),
                internal_ip=next(
                    (a.address for a in (node.status.addresses or []) if a.type == "InternalIP"),
                    ""
                ),
                conditions=conditions,
                namespaces=namespaces,
            )
            node_models.append(node_model)

        all_pods = [p for n in node_models for ns in n.namespaces for p in ns.pods]

        event_models = []
        for ev in events_resp.items:
            event_models.append(ClusterEvent(
                id=str(uuid.uuid4()),
                event_type=ev.type or "Normal",
                reason=ev.reason or "",
                message=ev.message or "",
                namespace=ev.metadata.namespace or "",
                object_name=ev.involved_object.name or "",
                object_kind=ev.involved_object.kind or "",
                timestamp=ev.last_timestamp.isoformat() if ev.last_timestamp else _now(),
                count=ev.count or 1,
            ))

        return ClusterState(
            mock_mode=False,
            cluster_name="kubernetes",
            nodes=node_models,
            events=event_models,
            total_pods=len(all_pods),
            running_pods=sum(1 for p in all_pods if p.status == PodStatus.Running),
            crashed_pods=sum(1 for p in all_pods if p.status == PodStatus.CrashLoopBackOff),
            pending_pods=sum(1 for p in all_pods if p.status == PodStatus.Pending),
            total_nodes=len(node_models),
            ready_nodes=sum(1 for n in node_models if n.status == "Ready"),
            timestamp=_now(),
        )
    except Exception as e:
        logger.error(f"Failed to fetch real cluster state: {e}")
        return None

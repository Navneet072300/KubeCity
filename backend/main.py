import os
import asyncio
import logging
from typing import Set
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

import mock_data
import k8s_client
from models import ClusterState

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

MOCK_MODE = os.environ.get("MOCK_MODE", "").lower() in ("1", "true", "yes")
POLL_INTERVAL = int(os.environ.get("POLL_INTERVAL", "5"))

# Kubernetes clients (None in mock mode)
_k8s_v1 = None
_k8s_apps_v1 = None
_use_mock = MOCK_MODE

active_ws: Set[WebSocket] = set()
_broadcast_task = None


def init_k8s():
    global _k8s_v1, _k8s_apps_v1, _use_mock
    if MOCK_MODE:
        logger.info("MOCK_MODE forced — using mock data")
        _use_mock = True
        return
    result = k8s_client.try_load_k8s()
    if result is None:
        logger.warning("No Kubernetes cluster available — falling back to mock mode")
        _use_mock = True
    else:
        _k8s_v1, _k8s_apps_v1 = result
        _use_mock = False
        logger.info("Connected to real Kubernetes cluster")


def get_cluster_state() -> ClusterState:
    if _use_mock:
        return mock_data.get_state()
    state = k8s_client.fetch_real_cluster_state(_k8s_v1, _k8s_apps_v1)
    if state is None:
        logger.warning("Failed to fetch real cluster state, falling back to mock")
        return mock_data.get_state()
    return state


async def broadcast_loop():
    while True:
        await asyncio.sleep(POLL_INTERVAL)
        if not active_ws:
            continue
        try:
            state = get_cluster_state()
            payload = state.model_dump_json()
            dead = set()
            for ws in active_ws:
                try:
                    await ws.send_text(payload)
                except Exception:
                    dead.add(ws)
            active_ws.difference_update(dead)
        except Exception as e:
            logger.error(f"Broadcast error: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_k8s()
    mock_data.get_state()  # warm up mock state
    bg_tasks = []
    if _use_mock:
        task = asyncio.create_task(mock_data.simulate_events())
        bg_tasks.append(task)
    bcast = asyncio.create_task(broadcast_loop())
    bg_tasks.append(bcast)
    yield
    for t in bg_tasks:
        t.cancel()


app = FastAPI(title="KubeCity API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/cluster", response_model=ClusterState)
async def get_cluster():
    return get_cluster_state()


@app.get("/api/nodes")
async def get_nodes():
    state = get_cluster_state()
    return {"nodes": [n.model_dump() for n in state.nodes]}


@app.get("/api/events")
async def get_events():
    state = get_cluster_state()
    return {"events": [e.model_dump() for e in state.events]}


@app.post("/api/disaster")
async def trigger_disaster():
    if not _use_mock:
        return {"error": "Disaster simulation only available in mock mode"}
    mock_data.trigger_disaster()
    return {"status": "disaster triggered"}


@app.post("/api/recover")
async def trigger_recovery():
    if not _use_mock:
        return {"error": "Recovery simulation only available in mock mode"}
    mock_data.recover_disaster()
    return {"status": "recovery triggered"}


@app.get("/api/health")
async def health():
    return {"status": "ok", "mock_mode": _use_mock}


@app.websocket("/ws/cluster")
async def websocket_cluster(websocket: WebSocket):
    await websocket.accept()
    active_ws.add(websocket)
    logger.info(f"WebSocket client connected. Total: {len(active_ws)}")
    try:
        # Send initial state immediately
        state = get_cluster_state()
        await websocket.send_text(state.model_dump_json())
        # Keep alive — wait for disconnect
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.warning(f"WebSocket error: {e}")
    finally:
        active_ws.discard(websocket)
        logger.info(f"WebSocket client disconnected. Total: {len(active_ws)}")

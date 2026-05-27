# KubeCity 🏙️

**A real-time Kubernetes cluster visualizer — your cluster as a living city.**

KubeCity maps every Kubernetes concept to a city metaphor:

| Kubernetes | City |
|---|---|
| Cluster | Metropolitan area |
| Node | District |
| Namespace | Neighborhood |
| Deployment | City block |
| Pod (Running) | Lit building with glowing windows |
| Pod (CrashLoopBackOff) | Building on fire 🔥 |
| Pod (Pending) | Building under construction 🚧 |
| Pod (Terminated) | Demolished ruins |
| Node NotReady | District blackout ⚡ |
| Node cordoned | Fenced-off district |
| High CPU/memory | Red heatmap overlay |
| Services | Road connections |
| ConfigMaps/Secrets | Utility infrastructure |

---

## Quick Start

### Docker Compose (recommended)

```bash
git clone https://github.com/yourname/kubecity
cd kubecity
docker-compose up
```

Open **http://localhost:5173**

---

## Connecting to a Real Cluster

KubeCity auto-detects your kubeconfig:

```bash
# Uses ~/.kube/config by default
docker-compose up

# Or point to a specific kubeconfig
KUBECONFIG=/path/to/kubeconfig docker-compose up
```

The backend mounts `~/.kube` as a read-only volume. If the cluster is unreachable, it automatically falls back to mock mode.

---

## Mock Mode

If no cluster is available (or `MOCK_MODE=true`), KubeCity generates a realistic demo cluster:

- **3 nodes**: 1 control-plane + 2 workers
- **5 namespaces**: production, staging, monitoring, dev, kube-system
- **~25 pods** with varied statuses: running, crashed, pending, terminated
- **worker-2** starts at high memory pressure (heatmap demo)
- **30s**: worker-1 goes NotReady (blackout effect)
- **60s**: worker-1 recovers, pods reschedule
- Random crash/restart events every 45s

Force mock mode:
```bash
MOCK_MODE=true docker-compose up
```

---

## Local Development (no Docker)

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## Demo Script (Interviews / Presentations)

1. **Open http://localhost:5173**
   - "This is your Kubernetes cluster — rendered as a city."
   - Point to districts: "Each zone is a node. The purple badge = control plane, teal = worker."

2. **Walk through the metaphor**
   - Hover a district → tooltip shows node capacity, CPU/memory pressure, kernel version.
   - Point to glowing buildings → "Running pods. Height = CPU request, windows glow at night."
   - Point to red buildings → "CrashLoopBackOff. The fire is real-time."
   - Point to worker-2's orange heatmap → "Memory pressure. The district is warming up."

3. **Click a building** → Side panel shows full pod details: containers, restarts, resources, IP.

4. **Trigger Disaster** (sidebar button)
   - 3 pods instantly catch fire.
   - worker-2's district turns deep red.
   - Event feed floods with Warning events.
   - "In a real cluster, this is what a memory-exhaustion incident looks like."

5. **Watch auto-recovery (20 seconds)**
   - Fires go out. Buildings rebuild.
   - Heatmap cools.
   - Event feed shows recovery messages.

6. **Namespace filter** → toggle off staging → its neighborhood disappears from the canvas.

---

## Architecture

```
frontend (React + Vite + D3)
    ↕  WebSocket /ws/cluster  (full state every 5s)
    ↕  REST /api/*
backend (FastAPI + Python)
    ↕  kubernetes Python client  OR  mock_data generator
```

### API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/cluster` | Full cluster state |
| GET | `/api/nodes` | Node list with metrics |
| GET | `/api/events` | Recent cluster events |
| POST | `/api/disaster` | Trigger disaster simulation |
| POST | `/api/recover` | Trigger recovery |
| GET | `/api/health` | Health check |
| WS | `/ws/cluster` | Real-time state stream |

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `MOCK_MODE` | `false` | Force mock data |
| `POLL_INTERVAL` | `5` | WebSocket update interval (seconds) |
| `KUBECONFIG` | `~/.kube/config` | Path to kubeconfig |

---

## Tech Stack

- **Frontend**: React 18, Vite, D3.js, Tailwind CSS
- **Backend**: FastAPI, Python 3.11, kubernetes-python-client
- **Real-time**: WebSocket (native FastAPI)
- **Containerization**: Docker + Docker Compose
# KubeCity

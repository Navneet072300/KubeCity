import React, { useRef } from 'react'
import { cpuToHeight, nsColor } from '../utils/heatmap.js'

const STATUS_CONFIG = {
  Running: { windowColor: '#fde68a', roofColor: '#1e40af', wallColor: '#1e3a5f' },
  Pending: { windowColor: '#fbbf24', roofColor: '#78350f', wallColor: '#451a03' },
  CrashLoopBackOff: { windowColor: '#fee2e2', roofColor: '#7f1d1d', wallColor: '#450a0a' },
  Failed: { windowColor: '#fca5a5', roofColor: '#7f1d1d', wallColor: '#450a0a' },
  Succeeded: { windowColor: '#d1d5db', roofColor: '#374151', wallColor: '#1f2937' },
  Terminated: { windowColor: '#4b5563', roofColor: '#1f2937', wallColor: '#111827' },
  Unknown: { windowColor: '#6b7280', roofColor: '#374151', wallColor: '#1f2937' },
}

function FireFlame({ x, y, w }) {
  return (
    <g className="fire-anim" transform={`translate(${x + w / 2 - 8}, ${y - 14})`}>
      <ellipse cx="8" cy="12" rx="6" ry="8" fill="#f97316" opacity="0.9" />
      <ellipse cx="5" cy="10" rx="3" ry="5" fill="#ef4444" opacity="0.8" />
      <ellipse cx="11" cy="11" rx="3" ry="4" fill="#fbbf24" opacity="0.9" />
      <ellipse cx="8" cy="8" rx="2" ry="3" fill="#fde68a" opacity="0.95" />
    </g>
  )
}

function Scaffolding({ x, y, w, h }) {
  return (
    <g className="scaffold-anim">
      {/* Diagonal cross pattern */}
      <line x1={x} y1={y} x2={x + w} y2={y + h} stroke="#fbbf24" strokeWidth="1" strokeDasharray="3,3" />
      <line x1={x + w} y1={y} x2={x} y2={y + h} stroke="#fbbf24" strokeWidth="1" strokeDasharray="3,3" />
      {/* Horizontal platforms */}
      {[0.33, 0.66].map((f, i) => (
        <line key={i} x1={x - 3} y1={y + h * f} x2={x + w + 3} y2={y + h * f}
          stroke="#fbbf24" strokeWidth="1.5" />
      ))}
      {/* Vertical poles */}
      {[0, 0.5, 1].map((f, i) => (
        <line key={i} x1={x + w * f} y1={y} x2={x + w * f} y2={y + h}
          stroke="#fbbf24" strokeWidth="1" />
      ))}
    </g>
  )
}

function BuildingWindows({ x, y, w, h, color, status }) {
  const WSIZE = 4
  const WGAP_X = 7
  const WGAP_Y = 7
  const cols = Math.max(1, Math.floor((w - 6) / (WSIZE + WGAP_X)))
  const rows = Math.max(1, Math.floor((h - 8) / (WSIZE + WGAP_Y)))
  const windows = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x + 4 + c * (WSIZE + WGAP_X)
      const wy = y + 6 + r * (WSIZE + WGAP_Y)
      const lit = status === 'Running' && Math.random() > 0.2
      windows.push(
        <rect key={`${r}-${c}`}
          x={wx} y={wy} width={WSIZE} height={WSIZE}
          fill={lit ? color : '#0f172a'}
          opacity={lit ? 0.9 : 0.4}
          rx={0.5}
          className={lit ? 'window-glow' : ''}
        />
      )
    }
  }
  return <>{windows}</>
}

export default function Building({ pod, x, y, namespace, onClick }) {
  const status = pod.status || 'Unknown'
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Unknown
  const nsClr = nsColor(namespace)

  const w = 32
  const h = Math.max(20, Math.min(70, 20 + (pod.cpu_request_millicores / 1000) * 50))
  const bx = x
  const by = y - h

  const isCrashed = status === 'CrashLoopBackOff' || status === 'Failed'
  const isPending = status === 'Pending'
  const isTerminated = status === 'Terminated' || status === 'Succeeded'
  const isRunning = status === 'Running'

  return (
    <g
      className="cursor-pointer"
      onClick={() => onClick && onClick(pod)}
      style={{ transition: 'opacity 0.3s' }}
    >
      {/* Ruins base for terminated */}
      {isTerminated && (
        <rect x={bx} y={by + h - 6} width={w} height={6}
          fill="#374151" opacity={0.5} rx={1} />
      )}

      {/* Building body */}
      {!isTerminated && (
        <>
          {/* Side face (right) */}
          <rect x={bx + w - 4} y={by + 4} width={4} height={h}
            fill={cfg.wallColor} opacity={0.6} />
          {/* Front face */}
          <rect x={bx} y={by} width={w} height={h}
            fill={cfg.wallColor}
            stroke={isRunning ? nsClr.border : isCrashed ? '#ef4444' : '#374151'}
            strokeWidth={isRunning ? 1.5 : 1}
            rx={1}
          />
          {/* Roof */}
          <rect x={bx - 2} y={by} width={w + 4} height={4}
            fill={cfg.roofColor} rx={1} />
        </>
      )}

      {/* Windows (running buildings only) */}
      {isRunning && !isPending && (
        <BuildingWindows x={bx} y={by} w={w} h={h}
          color={cfg.windowColor} status={status} />
      )}

      {/* Scaffolding for pending */}
      {isPending && !isTerminated && (
        <Scaffolding x={bx} y={by} w={w} h={h} />
      )}

      {/* Fire for crashed pods */}
      {isCrashed && (
        <FireFlame x={bx} y={by} w={w} />
      )}

      {/* Ambient glow on running pods */}
      {isRunning && (
        <rect x={bx - 2} y={by - 2} width={w + 4} height={h + 4}
          fill="none"
          stroke={nsClr.glow}
          strokeWidth={1}
          opacity={0.4}
          rx={2}
          className="window-glow"
        />
      )}

      {/* Pod name label on hover (show as title) */}
      <title>{`${pod.name}\nStatus: ${status}\nRestarts: ${pod.restart_count}\nCPU: ${pod.cpu_request_millicores}m\nMemory: ${Math.round(pod.memory_request_bytes / 1024 / 1024)}Mi`}</title>
    </g>
  )
}

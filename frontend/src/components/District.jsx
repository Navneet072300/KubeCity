import React, { useState } from 'react'
import Neighborhood from './Neighborhood.jsx'
import NodeTooltip from './NodeTooltip.jsx'
import { pressureToColor, pressureToBorderColor } from '../utils/heatmap.js'

export default function District({ node, onPodClick }) {
  const [tooltip, setTooltip] = useState(null)

  const isBlackout = node.status === 'NotReady'
  const isCordoned = node.cordoned
  const isControlPlane = node.role === 'control-plane'
  const pressure = Math.max(node.cpu_pressure || 0, node.memory_pressure || 0)
  const heatColor = pressureToColor(pressure)
  const borderColor = isBlackout ? '#ef4444' : isCordoned ? '#fbbf24' : pressureToBorderColor(pressure)

  return (
    <g>
      {/* District background */}
      <rect
        x={node.x} y={node.y} width={node.w} height={node.h}
        fill={isBlackout ? '#020617' : isControlPlane ? 'rgba(124,58,237,0.06)' : 'rgba(15,23,42,0.8)'}
        stroke={borderColor}
        strokeWidth={isBlackout ? 2 : 1.5}
        strokeDasharray={isCordoned ? '8,4' : 'none'}
        rx={6}
        className={isBlackout ? 'blackout-pulse' : ''}
      />

      {/* Heatmap overlay */}
      {!isBlackout && (
        <rect
          x={node.x} y={node.y} width={node.w} height={node.h}
          fill={heatColor}
          rx={6}
          pointerEvents="none"
        />
      )}

      {/* Floor grid lines */}
      {!isBlackout && (
        <g opacity={0.04} pointerEvents="none">
          {Array.from({ length: Math.floor(node.w / 20) }).map((_, i) => (
            <line key={`v${i}`}
              x1={node.x + i * 20} y1={node.y}
              x2={node.x + i * 20} y2={node.y + node.h}
              stroke="#94a3b8" strokeWidth={0.5} />
          ))}
          {Array.from({ length: Math.floor(node.h / 20) }).map((_, i) => (
            <line key={`h${i}`}
              x1={node.x} y1={node.y + i * 20}
              x2={node.x + node.w} y2={node.y + i * 20}
              stroke="#94a3b8" strokeWidth={0.5} />
          ))}
        </g>
      )}

      {/* Cordoned fence markers */}
      {isCordoned && !isBlackout && (
        <>
          {[...Array(Math.floor(node.w / 18))].map((_, i) => (
            <text key={i} x={node.x + 4 + i * 18} y={node.y + node.h - 4}
              fontSize={8} fill="#fbbf24" opacity={0.6}>🚧</text>
          ))}
        </>
      )}

      {/* Node header */}
      <g
        onMouseMove={(e) => {
          const rect = e.currentTarget.closest('svg').getBoundingClientRect()
          setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top })
        }}
        onMouseLeave={() => setTooltip(null)}
        style={{ cursor: 'default' }}
      >
        <rect
          x={node.x} y={node.y} width={node.w} height={28}
          fill={isControlPlane ? 'rgba(124,58,237,0.15)' : 'rgba(15,23,42,0.9)'}
          rx={6}
          style={{ borderRadius: '6px 6px 0 0' }}
        />
        {/* Role badge */}
        <rect
          x={node.x + 8} y={node.y + 6} width={24} height={16}
          fill={isControlPlane ? '#7c3aed' : '#0f766e'}
          rx={3}
        />
        <text
          x={node.x + 20} y={node.y + 17}
          textAnchor="middle"
          fill="#fff"
          fontSize={8}
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {isControlPlane ? 'CP' : 'W'}
        </text>

        {/* Node name */}
        <text
          x={node.x + 38} y={node.y + 17}
          fill={isBlackout ? '#ef4444' : '#e2e8f0'}
          fontSize={11}
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {node.name.length > 22 ? node.name.slice(0, 22) + '…' : node.name}
        </text>

        {/* NotReady label */}
        {isBlackout && (
          <text x={node.x + node.w - 70} y={node.y + 17}
            fill="#ef4444" fontSize={9} fontWeight="700" fontFamily="monospace">
            ⚡ BLACKOUT
          </text>
        )}

        {/* Pressure bar */}
        {!isBlackout && (
          <>
            <rect x={node.x + node.w - 42} y={node.y + 10} width={34} height={6}
              fill="#1f2937" rx={3} />
            <rect x={node.x + node.w - 42} y={node.y + 10}
              width={34 * Math.min(pressure, 1)} height={6}
              fill={borderColor} rx={3} opacity={0.9} />
          </>
        )}
      </g>

      {/* Namespaces (neighborhoods) */}
      {!isBlackout && (node.namespaces || []).map(ns => (
        <Neighborhood key={ns.name} ns={ns} onPodClick={onPodClick} />
      ))}

      {/* Blackout overlay */}
      {isBlackout && (
        <>
          <rect x={node.x + 1} y={node.y + 28} width={node.w - 2} height={node.h - 29}
            fill="rgba(2,6,23,0.85)" rx={4} />
          <text
            x={node.x + node.w / 2} y={node.y + node.h / 2}
            textAnchor="middle"
            fill="#ef4444"
            fontSize={14}
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
            opacity={0.8}
          >
            NODE NOT READY
          </text>
          <text
            x={node.x + node.w / 2} y={node.y + node.h / 2 + 18}
            textAnchor="middle"
            fill="#6b7280"
            fontSize={10}
            fontFamily="monospace"
          >
            Waiting for reconnect…
          </text>
        </>
      )}

      {/* Tooltip */}
      {tooltip && (
        <foreignObject x={0} y={0} width={1} height={1} overflow="visible">
          <NodeTooltip node={node} x={tooltip.x} y={tooltip.y} />
        </foreignObject>
      )}
    </g>
  )
}

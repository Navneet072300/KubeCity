import React from 'react'
import Building from './Building.jsx'
import { nsColor } from '../utils/heatmap.js'

const POD_W = 36
const POD_GAP = 10

export default function Neighborhood({ ns, onPodClick }) {
  const clr = nsColor(ns.name)
  const pods = ns.pods || []

  const PODS_PER_ROW = Math.max(2, Math.floor((ns.w - 24) / (POD_W + POD_GAP)))

  return (
    <g>
      {/* Neighborhood zone background */}
      <rect
        x={ns.x} y={ns.y} width={ns.w} height={ns.h}
        fill={clr.bg}
        stroke={clr.border}
        strokeWidth={1}
        strokeDasharray="6,3"
        rx={4}
        opacity={0.9}
      />

      {/* Neighborhood label */}
      <text
        x={ns.x + 8}
        y={ns.y + 16}
        fill={clr.label}
        fontSize={10}
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
      >
        {ns.name}
      </text>

      {/* Service/road lines between pods (decorative) */}
      {pods.length > 1 && pods.slice(0, -1).map((pod, i) => {
        const nextPod = pods[i + 1]
        const fromX = ns.x + pod.x + POD_W / 2
        const fromY = ns.y + pod.y
        const toX = ns.x + nextPod.x + POD_W / 2
        const toY = ns.y + nextPod.y
        return (
          <line key={i}
            x1={fromX} y1={fromY}
            x2={toX} y2={toY}
            stroke={clr.border}
            strokeWidth={0.5}
            opacity={0.3}
            strokeDasharray="3,3"
          />
        )
      })}

      {/* Buildings (pods) */}
      {pods.map((pod) => (
        <Building
          key={pod.name}
          pod={pod}
          x={ns.x + pod.x}
          y={ns.y + pod.y}
          namespace={ns.name}
          onClick={onPodClick}
        />
      ))}

      {/* Utility infrastructure icons (ConfigMaps / Secrets) */}
      {(ns.config_maps?.length > 0 || ns.secrets?.length > 0) && (
        <g transform={`translate(${ns.x + ns.w - 22}, ${ns.y + 8})`}>
          {/* Power/utility tower icon */}
          <line x1="4" y1="0" x2="4" y2="10" stroke={clr.border} strokeWidth="1" opacity="0.6" />
          <line x1="0" y1="3" x2="8" y2="3" stroke={clr.border} strokeWidth="1" opacity="0.6" />
          <line x1="1" y1="7" x2="7" y2="7" stroke={clr.border} strokeWidth="1" opacity="0.6" />
          <title>{`ConfigMaps: ${ns.config_maps?.length || 0}\nSecrets: ${ns.secrets?.length || 0}`}</title>
        </g>
      )}
    </g>
  )
}

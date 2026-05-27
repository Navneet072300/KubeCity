import React, { useRef, useState, useEffect, useCallback } from 'react'
import * as d3 from 'd3'
import District from './District.jsx'
import { computeLayout } from '../utils/layout.js'

const MIN_SCALE = 0.25
const MAX_SCALE = 2.5
const INITIAL_SCALE = 0.85

export default function CityCanvas({ clusterState, onPodClick }) {
  const containerRef = useRef(null)
  const [transform, setTransform] = useState({ x: 40, y: 40, k: INITIAL_SCALE })
  const [dims, setDims] = useState({ w: 1200, h: 800 })
  const isPanning = useRef(false)
  const panStart = useRef({ x: 0, y: 0, tx: 0, ty: 0 })

  // Track canvas size
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDims({ w: entry.contentRect.width, h: entry.contentRect.height })
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Wheel zoom
  const onWheel = useCallback((e) => {
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 0.9
    setTransform(t => ({
      ...t,
      k: Math.min(MAX_SCALE, Math.max(MIN_SCALE, t.k * factor)),
    }))
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [onWheel])

  // Pan (mouse drag)
  const onMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    isPanning.current = true
    panStart.current = { x: e.clientX, y: e.clientY, tx: transform.x, ty: transform.y }
  }, [transform])

  const onMouseMove = useCallback((e) => {
    if (!isPanning.current) return
    const dx = e.clientX - panStart.current.x
    const dy = e.clientY - panStart.current.y
    setTransform(t => ({ ...t, x: panStart.current.tx + dx, y: panStart.current.ty + dy }))
  }, [])

  const onMouseUp = useCallback(() => {
    isPanning.current = false
  }, [])

  // Compute layout from cluster state
  const layout = computeLayout(clusterState, dims.w, dims.h)

  // City boundary dimensions
  const cityW = layout.totalW || dims.w
  const cityH = layout.totalH || dims.h

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        background: '#0a0e1a',
        overflow: 'hidden',
        position: 'relative',
        cursor: isPanning.current ? 'grabbing' : 'grab',
      }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <svg
        width={dims.w}
        height={dims.h}
        style={{ display: 'block', userSelect: 'none' }}
      >
        <defs>
          {/* City ambient gradient */}
          <radialGradient id="cityGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1e293b" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0a0e1a" stopOpacity="0" />
          </radialGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background ambient glow */}
        <ellipse
          cx={dims.w / 2} cy={dims.h / 2}
          rx={dims.w * 0.7} ry={dims.h * 0.6}
          fill="url(#cityGlow)"
        />

        {/* Panning / zooming group */}
        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>

          {/* City boundary */}
          <rect
            x={-16} y={-16}
            width={cityW + 32} height={cityH + 32}
            fill="none"
            stroke="#22d3ee"
            strokeWidth={1.5 / transform.k}
            strokeDasharray={`${8 / transform.k},${4 / transform.k}`}
            rx={12}
            opacity={0.4}
          />

          {/* City nameplate */}
          <g filter="url(#glow)">
            <rect
              x={cityW / 2 - 80} y={-46}
              width={160} height={28}
              fill="#0f172a"
              stroke="#22d3ee"
              strokeWidth={1}
              rx={4}
              opacity={0.9}
            />
            <text
              x={cityW / 2} y={-27}
              textAnchor="middle"
              fill="#22d3ee"
              fontSize={12}
              fontWeight={700}
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.12em"
            >
              {(clusterState?.cluster_name || 'KUBECITY').toUpperCase()}
            </text>
          </g>

          {/* Stars in the background */}
          {cityStars(cityW, cityH)}

          {/* Ground grid */}
          <g opacity={0.05}>
            {Array.from({ length: Math.ceil(cityW / 40) + 1 }).map((_, i) => (
              <line key={`gv${i}`}
                x1={i * 40} y1={0}
                x2={i * 40} y2={cityH}
                stroke="#94a3b8" strokeWidth={0.5} />
            ))}
            {Array.from({ length: Math.ceil(cityH / 40) + 1 }).map((_, i) => (
              <line key={`gh${i}`}
                x1={0} y1={i * 40}
                x2={cityW} y2={i * 40}
                stroke="#94a3b8" strokeWidth={0.5} />
            ))}
          </g>

          {/* Districts (nodes) */}
          {(layout.nodes || []).map(node => (
            <District key={node.name} node={node} onPodClick={onPodClick} />
          ))}
        </g>
      </svg>

      {/* Zoom controls */}
      <div style={{
        position: 'absolute',
        bottom: 16,
        right: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}>
        {[
          { label: '+', fn: () => setTransform(t => ({ ...t, k: Math.min(MAX_SCALE, t.k * 1.2) })) },
          { label: '⊙', fn: () => setTransform({ x: 40, y: 40, k: INITIAL_SCALE }) },
          { label: '−', fn: () => setTransform(t => ({ ...t, k: Math.max(MIN_SCALE, t.k * 0.8) })) },
        ].map(btn => (
          <button key={btn.label} onClick={btn.fn} style={{
            width: 32, height: 32,
            background: '#111827',
            border: '1px solid #374151',
            borderRadius: 4,
            color: '#94a3b8',
            cursor: 'pointer',
            fontSize: 16,
            fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {btn.label}
          </button>
        ))}
      </div>

      {/* Loading state */}
      {!clusterState && (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(10,14,26,0.8)',
        }}>
          <div style={{ textAlign: 'center', color: '#22d3ee' }}>
            <div style={{ fontSize: 24, marginBottom: 12 }}>🏙️</div>
            <div style={{ fontFamily: 'monospace', fontSize: 14 }}>
              Building your city…
            </div>
            <div style={{ color: '#4b5563', fontSize: 11, marginTop: 6 }}>
              Connecting to cluster
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Pre-compute star positions for a nice background
function cityStars(w, h) {
  const stars = []
  const rng = mulberry32(42)
  for (let i = 0; i < 80; i++) {
    const x = rng() * w
    const y = rng() * h
    const r = rng() * 1.2 + 0.3
    stars.push(
      <circle key={i} cx={x} cy={y} r={r}
        fill="#ffffff" opacity={rng() * 0.3 + 0.05} />
    )
  }
  return stars
}

function mulberry32(seed) {
  let s = seed
  return function() {
    s |= 0; s = s + 0x6D2B79F5 | 0
    let t = Math.imul(s ^ s >>> 15, 1 | s)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}

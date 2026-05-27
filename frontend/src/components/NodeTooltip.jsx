import React from 'react'
import { formatBytes, formatCPU, pressureLabel, pressureTextColor } from '../utils/heatmap.js'

export default function NodeTooltip({ node, x, y }) {
  if (!node) return null

  const cpuUsedPct = Math.round(node.cpu_pressure * 100)
  const memUsedPct = Math.round(node.memory_pressure * 100)

  return (
    <div
      className="node-tooltip"
      style={{
        left: x + 12,
        top: y - 10,
        maxWidth: 260,
      }}
    >
      <div style={{ borderBottom: '1px solid #374151', paddingBottom: 8, marginBottom: 8 }}>
        <div style={{ color: '#f1f5f9', fontWeight: 600, fontSize: 13 }}>{node.name}</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          <span style={{
            background: node.role === 'control-plane' ? '#7c3aed' : '#0f766e',
            color: '#fff', padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 700,
          }}>
            {node.role === 'control-plane' ? 'CP' : 'W'}
          </span>
          <span style={{
            background: node.status === 'Ready' ? '#166534' : '#7f1d1d',
            color: '#fff', padding: '1px 6px', borderRadius: 3, fontSize: 10, fontWeight: 700,
          }}>
            {node.status}
          </span>
          {node.cordoned && (
            <span style={{ background: '#78350f', color: '#fef3c7', padding: '1px 6px', borderRadius: 3, fontSize: 10 }}>
              CORDONED
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 11 }}>
        <div>
          <div style={{ color: '#6b7280' }}>CPU Capacity</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{formatCPU(node.capacity_cpu_millicores)}</div>
        </div>
        <div>
          <div style={{ color: '#6b7280' }}>Mem Capacity</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{formatBytes(node.capacity_memory_bytes)}</div>
        </div>
        <div>
          <div style={{ color: '#6b7280' }}>CPU Used</div>
          <div style={{ color: pressureTextColor(node.cpu_pressure), fontFamily: 'monospace', fontWeight: 600 }}>
            {cpuUsedPct}% — {pressureLabel(node.cpu_pressure)}
          </div>
        </div>
        <div>
          <div style={{ color: '#6b7280' }}>Mem Used</div>
          <div style={{ color: pressureTextColor(node.memory_pressure), fontFamily: 'monospace', fontWeight: 600 }}>
            {memUsedPct}% — {pressureLabel(node.memory_pressure)}
          </div>
        </div>
        <div>
          <div style={{ color: '#6b7280' }}>Pods</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{node.pod_count} / {node.max_pods}</div>
        </div>
        <div>
          <div style={{ color: '#6b7280' }}>Internal IP</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{node.internal_ip}</div>
        </div>
      </div>

      <div style={{ borderTop: '1px solid #374151', marginTop: 8, paddingTop: 8, fontSize: 10, color: '#6b7280' }}>
        <div>Kernel: {node.kernel_version}</div>
        <div>Kubelet: {node.kubelet_version}</div>
      </div>
    </div>
  )
}

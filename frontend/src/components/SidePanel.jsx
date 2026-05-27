import React, { useState } from 'react'
import EventFeed from './EventFeed.jsx'
import DisasterButton from './DisasterButton.jsx'
import { formatBytes, formatCPU, pressureTextColor } from '../utils/heatmap.js'
import { nsColor } from '../utils/heatmap.js'

function StatBadge({ label, value, color }) {
  return (
    <div style={{
      background: '#111827',
      border: '1px solid #1f2937',
      borderRadius: 6,
      padding: '8px 10px',
      textAlign: 'center',
    }}>
      <div style={{ color, fontSize: 20, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace' }}>
        {value}
      </div>
      <div style={{ color: '#6b7280', fontSize: 10, marginTop: 2 }}>{label}</div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{
        color: '#4b5563',
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '0.1em',
        textTransform: 'uppercase',
        marginBottom: 8,
        paddingBottom: 4,
        borderBottom: '1px solid #1f2937',
      }}>
        {title}
      </div>
      {children}
    </div>
  )
}

export default function SidePanel({
  clusterState,
  hiddenNodes, toggleNode,
  hiddenNamespaces, toggleNamespace,
  searchQuery, setSearchQuery,
  selectedPod, onClosePod,
  onDisaster,
  connected,
}) {
  const [tab, setTab] = useState('overview') // 'overview' | 'pod'

  const nodes = clusterState?.nodes || []
  const allNamespaces = [...new Set(nodes.flatMap(n => n.namespaces?.map(ns => ns.name) || []))]

  return (
    <div style={{
      width: 300,
      height: '100vh',
      background: '#0d1117',
      borderLeft: '1px solid #1f2937',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 16px 12px',
        borderBottom: '1px solid #1f2937',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 8, height: 8, borderRadius: '50%',
            background: connected ? '#22c55e' : '#ef4444',
            boxShadow: connected ? '0 0 6px #22c55e' : '0 0 6px #ef4444',
          }} />
          <span style={{ color: '#e2e8f0', fontWeight: 700, fontSize: 14 }}>
            {clusterState?.cluster_name || 'KubeCity'}
          </span>
          {clusterState?.mock_mode && (
            <span style={{
              background: '#78350f',
              color: '#fde68a',
              fontSize: 9,
              fontWeight: 700,
              padding: '1px 5px',
              borderRadius: 3,
              letterSpacing: '0.05em',
              marginLeft: 'auto',
            }}>
              MOCK
            </span>
          )}
        </div>
        {/* Search */}
        <input
          type="text"
          placeholder="Search pods or nodes…"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={{
            marginTop: 10,
            width: '100%',
            background: '#111827',
            border: '1px solid #1f2937',
            borderRadius: 5,
            padding: '6px 10px',
            color: '#e2e8f0',
            fontSize: 12,
            fontFamily: 'JetBrains Mono, monospace',
            outline: 'none',
          }}
        />
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>

        {/* Cluster Health Summary */}
        <Section title="Cluster Health">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
            <StatBadge label="Nodes Ready" value={`${clusterState?.ready_nodes || 0}/${clusterState?.total_nodes || 0}`} color="#22d3ee" />
            <StatBadge label="Pods Total" value={clusterState?.total_pods || 0} color="#e2e8f0" />
            <StatBadge label="Running" value={clusterState?.running_pods || 0} color="#22c55e" />
            <StatBadge label="Crashed" value={clusterState?.crashed_pods || 0} color="#ef4444" />
          </div>
          {(clusterState?.pending_pods > 0) && (
            <div style={{ background: '#1c1400', border: '1px solid #92400e', borderRadius: 4, padding: '6px 8px', fontSize: 11, color: '#fbbf24' }}>
              ⏳ {clusterState.pending_pods} pod(s) pending
            </div>
          )}
        </Section>

        {/* Node Filters */}
        <Section title="Districts (Nodes)">
          {nodes.map(node => {
            const isHidden = hiddenNodes.has(node.name)
            const pressure = Math.max(node.cpu_pressure || 0, node.memory_pressure || 0)
            return (
              <div key={node.name}
                onClick={() => toggleNode(node.name)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '5px 6px', borderRadius: 4, cursor: 'pointer',
                  background: isHidden ? 'transparent' : 'rgba(255,255,255,0.02)',
                  opacity: isHidden ? 0.4 : 1,
                  marginBottom: 2,
                }}
              >
                <div style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: node.status === 'Ready' ? '#22c55e' : '#ef4444',
                  flexShrink: 0,
                }} />
                <span style={{ flex: 1, fontSize: 11, fontFamily: 'monospace', color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {node.name}
                </span>
                <span style={{
                  fontSize: 9, fontWeight: 700,
                  color: node.role === 'control-plane' ? '#a78bfa' : '#6b7280',
                }}>
                  {node.role === 'control-plane' ? 'CP' : 'W'}
                </span>
                <div style={{ width: 28, height: 4, background: '#1f2937', borderRadius: 2 }}>
                  <div style={{
                    width: `${Math.round(pressure * 100)}%`, height: '100%',
                    background: pressureTextColor(pressure),
                    borderRadius: 2,
                  }} />
                </div>
              </div>
            )
          })}
        </Section>

        {/* Namespace Filters */}
        <Section title="Neighborhoods (Namespaces)">
          {allNamespaces.map(ns => {
            const isHidden = hiddenNamespaces.has(ns)
            const clr = nsColor(ns)
            return (
              <div key={ns}
                onClick={() => toggleNamespace(ns)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '5px 6px', borderRadius: 4, cursor: 'pointer',
                  opacity: isHidden ? 0.35 : 1,
                  marginBottom: 2,
                }}
              >
                <div style={{
                  width: 10, height: 10, borderRadius: 2,
                  background: clr.bg, border: `1px solid ${clr.border}`,
                  flexShrink: 0,
                }} />
                <span style={{ fontSize: 11, fontFamily: 'monospace', color: clr.label }}>
                  {ns}
                </span>
              </div>
            )
          })}
        </Section>

        {/* Disaster simulation */}
        <Section title="Simulation">
          <DisasterButton onTrigger={onDisaster} />
          <div style={{ marginTop: 6, color: '#4b5563', fontSize: 10, lineHeight: 1.4 }}>
            Crashes 3 pods + pushes 1 node to extreme pressure. Auto-recovers in 20s.
          </div>
        </Section>

        {/* Selected pod details */}
        {selectedPod && (
          <Section title="Pod Details">
            <div style={{ position: 'relative' }}>
              <button
                onClick={onClosePod}
                style={{ position: 'absolute', top: 0, right: 0, background: 'none', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: 14 }}
              >×</button>
              <PodDetails pod={selectedPod} />
            </div>
          </Section>
        )}

        {/* Event Feed */}
        <Section title={`Live Events (${(clusterState?.events || []).length})`}>
          <EventFeed events={clusterState?.events} />
        </Section>
      </div>
    </div>
  )
}

function PodDetails({ pod }) {
  const statusColors = {
    Running: '#22c55e',
    Pending: '#fbbf24',
    CrashLoopBackOff: '#ef4444',
    Failed: '#f87171',
    Terminated: '#6b7280',
    Succeeded: '#94a3b8',
    Unknown: '#6b7280',
  }
  const color = statusColors[pod.status] || '#6b7280'

  return (
    <div style={{ fontSize: 11 }}>
      <div style={{ marginBottom: 8 }}>
        <div style={{ color: '#9ca3af' }}>Name</div>
        <div style={{ color: '#e2e8f0', fontFamily: 'monospace', wordBreak: 'break-all' }}>{pod.name}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 8px' }}>
        <div>
          <div style={{ color: '#9ca3af' }}>Status</div>
          <div style={{ color, fontWeight: 700 }}>{pod.status}</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af' }}>Restarts</div>
          <div style={{ color: pod.restart_count > 5 ? '#f87171' : '#e2e8f0', fontFamily: 'monospace' }}>{pod.restart_count}</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af' }}>CPU Req</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{pod.cpu_request_millicores}m</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af' }}>Memory Req</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{formatBytes(pod.memory_request_bytes)}</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af' }}>Namespace</div>
          <div style={{ color: nsColor(pod.namespace).label, fontFamily: 'monospace' }}>{pod.namespace}</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af' }}>Node</div>
          <div style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: 10 }}>{pod.node_name}</div>
        </div>
        {pod.pod_ip && (
          <div style={{ gridColumn: '1 / -1' }}>
            <div style={{ color: '#9ca3af' }}>Pod IP</div>
            <div style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{pod.pod_ip}</div>
          </div>
        )}
      </div>
      {pod.containers?.length > 0 && (
        <div style={{ marginTop: 8, borderTop: '1px solid #1f2937', paddingTop: 8 }}>
          <div style={{ color: '#9ca3af', marginBottom: 4 }}>Containers</div>
          {pod.containers.map((c, i) => (
            <div key={i} style={{
              background: '#111827', borderRadius: 4, padding: '4px 6px', marginBottom: 4,
              border: '1px solid #1f2937',
            }}>
              <div style={{ color: '#22d3ee', fontFamily: 'monospace' }}>{c.name}</div>
              <div style={{ color: '#6b7280', fontSize: 10 }}>
                {c.state} · restarts: {c.restart_count}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


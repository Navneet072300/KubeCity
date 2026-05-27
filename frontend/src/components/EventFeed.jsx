import React, { useEffect, useRef } from 'react'

const REASON_ICONS = {
  BackOff: '🔥',
  NodeNotReady: '⚡',
  NodeReady: '✅',
  Scheduled: '📦',
  Pulling: '⬇️',
  Started: '🟢',
  MemoryPressure: '🌡️',
  Disaster: '💥',
  Recovery: '🔄',
  NodeUnderPressure: '⚠️',
  default: '📋',
}

function reasonIcon(reason) {
  return REASON_ICONS[reason] || REASON_ICONS.default
}

function timeAgo(timestamp) {
  try {
    const diff = (Date.now() - new Date(timestamp).getTime()) / 1000
    if (diff < 5) return 'just now'
    if (diff < 60) return `${Math.floor(diff)}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    return `${Math.floor(diff / 3600)}h ago`
  } catch {
    return ''
  }
}

export default function EventFeed({ events }) {
  const feedRef = useRef(null)

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = 0
    }
  }, [events?.length])

  const sorted = [...(events || [])].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
  ).slice(0, 50)

  return (
    <div ref={feedRef} style={{ overflowY: 'auto', maxHeight: 220 }}>
      {sorted.length === 0 && (
        <div style={{ color: '#6b7280', fontSize: 11, padding: '8px 0', textAlign: 'center' }}>
          No events yet…
        </div>
      )}
      {sorted.map((ev) => (
        <div
          key={ev.id}
          style={{
            display: 'flex',
            gap: 8,
            padding: '6px 0',
            borderBottom: '1px solid #1f2937',
            fontSize: 11,
          }}
        >
          <span style={{ fontSize: 13, flexShrink: 0 }}>{reasonIcon(ev.reason)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              color: ev.event_type === 'Warning' ? '#f97316' : '#22d3ee',
              fontWeight: 600,
              fontFamily: 'monospace',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {ev.object_name}
            </div>
            <div style={{ color: '#9ca3af', marginTop: 1, lineHeight: 1.3 }}>
              {ev.message.slice(0, 80)}{ev.message.length > 80 ? '…' : ''}
            </div>
          </div>
          <div style={{ color: '#4b5563', fontFamily: 'monospace', flexShrink: 0, fontSize: 10 }}>
            {timeAgo(ev.timestamp)}
          </div>
        </div>
      ))}
    </div>
  )
}

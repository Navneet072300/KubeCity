import React, { useState } from 'react'

export default function DisasterButton({ onTrigger }) {
  const [state, setState] = useState('idle') // idle | triggered | recovering

  async function handleClick() {
    if (state !== 'idle') return
    setState('triggered')
    await onTrigger()
    setTimeout(() => setState('recovering'), 5000)
    setTimeout(() => setState('idle'), 25000)
  }

  const labels = {
    idle: '💥 Trigger Disaster',
    triggered: '🔥 City in Crisis…',
    recovering: '🔄 Auto-recovering…',
  }

  const colors = {
    idle: { bg: '#7f1d1d', border: '#ef4444', text: '#fca5a5', hover: '#991b1b' },
    triggered: { bg: '#450a0a', border: '#ef4444', text: '#f87171', hover: '#450a0a' },
    recovering: { bg: '#14532d', border: '#22c55e', text: '#86efac', hover: '#166534' },
  }

  const c = colors[state]

  return (
    <button
      onClick={handleClick}
      disabled={state !== 'idle'}
      style={{
        width: '100%',
        padding: '10px 16px',
        background: c.bg,
        border: `1px solid ${c.border}`,
        borderRadius: 6,
        color: c.text,
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 700,
        fontSize: 12,
        cursor: state === 'idle' ? 'pointer' : 'not-allowed',
        transition: 'all 0.2s',
        letterSpacing: '0.05em',
      }}
      onMouseEnter={e => { if (state === 'idle') e.target.style.background = c.hover }}
      onMouseLeave={e => { e.target.style.background = c.bg }}
    >
      {labels[state]}
    </button>
  )
}

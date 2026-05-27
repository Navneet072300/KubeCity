import * as d3 from 'd3'

// pressure: 0.0 - 1.0
// Returns an rgba color string for the heatmap overlay
export function pressureToColor(pressure) {
  const scale = d3.scaleLinear()
    .domain([0, 0.4, 0.7, 1.0])
    .range(['rgba(34,211,238,0.0)', 'rgba(34,211,238,0.08)', 'rgba(251,146,60,0.25)', 'rgba(239,68,68,0.4)'])
    .clamp(true)
  return scale(pressure)
}

// Returns a CSS border color string
export function pressureToBorderColor(pressure) {
  if (pressure >= 0.85) return '#ef4444'
  if (pressure >= 0.65) return '#f97316'
  if (pressure >= 0.4)  return '#eab308'
  return '#374151'
}

// Returns a text label
export function pressureLabel(pressure) {
  if (pressure >= 0.85) return 'CRITICAL'
  if (pressure >= 0.65) return 'HIGH'
  if (pressure >= 0.4)  return 'MEDIUM'
  return 'LOW'
}

export function pressureTextColor(pressure) {
  if (pressure >= 0.85) return '#ef4444'
  if (pressure >= 0.65) return '#f97316'
  if (pressure >= 0.4)  return '#eab308'
  return '#6b7280'
}

// Building height based on CPU request (in millicores)
export function cpuToHeight(cpuMillicores, minH = 20, maxH = 80) {
  const normalized = Math.min(cpuMillicores / 1000, 1)
  return minH + normalized * (maxH - minH)
}

// Building width based on replica count
export function replicasToWidth(replicas, minW = 18, maxW = 48) {
  return minW + Math.min(replicas, 5) * ((maxW - minW) / 5)
}

export const NS_COLORS = {
  production:  { bg: 'rgba(34,211,238,0.08)',  border: '#22d3ee', glow: '#22d3ee', label: '#22d3ee' },
  staging:     { bg: 'rgba(168,85,247,0.08)',  border: '#a855f7', glow: '#a855f7', label: '#a855f7' },
  monitoring:  { bg: 'rgba(251,146,60,0.08)',  border: '#fb923c', glow: '#fb923c', label: '#fb923c' },
  dev:         { bg: 'rgba(74,222,128,0.08)',  border: '#4ade80', glow: '#4ade80', label: '#4ade80' },
  'kube-system': { bg: 'rgba(244,114,182,0.08)', border: '#f472b6', glow: '#f472b6', label: '#f472b6' },
  default:     { bg: 'rgba(148,163,184,0.08)', border: '#94a3b8', glow: '#94a3b8', label: '#94a3b8' },
}

export function nsColor(namespaceName) {
  return NS_COLORS[namespaceName] || NS_COLORS.default
}

export function formatBytes(bytes) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)}Gi`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)}Mi`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)}Ki`
  return `${bytes}B`
}

export function formatCPU(millicores) {
  if (millicores >= 1000) return `${(millicores / 1000).toFixed(1)}`
  return `${millicores}m`
}

import React, { useState } from 'react'
import CityCanvas from './components/CityCanvas.jsx'
import SidePanel from './components/SidePanel.jsx'
import { useClusterData } from './hooks/useClusterData.js'
import { useFilters } from './hooks/useFilters.js'

export default function App() {
  const { clusterState, connected, error, triggerDisaster } = useClusterData()
  const {
    hiddenNodes, hiddenNamespaces, searchQuery,
    toggleNode, toggleNamespace, setSearchQuery,
    filteredState,
  } = useFilters(clusterState)

  const [selectedPod, setSelectedPod] = useState(null)

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: '#0a0e1a' }}>
      {/* Main city canvas */}
      <CityCanvas
        clusterState={filteredState}
        onPodClick={setSelectedPod}
      />

      {/* Side panel */}
      <SidePanel
        clusterState={clusterState}
        hiddenNodes={hiddenNodes}
        toggleNode={toggleNode}
        hiddenNamespaces={hiddenNamespaces}
        toggleNamespace={toggleNamespace}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedPod={selectedPod}
        onClosePod={() => setSelectedPod(null)}
        onDisaster={triggerDisaster}
        connected={connected}
      />

      {/* Top bar */}
      <div style={{
        position: 'fixed',
        top: 0, left: 0, right: 300,
        height: 40,
        background: 'rgba(10,14,26,0.9)',
        borderBottom: '1px solid #1f2937',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        gap: 12,
        zIndex: 50,
        backdropFilter: 'blur(8px)',
      }}>
        <span style={{
          fontSize: 16, fontWeight: 800,
          fontFamily: 'JetBrains Mono, monospace',
          background: 'linear-gradient(90deg, #22d3ee, #a855f7)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          letterSpacing: '0.08em',
        }}>
          KUBECITY
        </span>
        <span style={{ color: '#374151', fontSize: 10 }}>|</span>
        <span style={{ color: '#4b5563', fontSize: 11 }}>Kubernetes Cluster Visualizer</span>

        {clusterState?.mock_mode && (
          <div style={{
            marginLeft: 'auto',
            background: '#78350f',
            border: '1px solid #92400e',
            color: '#fde68a',
            fontSize: 10,
            fontWeight: 700,
            padding: '2px 8px',
            borderRadius: 4,
            fontFamily: 'JetBrains Mono, monospace',
            letterSpacing: '0.1em',
          }}>
            ⚡ MOCK MODE
          </div>
        )}

        {error && (
          <div style={{
            marginLeft: 'auto',
            background: '#450a0a',
            color: '#fca5a5',
            fontSize: 10,
            padding: '2px 8px',
            borderRadius: 4,
          }}>
            {error}
          </div>
        )}

        <div style={{
          marginLeft: clusterState?.mock_mode ? 8 : 'auto',
          fontSize: 10,
          color: '#4b5563',
          fontFamily: 'monospace',
        }}>
          {clusterState ? `Updated ${new Date(clusterState.timestamp).toLocaleTimeString()}` : 'Connecting…'}
        </div>
      </div>
    </div>
  )
}

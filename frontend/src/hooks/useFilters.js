import { useState, useCallback, useMemo } from 'react'

export function useFilters(clusterState) {
  const [hiddenNodes, setHiddenNodes] = useState(new Set())
  const [hiddenNamespaces, setHiddenNamespaces] = useState(new Set())
  const [searchQuery, setSearchQuery] = useState('')

  const toggleNode = useCallback((nodeName) => {
    setHiddenNodes(prev => {
      const next = new Set(prev)
      if (next.has(nodeName)) next.delete(nodeName)
      else next.add(nodeName)
      return next
    })
  }, [])

  const toggleNamespace = useCallback((nsName) => {
    setHiddenNamespaces(prev => {
      const next = new Set(prev)
      if (next.has(nsName)) next.delete(nsName)
      else next.add(nsName)
      return next
    })
  }, [])

  const filteredState = useMemo(() => {
    if (!clusterState) return null
    const q = searchQuery.toLowerCase()

    const nodes = clusterState.nodes
      .filter(n => !hiddenNodes.has(n.name))
      .map(n => ({
        ...n,
        namespaces: n.namespaces
          .filter(ns => !hiddenNamespaces.has(ns.name))
          .map(ns => ({
            ...ns,
            pods: ns.pods.filter(p =>
              !q || p.name.toLowerCase().includes(q) || p.deployment?.toLowerCase().includes(q)
            ),
          })),
      }))

    return { ...clusterState, nodes }
  }, [clusterState, hiddenNodes, hiddenNamespaces, searchQuery])

  return {
    hiddenNodes, hiddenNamespaces, searchQuery,
    toggleNode, toggleNamespace, setSearchQuery,
    filteredState,
  }
}

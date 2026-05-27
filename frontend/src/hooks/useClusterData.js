import { useState, useEffect, useRef, useCallback } from 'react'

const WS_URL = (() => {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const host = window.location.host
  return `${proto}//${host}/ws/cluster`
})()

export function useClusterData() {
  const [clusterState, setClusterState] = useState(null)
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState(null)
  const wsRef = useRef(null)
  const reconnectTimer = useRef(null)
  const mountedRef = useRef(true)

  const connect = useCallback(() => {
    if (!mountedRef.current) return

    try {
      const ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => {
        if (!mountedRef.current) return
        setConnected(true)
        setError(null)
        // Keepalive ping
        const ping = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping')
        }, 30000)
        ws._pingInterval = ping
      }

      ws.onmessage = (evt) => {
        if (!mountedRef.current) return
        try {
          const data = JSON.parse(evt.data)
          if (data !== 'pong') setClusterState(data)
        } catch (e) {
          console.warn('Failed to parse cluster state:', e)
        }
      }

      ws.onerror = (e) => {
        if (!mountedRef.current) return
        setError('WebSocket connection error')
        setConnected(false)
      }

      ws.onclose = () => {
        if (!mountedRef.current) return
        setConnected(false)
        if (ws._pingInterval) clearInterval(ws._pingInterval)
        // Reconnect after 3s
        reconnectTimer.current = setTimeout(connect, 3000)
      }
    } catch (e) {
      setError(String(e))
      reconnectTimer.current = setTimeout(connect, 5000)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    connect()
    return () => {
      mountedRef.current = false
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      if (wsRef.current) {
        if (wsRef.current._pingInterval) clearInterval(wsRef.current._pingInterval)
        wsRef.current.close()
      }
    }
  }, [connect])

  const triggerDisaster = useCallback(async () => {
    try {
      const res = await fetch('/api/disaster', { method: 'POST' })
      return await res.json()
    } catch (e) {
      return { error: String(e) }
    }
  }, [])

  return { clusterState, connected, error, triggerDisaster }
}

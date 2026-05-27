// Isometric layout calculator for KubeCity

export const ISO = {
  TILE_W: 64,
  TILE_H: 32,
  DISTRICT_PAD: 24,
  NS_PAD: 16,
  BUILDING_GAP: 12,
}

// Convert grid (col, row) to isometric screen (x, y)
export function toIso(col, row, tileW = ISO.TILE_W, tileH = ISO.TILE_H) {
  return {
    x: (col - row) * (tileW / 2),
    y: (col + row) * (tileH / 2),
  }
}

// Layout all nodes/namespaces/pods into positioned rectangles
// Returns { nodes: [{...node, x, y, w, h, namespaces: [...]}] }
export function computeLayout(clusterState, canvasW, canvasH) {
  if (!clusterState?.nodes?.length) return { nodes: [], totalW: 0, totalH: 0 }

  const nodes = clusterState.nodes
  const DISTRICT_MIN_W = 260
  const DISTRICT_MIN_H = 200
  const NS_MIN_W = 120
  const NS_MIN_H = 90
  const BUILDING_W = 36
  const BUILDING_GAP = 10
  const COLS_PER_ROW = Math.ceil(Math.sqrt(nodes.length))

  let layoutNodes = []
  let gridCol = 0
  let gridRow = 0
  let rowMaxH = 0
  let curX = ISO.DISTRICT_PAD
  let curY = ISO.DISTRICT_PAD

  for (const node of nodes) {
    // Lay out namespaces inside this node
    let nsX = ISO.NS_PAD
    let nsY = 36 + ISO.NS_PAD  // 36 for node header
    let rowH = 0
    let maxNsW = 0
    let totalNsH = 36 + ISO.NS_PAD

    let layoutNs = []
    let nsRow = 0
    let nsCol = 0
    const NS_COLS = 2

    for (const ns of (node.namespaces || [])) {
      const pods = ns.pods || []
      const podCount = pods.length
      const nsW = Math.max(NS_MIN_W, ISO.NS_PAD * 2 + Math.ceil(Math.sqrt(podCount + 1)) * (BUILDING_W + BUILDING_GAP))
      const nsH = Math.max(NS_MIN_H, ISO.NS_PAD * 2 + 24 + Math.ceil(podCount / Math.max(1, Math.floor((nsW - NS_MIN_W) / (BUILDING_W + BUILDING_GAP) + 2))) * (BUILDING_W + BUILDING_GAP + 10))

      // Lay out pods inside this namespace
      const podsPerRow = Math.max(2, Math.floor((nsW - ISO.NS_PAD * 2) / (BUILDING_W + BUILDING_GAP)))
      let podLayout = []
      pods.forEach((pod, i) => {
        const pr = Math.floor(i / podsPerRow)
        const pc = i % podsPerRow
        podLayout.push({
          ...pod,
          x: ISO.NS_PAD + pc * (BUILDING_W + BUILDING_GAP),
          y: 28 + ISO.NS_PAD + pr * (BUILDING_W + BUILDING_GAP + 8),
        })
      })

      layoutNs.push({
        ...ns,
        x: nsX,
        y: nsY,
        w: nsW,
        h: nsH,
        pods: podLayout,
      })

      nsCol++
      if (nsCol >= NS_COLS) {
        nsX = ISO.NS_PAD
        nsY += nsH + ISO.NS_PAD
        nsCol = 0
        rowH = 0
      } else {
        nsX += nsW + ISO.NS_PAD
        rowH = Math.max(rowH, nsH)
        maxNsW = Math.max(maxNsW, nsX)
      }
    }

    // Compute district size based on namespace layout
    const distW = Math.max(DISTRICT_MIN_W, layoutNs.reduce((max, ns) => Math.max(max, ns.x + ns.w + ISO.NS_PAD), DISTRICT_MIN_W))
    const distH = Math.max(DISTRICT_MIN_H, layoutNs.reduce((max, ns) => Math.max(max, ns.y + ns.h + ISO.NS_PAD), DISTRICT_MIN_H))

    layoutNodes.push({
      ...node,
      x: curX,
      y: curY,
      w: distW,
      h: distH,
      namespaces: layoutNs,
    })

    gridCol++
    curX += distW + ISO.DISTRICT_PAD
    rowMaxH = Math.max(rowMaxH, distH)

    if (gridCol >= COLS_PER_ROW) {
      gridCol = 0
      curX = ISO.DISTRICT_PAD
      curY += rowMaxH + ISO.DISTRICT_PAD
      rowMaxH = 0
    }
  }

  const totalW = Math.max(...layoutNodes.map(n => n.x + n.w)) + ISO.DISTRICT_PAD
  const totalH = Math.max(...layoutNodes.map(n => n.y + n.h)) + ISO.DISTRICT_PAD

  return { nodes: layoutNodes, totalW, totalH }
}

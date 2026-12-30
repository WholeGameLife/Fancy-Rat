'use strict'

function createNavigation(baseType, pieceView) {
  // 与房间投影共用落脚点。横向和纵向都按 390 个地面单位计算距离。
  const size = 390
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
  const distance = (a, b) => Math.hypot(b.x - a.x, (b.depth - a.depth) * size)
  const raised = { sofa: 48, bed: 60, tea: 42, shellChair: 40 }
  const baseWidths = { tree: 0.39, plant: 0.49, flowers: 0.53, lamp: 0.62, basket: 0.78, apple: 0.78 }

  function clearance(id, pos) {
    const length = raised[baseType(id)]
    if (!length) return null
    const width = pieceView(id, pos.turn).width
    const span = pos.turn % 2 ? length + 12 : length
    return {
      half: width / 2, length: span, back: pos.depth - span / size,
      middle: Math.max(0, pos.depth - span / (2 * size)),
      entrance: Math.max(0, pos.depth - 3 / size)
    }
  }

  function obstacles(layout) {
    const boxes = []
    for (const [id, pos] of Object.entries(layout)) {
      const type = baseType(id)
      // 将鼠鼠身体半径计入碰撞边界，寻路时只需检查脚底中心。
      function add(x, half, back, front) {
        boxes.push({ id, left: x - half - 13, right: x + half + 13,
          back: pos.depth + (back - 7) / size, front: pos.depth + (front + 7) / size })
      }
      const gap = clearance(id, pos)
      if (gap) {
        // 四条腿之间可以前后钻入，也可以从侧面横穿。
        for (const side of [-1, 1]) {
          const x = pos.x + side * gap.half * 0.8
          add(x, 6, -9, 0)
          add(x, 6, -gap.length, 9 - gap.length)
        }
      } else {
        const span = pieceView(id, pos.turn).width * (baseWidths[type] || 0.91)
        const length = clamp(span * 0.42, 16, 44) + (pos.turn % 2 ? 6 : 0)
        add(pos.x, span / 2, -length, 0)
      }
    }
    return boxes
  }

  function inside(p, box) {
    return p.x > box.left && p.x < box.right && p.depth > box.back && p.depth < box.front
  }

  // 线段在两个轴上进入矩形的时间区间相交才会穿过实体。允许沿边走。
  function crosses(a, b, box) {
    if (Math.max(a.x, b.x) <= box.left || Math.min(a.x, b.x) >= box.right ||
        Math.max(a.depth, b.depth) <= box.back || Math.min(a.depth, b.depth) >= box.front) return false
    const dx = b.x - a.x
    const dz = b.depth - a.depth
    if (!dx || !dz) return true
    const x1 = (box.left - a.x) / dx
    const x2 = (box.right - a.x) / dx
    const z1 = (box.back - a.depth) / dz
    const z2 = (box.front - a.depth) / dz
    return Math.max(Math.min(x1, x2), Math.min(z1, z2)) < Math.min(Math.max(x1, x2), Math.max(z1, z2))
  }

  function bounded(p) {
    return { x: clamp(p.x, 12, 378), depth: clamp(p.depth, 0, 1), right: p.right }
  }

  // 家具移到脚下、旧存档的出生点或目标落进实体时，就近贴边。
  function nearest(boxes, point) {
    const at = bounded(point)
    if (!boxes.some(box => inside(at, box))) return at
    let best = Infinity
    let result
    const xs = [at.x, 12, 378]
    const depths = [at.depth, 0, 1]
    for (const box of boxes) {
      xs.push(box.left, box.right)
      depths.push(box.back, box.front)
    }
    for (const x of xs) {
      if (x < 12 || x > 378 || Math.abs(x - at.x) >= best) continue
      for (const depth of depths) {
        if (depth < 0 || depth > 1) continue
        const p = { x, depth, right: at.right }
        const gap = distance(at, p)
        if (gap < best && !boxes.some(box => inside(p, box))) {
          best = gap
          result = p
        }
      }
    }
    return result || at
  }

  function plan(boxes, start, target, enterId) {
    const from = nearest(boxes, start)
    const to = nearest(boxes, target)
    const clear = (a, b) => !boxes.some(box => crosses(a, b, box))
    let points = [from, to]
    if (!clear(from, to)) points = detour(boxes, from, to, clear)
    // 进厕所、占窝只在到达边缘后允许跨入目标，不把它变成穿行捷径。
    if (enterId && points[points.length - 1] === to && boxes.some(box => box.id === enterId && inside(target, box)) &&
        !boxes.some(box => box.id !== enterId && crosses(to, target, box))) points.push(bounded(target))
    const end = points[points.length - 1]
    const right = target.right === undefined ? end.x >= from.x : target.right
    let length = 0
    for (let i = 1; i < points.length; i++) {
      length += distance(points[i - 1], points[i])
      points[i].at = length
    }
    return { from, to: { x: end.x, depth: end.depth, right }, points, distance: length }
  }

  // 房内障碍数量少，只在直路被挡住时搜索可见的拐角。
  function detour(boxes, from, to, clear) {
    const nodes = [from, to]
    for (const box of boxes) {
      for (const x of [box.left, box.right]) {
        for (const depth of [box.back, box.front]) {
          const point = { x, depth }
          if (x >= 12 && x <= 378 && depth >= 0 && depth <= 1 &&
              !boxes.some(other => inside(point, other))) nodes.push(point)
        }
      }
    }
    const costs = nodes.map(() => Infinity)
    const previous = []
    const visited = new Set()
    costs[0] = 0
    let closest = 0
    while (true) {
      let current = -1
      let cost = Infinity
      for (let i = 0; i < nodes.length; i++) {
        if (!visited.has(i) && costs[i] < cost) {
          cost = costs[i]
          current = i
        }
      }
      if (current < 0) break
      if (distance(nodes[current], to) < distance(nodes[closest], to)) closest = current
      if (current === 1) break
      visited.add(current)
      for (let i = 1; i < nodes.length; i++) {
        if (visited.has(i)) continue
        const next = cost + distance(nodes[current], nodes[i])
        if (next < costs[i] && clear(nodes[current], nodes[i])) {
          costs[i] = next
          previous[i] = current
        }
      }
    }
    // 布局完全封路时停在可达的一侧。
    const points = []
    for (let i = closest; i !== undefined; i = previous[i]) points.push(nodes[i])
    return points.reverse()
  }

  function sample(path, progress) {
    const travel = clamp(progress, 0, 1) * path.distance
    if (progress >= 1 || travel >= path.distance) return path.to
    const points = path.points
    let i = 1
    while (points[i].at <= travel) i++
    const a = points[i - 1]
    const b = points[i]
    const t = (travel - (a.at || 0)) / (b.at - (a.at || 0))
    return { x: a.x + (b.x - a.x) * t, depth: a.depth + (b.depth - a.depth) * t,
      right: b.x === a.x ? path.to.right : b.x > a.x }
  }

  return { obstacles, nearest, plan, sample, clearance }
}

if (typeof module !== 'undefined') module.exports = createNavigation

'use strict'

function createGame(ctx, images, model, raw, save) {
  const state = model.restore(raw, Date.now())
  const { items, rooms, stats, profiles } = model
  const ink = '#5c4a48'
  const outline = '#957a6d'
  const paper = '#fff9ee'
  const honey = '#b9d4bd'
  const shadow = '#84625325'
  let height, top, bottom, now, dock, floorLine, floorSpan
  let saved = true
  let lastSave = 0
  let modal = null
  let targetRoom = 0
  let selectedKind = 0
  let shopCategory = 'furniture'

  let message = ''
  let messageEnd = 0
  let reaction = null
  let reactionEnd = 0
  let floorFeedback = null
  const rewardSlots = rooms.map(() => [0, 1, 2])
  let zones = []
  let edit = null
  let drag = null
  let pendingPress = null

  function resize(screenHeight, topInset, bottomInset) {
    release(true)
    height = screenHeight
    top = topInset + 12
    bottom = bottomInset + 10
    dock = height - bottom - 86
    floorLine = Math.round(Math.max(242, height * 0.43, top + 198))
    floorSpan = Math.max(1, dock - 19 - floorLine)
  }

  function persist() {
    lastSave = Date.now()
    saved = save(state)
  }

  function zone(x, y, w, h, fn, faded = false) {
    zones.push({ x, y, w, h, fn, faded })
  }

  function hit(x, y) {
    let fallback
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]
      if (x < z.x || y < z.y || x > z.x + z.w || y > z.y + z.h) continue
      if (!z.faded) return z.fn
      if (!fallback) fallback = z.fn
    }
    return fallback
  }

  function tap(x, y) {
    const fn = hit(x, y)
    if (!fn) return
    now = Date.now()
    tick()
    fn(x, y)
    persist()
    draw(now)
  }

  function toast(text, duration = 2300) {
    message = text
    messageEnd = now + duration
  }

  function tick() {
    const event = model.advance(state, now)
    if (!event || edit || modal === 'roster') return
    if (event.kind === 'bite') toast('咔嚓！' + items[event.id].name + ' 耐久 −1')
    if (event.kind === 'dirt') toast('点棕色便便打扫房间')
    if (event.kind === 'gift') toast('点金色便便，收下礼物吧！')
    if (event.kind === 'return') toast('欢迎回来！已结算 ' + event.seconds + ' 秒')
  }

  function switchRoom(index) {
    if (index >= state.unlocked) {
      modal = 'unlock'
      targetRoom = index
      return
    }
    model.enter(state, index)
    reaction = null
    floorFeedback = null
    modal = null
    messageEnd = 0
  }

  function rect(x, y, w, h, r, color, stroke, line = 1.2) {
    const radius = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + w, y, x + w, y + h, radius)
    ctx.arcTo(x + w, y + h, x, y + h, radius)
    ctx.arcTo(x, y + h, x, y, radius)
    ctx.arcTo(x, y, x + w, y, radius)
    ctx.closePath()
    if (color) {
      ctx.fillStyle = color
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = line
      ctx.stroke()
    }
  }

  function raised(x, y, w, h, r, color = paper, base = shadow) {
    rect(x, y + 2, w, h, r, base)
    rect(x, y, w, h, r, color, outline, 1.1)
  }

  function label(text, x, y, size = 15, color = ink, align = 'center', bold = true) {
    ctx.fillStyle = color
    ctx.font = (bold ? '600 ' : '') + size + 'px "Nunito", "Microsoft YaHei", sans-serif'
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(String(text), x, y)
  }

  function line(points, color, width) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }

  function oval(x, y, rx, ry, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  function icon(index, x, y, size) {
    if (index === -1) {
      rect(x - size * 0.44, y - size * 0.44, size * 0.88, size * 0.88, size / 4, '#a5c8ac', '#72876c', 1.5)
      const d = size / 4
      line([[x - d, y], [x + d, y]], 'white', size / 6)
      line([[x, y - d], [x, y + d]], 'white', size / 6)
      return
    }
    const col = index % 4
    const row = Math.floor(index / 4)
    const cuts = [0, 335, 624, 924, 1248]
    const sx = cuts[col]
    const sw = cuts[col + 1] - sx
    const scale = images.items.width / 1248
    ctx.drawImage(images.items, sx * scale, row * 312 * scale, sw * scale, 312 * scale,
      x - size / 2, y - size / 2, size, size)
  }

  // 每个毛色占一列，每一行分别是站立、被摸、走路和进食。
  const poses = [[154, 154, 358, 410], [757, 154, 384, 410], [53, 855, 565, 255], [740, 744, 403, 400]]
  const friendPoses = [
    [[98, 21, 259, 278], [506, 21, 257, 278], [914, 21, 259, 278]],
    [[96, 329, 267, 291], [505, 329, 264, 291], [912, 329, 266, 291]],
    [[42, 685, 356, 165], [443, 685, 359, 165], [844, 685, 362, 165]],
    [[101, 930, 267, 284], [501, 930, 265, 284], [904, 930, 264, 284]]
  ]
  const current = () => state.rats[state.active]

  // idle 图集按毛色分列。趴卧的两帧使用等宽裁切，换帧时前爪和尾巴对齐。
  const idlePoses = {
    lick:  [[21, 41, 125, 117], [175, 41, 125, 117], [328, 41, 125, 117], [483, 41, 125, 117]],
    wash:  [[21, 196, 125, 117], [175, 196, 125, 117], [328, 196, 125, 117], [483, 196, 125, 117]],
    lie:   [[8, 369, 146, 70], [162, 369, 146, 70], [316, 369, 146, 70], [471, 369, 146, 70]],
    sleep: [[8, 526, 146, 60], [162, 526, 146, 60], [316, 526, 146, 60], [471, 526, 146, 60]]
  }

  function rat(pose, x, y, h, flip, bounce = 1, kind = current().kind, tilt = 0) {
    const idle = idlePoses[pose]
    const sheet = idle ? images.idle : kind === 0 ? images.rat : images.friends
    const [sx, sy, sw, sh] = idle ? idle[kind] : kind === 0 ? poses[pose] : friendPoses[pose][kind - 1]
    const scale = sheet.width / (idle ? 624 : 1248)
    const w = sw * h / sh
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(flip ? -1 : 1, bounce)
    if (tilt) ctx.rotate(tilt)
    ctx.drawImage(sheet, sx * scale, sy * scale, sw * scale, sh * scale, -w / 2, -h, w, h)
    ctx.restore()
  }

  function portrait(kind, x, y, r) {
    oval(x, y, r, r, profiles[kind].tint)
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.clip()
    rat(0, x + r * 0.32, y + r * 1.66, r * 2.48, false, 1, kind)
    ctx.restore()
  }


  function meter(x, y, width, ratio, color) {
    rect(x, y, width, 9, 5, '#eee7da', '#b09a8a', 1.2)
    if (ratio > 0) rect(x + 1, y + 1, (width - 2) * ratio, 7, 4, color)
  }

  function openRoster() {
    selectedKind = current().kind
    modal = 'roster'
    messageEnd = 0
  }

  const needLabels = { food: '肚子饿', water: '口渴了', love: '想摸摸', health: '不舒服' }
  function status(pet) {
    const key = ['health', 'water', 'food', 'love'].find(key => model.needsCare(pet, key))
    return key ? needLabels[key] : '自由活动'
  }

  function header() {
    const pet = current()
    const mid = top + 26
    const count = state.rats.filter(needsAttention).length
    raised(12, top, 366, 52, 26, '#fff9eef7')
    portrait(pet.kind, 39, mid, 20)
    label(profiles[pet.kind].name, 69, mid - 8, 15, ink, 'left')
    label(status(pet), 69, mid + 10, 12, needsAttention(pet) ? '#af4434' : '#547258', 'left', false)
    if (count) {
      oval(55, mid - 15, 9, 9, '#c65e4e')
      label(count, 55, mid - 14, 12, 'white')
    }

    rect(135, mid - 18, 116, 36, 18, '#f7dfcd')
    label(rooms[state.room].name, 193, mid, 16)
    for (const dir of [-1, 1]) {
      const x = 193 + dir * 43
      line([[x - dir * 2, mid - 5], [x + dir * 3, mid], [x - dir * 2, mid + 5]], ink, 1.8)
      zone(x - 19, top, 38, 52, () => switchRoom((state.room + dir + rooms.length) % rooms.length))
    }
    zone(169, top, 48, 52, () => { modal = 'rooms' })

    icon(6, 273, mid - 2, 37)
    label(state.coins, 309, mid, String(state.coins).length > 4 ? 12 : 15)
    zone(255, top, 79, 52, () => { modal = 'shop' })
  }

  function needsAttention(pet) {
    return stats.some(([key]) => model.needsCare(pet, key))
  }


  function controls() {
    const mid = height - bottom - 28
    raised(85, mid - 25, 220, 50, 25)
    line([[195, mid - 13], [195, mid + 13]], '#e4cdb8', 1.2)
    icon(5, 119, mid - 1, 43)
    label('商店', 161, mid + 1, 15)
    zone(85, mid - 25, 110, 50, () => { modal = 'shop' })
    icon(2, 227, mid - 1, 43)
    label('鼠鼠信息', 269, mid + 1, 15)
    zone(195, mid - 25, 110, 50, () => { modal = 'roster' })
  }

  // 草稿独立于存档，退出或取消购买时直接丢弃。
  function arrange(selected, purchase = null) {
    const layout = model.layoutFor(state)
    if (purchase) layout[purchase] = model.suggest(layout, purchase)
    edit = { layout, selected: selected || rooms[state.room].furniture[0], purchase }
    modal = null
    messageEnd = 0
  }

  function finishLayout() {
    if (!model.commitLayout(state, edit.layout, edit.purchase, now)) {
      toast('家具位置重叠了，请挪开一点')
      return
    }
    const item = items[edit.purchase]
    edit = null
    toast(item && item.bowl ? '点' + item.name + (item.bowl === 'food' ? '添加食物' : '添加清水') : '已摆好家具')
  }

  // 存档和行走路线用地面坐标。投影后，靠墙的一排比前沿窄，排距也更小。
  const farScale = 0.72

  function project({ x, depth }) {
    const scale = farScale / (1 - (1 - farScale) * depth)
    return { x: 195 + (x - 195) * scale, y: floorLine + floorSpan * depth * scale, scale }
  }

  function place(x, y) {
    const id = edit.selected
    // 抓取点随家具一起缩放，解出脚底的屏幕纵坐标后再反投影。
    const dx = drag ? drag.dx : 0
    const dy = drag ? drag.dy : 0
    const t = (y - floorLine - dy * farScale) / Math.max(1, floorSpan + dy * (1 - farScale))
    const fraction = Math.max(0, Math.min(1, t))
    const scale = farScale + (1 - farScale) * fraction
    const worldX = 195 + (x - 195) / scale - dx
    const depth = fraction / scale
    const original = drag && drag.original
    // 点击而没有实际移动时保留原值，避免浮点误差打断家具上的小睡。
    edit.layout[id] = original && Math.abs(original.x - worldX) < 0.001 && Math.abs(original.depth - depth) < 0.00001
      ? original : model.boundPosition(id, worldX, depth, edit.layout[id].turn)
    messageEnd = 0
  }

  function rotateSelected() {
    const { layout, selected } = edit
    const { x, depth, turn } = layout[selected]
    layout[selected] = model.boundPosition(selected, x, depth, (turn + 1) % 4)
    messageEnd = 0
  }

  function startDrag(id, x, y) {
    if (!edit) {
      pendingPress = { id, x, y, due: now + 520 }
      return
    }
    pendingPress = null
    edit.selected = id
    const original = edit.layout[id]
    const foot = project(original)
    drag = { dx: (x - foot.x) / foot.scale, dy: (y - foot.y) / foot.scale, original }
  }

  function move(x, y) {
    if (pendingPress && Math.hypot(x - pendingPress.x, y - pendingPress.y) > 8) {
      pendingPress = null
      return
    }
    if (drag) place(x - drag.dx, y - drag.dy)
  }

  function release(cancelled = false) {
    pendingPress = null
    if (cancelled && drag) edit.layout[edit.selected] = drag.original
    drag = null
  }

  function drawBowl(kind, x, y, width, turn) {
    const food = kind === 'food'
    const filled = state.bowls[kind].amount > 0
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(width / 56, width / 56)
    const glaze = food ? '#efa989' : '#93c6d9'
    rect(-25, -27, 50, 26, 12, glaze, outline, 1.6)
    oval(0, -25, 28, 12, outline)
    oval(0, -25, 26.5, 10.5, paper)
    oval(0, -25, 23, 8, food ? '#c58059' : '#688ea4')
    oval(0, -23, 21, 6, filled ? (food ? '#e3b877' : '#89d6ed') : '#f5e7d8')
    if (filled && food) {
      for (const [dx, dy] of [[-15, -24], [-7, -28], [3, -29], [13, -25], [-5, -22], [6, -23]]) {
        oval(dx, dy, 5, 4, '#ac653a')
        oval(dx, dy - 1, 4, 3, '#f3c480')
      }
    } else if (filled) {
      oval(-9, -25, 6, 1.3, '#e9fdff')
      oval(9, -22, 3, 1, '#e9fdff')
    }
    if (turn !== 2) {
      const mark = turn === 1 ? -15 : turn === 3 ? 15 : 0
      oval(mark, -7, 3.4, 2.4, paper)
      for (const dx of [-4, 0, 4]) oval(mark + dx, dx ? -10 : -11, 1.3, 1.5, paper)
    }
    ctx.restore()
  }

  function sprite(id, x, y, width, view = model.pieceView(id, 0)) {
    if (items[id] && items[id].bowl) return drawBowl(items[id].bowl, x, y, width, view.turn)
    const { sheet, crop, flip } = view
    if (!crop) {
      icon(items[id].icon, x, y - width * 0.39, width)
      return
    }
    const h = width * crop[3] / crop[2]
    ctx.save()
    ctx.translate(x, y)
    if (flip) ctx.scale(-1, 1)
    ctx.drawImage(images[sheet], ...crop, -width / 2, -h, width, h)
    ctx.restore()
  }

  function drawScene() {
    const layout = edit ? edit.layout : model.layoutFor(state)
    const scene = Object.keys(layout).map(id => {
      const pos = layout[id]
      const view = model.pieceView(id, pos.turn)
      const foot = project(pos)
      const width = view.width * foot.scale
      const crop = view.crop
      const bowl = items[id] && items[id].bowl
      const h = crop ? width * crop[3] / crop[2] : width * (bowl ? 0.67 : 0.8)
      return { id, view, ...foot, width, h, bowl, order: bowl ? 3 : 0 }
    })
    if (edit) {
      zone(0, floorLine - 8, 390, dock - floorLine, place)
      scene.sort((a, b) => Number(a.id === edit.selected) - Number(b.id === edit.selected) || a.y - b.y)
      for (const piece of scene) drawPiece(piece, false)
      return
    }
    const drops = floorDrops(scene)
    for (const drop of drops) {
      if (!drop.covered) drawDrop(drop)
    }
    state.rats.forEach((pet, index) => scene.push(petFrame(pet, index)))
    // 落脚点决定前后，弹跳只改变绘制位置。并排时盆沿盖住爪子。
    // 站在家具上的鼠鼠按家具底部排序，实际高度用于绘制、遮挡和点选。
    scene.sort((a, b) => (a.floorY || a.y) - (b.floorY || b.y) || a.order - b.order)
    const overlays = []
    const targets = []
    for (const obj of scene) {
      if (!obj.id) {
        drawPet(obj, overlays)
        targets.push(obj)
      } else {
        const faded = !obj.bowl && targets.some(back =>
          Math.abs(obj.x - back.x) < (obj.width + back.width) * 0.4 &&
          obj.y - obj.h < back.y - back.h * 0.18)
        drawPiece(obj, faded)
        if (obj.bowl) targets.push(obj)
      }
    }
    const bowls = targets.filter(obj => obj.bowl)
    for (const bowl of bowls) {
      // 鼠鼠经过盆前时，只在盆的范围内补画半透明轮廓，保留身体其余部分的点击区域。
      const covered = targets.some(pet => !pet.id && pet.y > bowl.y &&
        Math.abs(pet.x - bowl.x) < pet.width / 2 && pet.y - pet.h < bowl.y - bowl.h / 2)
      if (covered) {
        ctx.save()
        ctx.globalAlpha = 0.65
        sprite(bowl.id, bowl.x, bowl.y, bowl.width, bowl.view)
        ctx.restore()
        bowlZone(bowl)
      }
    }
    // 极拥挤的布局中，保留被家具盖住的便便入口。鼠鼠和盆仍优先响应。
    for (const drop of drops) {
      if (drop.covered && !targets.some(obj => overlapsDrop(drop, obj))) drawDrop(drop)
    }
    if (modal) return
    if (floorFeedback && now < floorFeedback.end) {
      const { x, y, text, end } = floorFeedback
      const cy = y - 54 + (end - now) / 30
      const w = text.length * 13 + 18
      const cx = Math.max(w / 2 + 5, Math.min(385 - w / 2, x))
      rect(cx - w / 2, cy - 13, w, 26, 13, '#fff9ee', outline)
      label(text, cx, cy, 13)
    }
    for (const bowl of bowls) {
      const guests = targets.filter(pet => pet.serving === bowl.bowl && !pet.reacting)
      if (!guests.length) continue
      const topY = Math.min(...guests.map(pet => pet.y - pet.h))
      bubble(bowl.bowl === 'water' ? '咕嘟咕嘟～' : '嚼嚼～', bowl.x, topY - 32)
    }
    for (const drawOverlay of overlays) drawOverlay()
  }

  function bowlZone({ id, x, y, width, h }) {
    zone(x - width / 2 - 4, y - h - 7, width + 8, h + 14, () => {
      modal = id
      messageEnd = 0
    })
  }

  function polygon(points, color, stroke, weight = 1) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = weight
      ctx.stroke()
    }
  }

  function groundPoint(x, depth) {
    const p = project({ x, depth })
    return [p.x, p.y]
  }

  function groundRect(left, right, back, front) {
    return [groundPoint(left, back), groundPoint(right, back),
      groundPoint(right, front), groundPoint(left, front)]
  }

  function placementMarker(piece) {
    const pos = edit.layout[piece.id]
    const ok = model.fits(edit.layout, piece.id, pos)
    const color = ok ? '#49795c' : '#c04b37'
    const half = piece.view.width / 2
    const { x, depth, turn } = pos
    const back = Math.max(0, depth - 0.09)
    const front = Math.min(1, depth + 0.05)
    polygon(groundRect(x - half, x + half, back, front), ok ? '#c5edcabb' : '#ffaf98bb', color, 1.8)
    // 朝向标贴在落脚点前方，背面也不会被家具挡住。
    ctx.save()
    ctx.translate(piece.x, Math.min(dock - 15, project({ x, depth: front }).y + 6))
    ctx.rotate(turn * Math.PI / 2)
    oval(0, 0, 11, 11, color)
    line([[-5, -2], [0, 3], [5, -2]], paper, 2.5)
    ctx.restore()
  }

  function drawPiece(piece, faded) {
    const { id, x, y, width, h, view } = piece
    const selected = edit && id === edit.selected
    if (selected) placementMarker(piece)
    if (faded) {
      ctx.save()
      ctx.globalAlpha = 0.35
    }
    const base = id === 'tree' ? width * 0.48 : width
    const radius = Math.min(14, base * 0.12)
    oval(x - base * 0.04, y - radius * 0.45, base * 0.49, radius, '#80523e1c')
    oval(x, y - 2, base * 0.42, radius * 0.54, '#633f3726')
    sprite(id, x, y, width, view)
    const item = items[id]
    if (faded) ctx.restore()
    if (!edit && !faded && item && state.owned[id] < item.durability) {
      const remaining = state.owned[id] / item.durability
      meter(x - 23, y, 46, remaining, remaining < 0.3 ? '#dd6241' : '#eaa73e')
      if (!remaining) {
        rect(x - 26, y - 22, 52, 20, 10, '#a13529')
        label('待修理', x, y - 12, 12, paper)
      }
    }
    if (!edit && piece.bowl) return bowlZone(piece)
    zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, (px, py) => startDrag(id, px, py), faded)
  }

  function editorControls() {
    const { layout, selected, purchase } = edit
    const ids = Object.keys(layout)
    const valid = ids.every(id => model.fits(layout, id, layout[id]))
    const name = items[selected] ? items[selected].name : model.decorNames[selected]
    raised(57, top + 6, 276, 72, 18)
    const direction = ['正面', '朝左', '背面', '朝右'][layout[selected].turn]
    label(rooms[state.room].name + '布置 · ' + name + ' · ' + direction, 195, top + 29, 17)
    label(valid ? '拖动家具，或选中后点地板摆放' : '家具挤在一起了，请挪开一点',
      195, top + 56, 14, valid ? ink : '#b53c29')
    raised(8, dock, 374, 85, 15)
    const gap = 270 / ids.length
    const slot = Math.min(52, gap)
    ids.forEach((id, i) => {
      const x = 150 + gap * (i - (ids.length - 1) / 2)
      if (selected === id) rect(x - slot / 2 + 1, dock + 3, slot - 2, 35, 9, '#dce9d5', '#849c80')
      const view = model.pieceView(id, layout[id].turn)
      const { crop } = view
      const scale = crop ? Math.min(Math.min(42, slot - 3) / crop[2], 30 / crop[3]) : 1
      sprite(id, x, dock + (crop ? 20 + crop[3] * scale / 2 : 34), crop ? crop[2] * scale : 38, view)
      zone(x - slot / 2, dock, slot, 40, () => { edit.selected = id })
    })
    raised(291, dock + 4, 79, 32, 15, '#f3d4c5')
    ctx.beginPath()
    ctx.arc(310, dock + 20, 7, 0.15, Math.PI * 1.8)
    ctx.strokeStyle = ink
    ctx.lineWidth = 1.8
    ctx.stroke()
    line([[316, dock + 11], [316, dock + 16], [311, dock + 16]], ink, 1.8)
    label('旋转', 341, dock + 21, 14)
    zone(287, dock - 2, 87, 41, rotateSelected)
    button(20, dock + 43, 91, '取消', () => {
      if (purchase) modal = 'shop'
      edit = null
    })
    button(120, dock + 43, 93, '还原', () => arrange(selected, purchase))
    const text = purchase ? '购买并摆放 ' + items[purchase].price : '保存布局'
    button(222, dock + 43, 146, text, valid ? finishLayout : null, valid)
  }

  function overlapsDrop(drop, obj) {
    return Math.abs(drop.x - obj.x) < obj.width / 2 + 28 &&
      drop.y > obj.y - obj.h - 32 && drop.y < obj.y + 32
  }

  function floorDrops(pieces) {
    const { dirt, rewards } = state.floors[state.room]
    if (!dirt && !rewards) return []
    // 两种便便各占三个固定位置，收集其中一种时另一种留在原地。
    const spots = []
    const covered = []
    // 前沿与两侧交错取点，避开底部按钮。坐标为横向位置和距布置栏的高度。
    const candidates = [
      [102, -4], [234, 14], [352, -18], [44, -22], [171, 26], [292, 0],
      [177, 84], [233, 68], [35, 42], [355, 44], [116, 54], [294, 58],
      [42, 110], [285, 113], [350, 110], [100, 117], [230, 121]
    ]
    for (const [x, offset] of candidates) {
      const point = { x, y: dock - offset }
      const obstacles = pieces.filter(piece => overlapsDrop(point, piece))
      if (obstacles.some(piece => piece.bowl)) continue
      if (obstacles.length) covered.push({ ...point, covered: true })
      else spots.push(point)
      if (spots.length === 6) break
    }
    spots.push(...covered)
    const drops = [spots[0], spots[4], spots[2]].slice(0, dirt)
    const goldSpots = [spots[1], spots[5], spots[3]]
    for (const slot of rewardSlots[state.room].slice(0, rewards)) {
      drops.push({ ...goldSpots[slot], slot })
    }
    return drops
  }

  function drawDrop({ x, y, slot }) {
    const gold = slot !== undefined
    oval(x, y + 10, 14, 4, '#76471738')
    if (gold) {
      icon(6, x, y - 2 + Math.sin(now / 240 + x) * 2, 42)
    } else {
      oval(x - 4, y + 3, 8, 6, '#71452f')
      oval(x + 5, y + 3, 7, 6, '#925e40')
      oval(x, y - 3, 8, 6, '#aa704d')
      oval(x - 2, y - 5, 3, 1.5, '#e4b48b')
    }
    zone(x - 24, y - 24, 48, 48, () => {
      const result = model.care(state, gold ? 'collect' : 'clean')
      if (!result) return
      if (gold) {
        // 点掉的落点排到末尾，其他奖励保持原位。
        const order = rewardSlots[state.room]
        order.splice(order.indexOf(slot), 1)
        order.push(slot)
      }
      floorFeedback = { x, y, text: gold ? '+5' : '打扫干净啦', end: now + 900 }
      messageEnd = 0
    })
  }

  function bubble(text, x, y) {
    const w = text.length * 15 + 30
    x = Math.min(380 - w / 2, Math.max(10 + w / 2, x))
    rect(x - w / 2, y - 18, w, 36, 17, paper, outline)
    line([[x - 7, y + 18], [x - 2, y + 26], [x + 6, y + 18]], outline, 2)
    ctx.fillStyle = paper
    ctx.fill()
    line([[x - 7, y + 17], [x + 6, y + 17]], paper, 2.5)
    label(text, x, y, 14)
  }

  function thought(pet) {
    if (pet.food < 40) return '肚子咕咕叫了…'
    if (pet.water < 40) return '想喝水啦'
    if (state.floors[state.room].dirt === 3) return '帮我扫一扫吧～'
    if (pet.love < 40) return '可以摸摸我吗？'
    if (pet.age < 14) return '摸摸我吧！'
    if (pet.age % 24 < 5) return '吱吱～'
  }

  function selectPet(index) {
    state.active = index
    reaction = model.care(state, 'pet')
    reactionEnd = now + 1800
    messageEnd = 0
  }

  function petFrame(pet, index) {
    const motion = model.ratMotion(state, index, now)
    const reacting = index === state.active && reaction && now < reactionEnd
    const { walking, right, serving, idle, idleMs } = motion
    const { x, y: floorY, scale } = project(motion)
    const drinking = serving === 'water'
    const eating = serving === 'food'
    const growth = pet.age < 300 ? 1 : pet.age < 1800 ? 1.08 : 1.15
    let h = 48 * growth * scale
    let pose = 0
    let tilt = 0
    let bounce = 1 + Math.sin(now / 420 + index) * 0.018
    const arc = motion.arc || 0
    const y = floorY - ((motion.elevation || 0) + arc * 42) * scale
    if (motion.jumping) {
      pose = 2
      h *= 0.55
      bounce = 0.83 + arc * 0.24
      tilt = motion.tilt
    } else if (walking) {
      pose = 2
      h *= 0.55
    } else if (drinking) {
      // 侧身图的鼻尖位于身体中心前方约一个身高。
      pose = 2
      h *= 0.58
      bounce = 0.89 + 0.08 * Math.sin(now / 115)
    } else if (eating) {
      pose = 3
      bounce = 1 + 0.035 * Math.sin(now / 85)
    } else if (reacting && reaction.pose) {
      pose = reaction.pose
    } else if (idle === 'groom' && idleMs >= 240 && idleMs < 3640) {
      // 舔爪、抹脸、放下，三轮之间留出短暂停顿。
      const stroke = (idleMs - 240) % 1120
      const washing = stroke >= 440 && stroke < 910
      const nod = washing ? Math.sin((stroke - 440) / 38) : Math.sin(stroke / 54)
      pose = washing ? 'wash' : 'lick'
      h *= 0.9
      bounce = 0.98 + 0.035 * nod
      tilt = (washing ? -0.08 : -0.035) + nod * 0.045
    } else if (idle === 'nap') {
      const sleeping = idleMs >= 650 && idleMs < 3340
      pose = sleeping ? 'sleep' : 'lie'
      h *= idlePoses[pose][pet.kind][3] / 127
      bounce = 1 + 0.045 * Math.sin(idleMs / 225)
    } else if (idle === 'sniff' && idleMs > 400 && idleMs < 3350) {
      const sniff = (idleMs - 400) % 1450
      if (sniff < 980) {
        pose = 1
        bounce = 1 + 0.04 * Math.sin(Math.PI * sniff / 980)
        tilt = 0.035 * Math.sin(sniff / 52)
      }
    }
    const crop = idlePoses[pose] && idlePoses[pose][pet.kind]
    const width = crop ? h * crop[2] / crop[3] : h * (pose === 2 ? 1.8 : 0.82)
    const order = index === state.active ? 2 : 1
    return { index, x, y, floorY, scale, arc, width, h, pose, tilt, right, bounce, walking, serving, reacting, order,
      onFurniture: !!motion.furniture }
  }

  function drawPet(frame, overlays) {
    const { index, x, y, width, h, pose, right, bounce, walking, serving, reacting } = frame
    const pet = state.rats[index]
    const lift = walking ? Math.abs(Math.sin(now / 90 + index)) * 3 : 0
    oval(x, y + (frame.arc * 42 - 3) * frame.scale, width * (0.43 - frame.arc * 0.18),
      (frame.onFurniture ? 4 : 7) * frame.scale, '#6e4c622c')
    rat(pose, x, y - lift, h, right, bounce, pet.kind, frame.tilt)
    if (serving === 'water') {
      const mouth = x + (right ? 1 : -1) * h * 0.86
      const dropY = y - h * bounce * 0.38
      oval(mouth, dropY, 3.5, 3, '#82cce8')
      oval(mouth - 1, dropY - 1, 1.3, 1, '#e9fdff')
    }
    const hitWidth = Math.max(width, 48)
    const hitHeight = Math.max(h, 44)
    zone(x - hitWidth / 2, y - (hitHeight + h) / 2 - lift, hitWidth, hitHeight + 6, () => selectPet(index))
    if (modal) return
    if (reacting && reaction.icon !== undefined) {
      const rise = (now + 1800 - reactionEnd) / 30
      overlays.push(() => icon(reaction.icon, x + (x > 330 ? -32 : 32), y - h * 0.72 - rise, 26))
    }
    if (walking) return
    let hint = !frame.onFurniture && !serving && pose !== 'sleep' && index === state.active ? thought(pet) : null
    if (reacting) hint = reaction.text
    if (hint) overlays.push(() => bubble(hint, x, y - h - 32))
  }

  function button(x, y, w, text, action, active = true) {
    raised(x, y, w, 36, 16, active ? honey : '#e8e5de', active ? '#62877836' : '#8c817939')
    label(text, x + w / 2, y + 19, 14)
    if (action) zone(x - 1, y - 4, w + 2, 44, action)
  }

  function shop(y) {
    const room = rooms[state.room]
    const tabs = [['furniture', '家具'], ['food', '食物'], ['rats', '花枝鼠']]
    tabs.forEach(([key, text], index) => {
      const x = 43 + index * 90
      rect(x, y + 52, 84, 32, 16, shopCategory === key ? '#dce9d5' : '#f5ede4',
        shopCategory === key ? '#78966f' : '#d6bdb0', 1.1)
      label(text, x + 42, y + 69, 14)
      zone(x, y + 48, 84, 40, () => { shopCategory = key })
    })
    icon(6, 322, y + 68, 25)
    label(state.coins, 344, y + 70, 15, ink, 'left')
    if (shopCategory === 'food') return foodShop(y)
    if (shopCategory === 'rats') return ratShop(y)
    label('当前房间家具 · 买好后摆放', 331, y + 74, 13, ink, 'right', false)
    room.furniture.forEach((id, i) => {
      const item = items[id]
      const row = y + 98 + i * 64
      const owned = id in state.owned
      const cost = model.price(state, id)
      rect(43, row, 304, 58, 14, '#f5ede4', '#d6bdb0', 1.3)
      const piece = model.pieces[id]
      if (piece.crop) {
        const [, , w, h] = piece.crop
        const scale = Math.min(56 / w, 46 / h)
        sprite(id, 78, row + 29 + h * scale / 2, w * scale)
      } else sprite(id, 78, row + 48, 49)
      label(item.name, 110, row + 18, 16, ink, 'left')
      let detail = '吸引 ' + item.attraction + ' · 耐久 ' + (owned ? state.owned[id] + '/' : '') + item.durability
      if (item.bowl) {
        const bowl = state.bowls[item.bowl]
        const seats = '同时 ' + model.bowlSeats[bowl.level] + ' 只'
        detail = seats + ' · ' + (owned ? '剩余 ' + bowl.amount + '/' + model.bowlCaps[bowl.level] : '限购 1 个')
        const location = model.bowlRoom(state, id)
        if (location >= 0 && location !== state.room) {
          label('已摆在' + rooms[location].name, 110, row + 40, 12, '#77615b', 'left', false)
          button(250, row + 11, 86, '前往', () => switchRoom(location))
          return
        }
      }
      label(detail, 110, row + 40, 12, '#77615b', 'left', false)
      const caption = cost ? (owned ? '修理 ' : '购买 ') + cost : '移动'
      button(250, row + 11, 86, caption, () => {
        if (cost > state.coins) return toast('开心便便还差 ' + (cost - state.coins) + ' 枚')
        if (!owned) return arrange(id, id)
        if (!cost) return arrange(id)
        if (model.buy(state, id)) {
          toast(item.name + ' 修好啦！')
          modal = null
        }
      }, cost <= state.coins)
    })
    button(117, y + 430, 156, '去其他房间', () => { modal = 'rooms' })
  }

  function foodShop(y) {
    label('食物库存 ' + state.foodStock + ' 份 · 买好后去食盆添加', 331, y + 74, 13, ink, 'right', false)
    const packs = [[12, 3, '小袋粮'], [40, 10, '家庭装']]
    packs.forEach(([amount, price, name], index) => {
      const row = y + 106 + index * 86
      rect(43, row, 304, 76, 14, '#f5ede4', '#d6bdb0', 1.3)
      icon(0, 80, row + 38, 42)
      label(name, 112, row + 24, 16, ink, 'left')
      label(amount + ' 份食物 · ' + price + ' 枚', 112, row + 51, 13, '#77615b', 'left', false)
      button(249, row + 20, 87, '购买', () => {
        if (model.buyFood(state, amount)) toast('买到 ' + amount + ' 份食物')
        else toast('开心便便还不够')
      }, state.coins >= price)
    })
    rect(43, y + 300, 304, 62, 14, '#e9f2e1', '#b8ceb1', 1.1)
    label('食盆里的余粮会自动消耗', 195, y + 323, 14, '#547258')
    label('打开食盆可以把库存装进去', 195, y + 345, 13, '#547258', 'center', false)
  }

  function ratShop(y) {
    label('领养新的花枝鼠 · 每只 ' + model.adoptionCost + ' 枚', 331, y + 74, 13, ink, 'right', false)
    profiles.forEach((profile, kind) => {
      const row = y + 98 + kind * 64
      const pet = state.rats.find(rat => rat.kind === kind)
      rect(43, row, 304, 58, 14, pet ? '#e9f2e1' : '#f5ede4', '#d6bdb0', 1.3)
      portrait(kind, 78, row + 29, 22)
      label(profile.name, 110, row + 19, 16, ink, 'left')
      label(profile.coat + ' · ' + profile.trait, 110, row + 41, 12, '#77615b', 'left', false)
      button(245, row + 11, 91, pet ? '照顾中' : '领养', pet ? () => showPet(kind) : () => {
        if (state.coins < model.adoptionCost) return toast('开心便便还差 ' + (model.adoptionCost - state.coins) + ' 枚')
        showPet(kind)
      }, pet || state.coins >= model.adoptionCost)
    })
  }

  function bowlPanel(y, id) {
    const { name, bowl: kind } = items[id]
    const food = kind === 'food'
    const bowl = state.bowls[kind]
    const capacity = model.bowlCaps[bowl.level]
    const max = bowl.level === model.bowlCaps.length - 1
    const seats = model.bowlSeats[bowl.level]
    const next = max ? '' : '  ·  下一级 ' + model.bowlSeats[bowl.level + 1] + ' 只'
    rect(43, y + 64, 304, 82, 15, '#f5ede4', '#d6bdb0', 1.3)
    sprite(id, 87, y + 125, 64)
    label('Lv.' + bowl.level + '   剩余 ' + bowl.amount + ' / ' + capacity, 136, y + 83, 16, ink, 'left')
    meter(136, y + 100, 186, bowl.amount / capacity, food ? '#edb37a' : '#83bdd6')
    label('可同时' + (food ? '进食 ' : '饮水 ') + seats + ' 只' + next, 136, y + 127, 13, '#547258', 'left')
    label(food ? '食物库存 ' + state.foodStock + ' 份 · 商店购买' : '清水免费', 51, y + 169, 14, ink, 'left')
    label('拥有 ' + state.coins + ' 枚', 338, y + 169, 14, ink, 'right')
    const full = bowl.amount === capacity
    const refill = full ? '已加满' : food ? '添加食物' : '加满清水'
    button(49, y + 191, 174, refill, () => {
      const result = model.care(state, food ? 'addFood' : 'addWater')
      if (result.icon !== undefined) modal = null
      toast(result.text)
    }, !full && (!food || state.foodStock > 0))
    const cost = model.bowlCosts[bowl.level]
    button(234, y + 191, 107, max ? '已满级' : '升级 ' + cost + ' 枚', max ? null : () => {
      if (model.upgradeBowl(state, kind)) toast(name + '升级到 Lv.' + bowl.level)
      else toast('开心便便还不够')
    }, !max && state.coins >= cost)
  }

  function roomList(y) {
    rooms.forEach((room, index) => {
      const row = y + 72 + index * 89
      const locked = index >= state.unlocked
      rect(43, row, 304, 79, 15, '#f3ede4')
      const image = images[room.image]
      ctx.drawImage(image, 50, 176, 1148, 920, 53, row + 10, 74, 59)
      label(room.name, 162, row + 39, 17)
      const action = index === state.room ? '在这里' : locked ? '解锁 ' + room.price : '前往'
      button(216, row + 20, 117, action, () => switchRoom(index), index !== state.room)
    })
  }

  function unlock(y) {
    const room = rooms[targetRoom]
    ctx.drawImage(images[room.image], 0, 155, 1248, 1024, 78, y + 67, 234, 192)
    if (targetRoom > state.unlocked) {
      label('先去解锁' + rooms[state.unlocked].name + '吧', 195, y + 285, 16)
      button(117, y + 311, 156, '查看房间', () => { modal = 'rooms' })
      return
    }
    icon(6, 124, y + 283, 31)
    label('需要 ' + room.price + '，拥有 ' + state.coins, 220, y + 284, 16)
    const enough = state.coins >= room.price
    button(96, y + 311, 198, enough ? '解锁并前往' : '再攒 ' + (room.price - state.coins) + ' 枚', () => {
      if (!enough) {
        modal = null
        toast('照顾鼠鼠，收集金色便便吧！')
      } else if (model.enter(state, targetRoom)) {
        switchRoom(targetRoom)
        toast('欢迎来到' + room.name + '！')
      }
    }, enough)
  }

  function info(y) {
    rat(1, 87, y + 138, 80, false)
    label(profiles[current().kind].name + ' · ' + model.stage(current()) + '花枝鼠', 153, y + 84, 18, ink, 'left')
    const profile = profiles[current().kind]
    label(profile.coat + ' · ' + profile.trait, 153, y + 114, 14, ink, 'left', false)
    const hints = [
      [2, '点鼠鼠摸摸它，点左上头像查看全家。', '头像上的红色数字表示待照顾数量。'],
      [6, '点棕色便便，打扫整个房间。', '点金色便便收集奖励，每个值 5 枚。'],
      [0, '在商店购买食盆、水盆和食物。', '点食盆添加库存，点水盆加清水。'],
      [5, '拖动家具布置房间，在商店修理家具。', '点房间名选房间，鼠鼠会跟着你。']
    ]
    hints.forEach(([pic, a, b], i) => {
      const row = y + 177 + i * 59
      icon(pic, 67, row + 6, 37)
      label(a, 94, row - 5, 13, ink, 'left')
      label(b, 94, row + 17, 13, ink, 'left', false)
    })
    label(saved ? '自动存档 · 离线最多结算 10 分钟' : '设备存储不可用，本次进度无法保存', 195, y + 428, 13)
  }

  function showPet(kind) {
    const index = state.rats.findIndex(pet => pet.kind === kind)
    if (index >= 0) state.active = index
    else if (!model.adopt(state, kind)) return
    modal = null
    reaction = null
    toast((index < 0 ? '欢迎回家，' : '正在照顾 · ') + profiles[kind].name)
  }

  function rosterCard(kind, x, y, h) {
    const profile = profiles[kind]
    const pet = state.rats.find(pet => pet.kind === kind)
    const selected = selectedKind === kind
    const alert = pet && needsAttention(pet)
    rect(x, y, 155, h, 15, selected ? '#e4efdb' : pet ? '#fff5df' : '#f5eee4',
      selected ? '#63845e' : '#dfcdb8', selected ? 2 : 1)
    portrait(kind, x + 33, y + h / 2, Math.min(24, h / 2 - 4))
    label(profile.name, x + 65, y + h / 2 - 10, 16, ink, 'left')
    label(pet ? status(pet) : '可领养', x + 65, y + h / 2 + 11, 13,
      alert ? '#ae4136' : pet ? '#507051' : '#8b7569', 'left')
    if (pet === current()) icon(7, x + 135, y + 18, 24)
    if (alert) {
      oval(x + 133, y + h / 2 + 11, 8, 8, '#d76254')
      label('!', x + 133, y + h / 2 + 12, 12, 'white')
    }
    zone(x, y, 155, h, () => { selectedKind = kind })
  }

  function rosterDetails(y, h) {
    const profile = profiles[selectedKind]
    const pet = state.rats.find(pet => pet.kind === selectedKind)
    const isCurrent = pet === current()
    rect(36, y, 318, h, 19, '#fffefa', '#e4d3bb')
    const rowHeight = (h - 88) / 4
    if (pet) {
      portrait(selectedKind, 75, y + 38, 25)
      label(profile.name, 111, y + 26, 19, ink, 'left')
      rect(166, y + 15, 58, 22, 11, '#f7e7d6')
      label('自由活动', 195, y + 27, 12)
      if (isCurrent) label('照顾中', 308, y + 26, 13, '#527051')
      label(model.stage(pet) + '  ·  ' + profile.coat + '  ·  ' + profile.trait, 111, y + 51, 14, '#84695c', 'left')
      line([[53, y + 73], [337, y + 73]], '#efe3cf', 1)
      stats.forEach(([key, name, pic, color], i) => {
        const cy = y + 79 + (i + 0.5) * rowHeight
        const danger = model.needsCare(pet, key)
        icon(pic, 66, cy, Math.min(25, rowHeight))
        label(name, 99, cy + 1, 14)
        meter(127, cy - 4, 163, pet[key] / 100, danger ? '#e98b77' : color)
        label(Math.round(pet[key]), 332, cy + 1, 14, danger ? '#ad3c2a' : ink, 'right')
      })
    } else {
      const mid = y + h / 2
      const size = Math.min(110, h - 105)
      oval(195, mid - 38 + size / 2, 52, 6, '#f4e8d9')
      rat(0, 195, mid - 35 + size / 2, size, false, 1, selectedKind)
      label(profile.name + '  ·  ' + profile.coat + '  ·  ' + profile.trait, 195, mid + size / 2 - 9, 17)
      icon(6, 118, mid + size / 2 + 22, 28)
      label('领养 ' + model.adoptionCost + ' 枚，现有 ' + state.coins + ' 枚', 212, mid + size / 2 + 23, 14)
    }
    const enough = state.coins >= model.adoptionCost
    const adoptText = enough ? '领养' + profile.name + ' · ' + model.adoptionCost + ' 枚' : '还差 ' + (model.adoptionCost - state.coins) + ' 枚'
    const caption = pet ? (isCurrent ? '继续照顾' : '切换到') + profile.name : adoptText
    const canSelect = !!pet || enough
    button(75, y + h + 13, 240, caption, canSelect ? () => showPet(selectedKind) : null, canSelect)
  }

  function roster() {
    const h = Math.min(574, height - top - bottom - 25)
    const y = top + 22 + (height - top - bottom - 22 - h) / 2
    const count = state.rats.filter(needsAttention).length
    const kinds = state.rats.map(pet => pet.kind)
    if (!kinds.includes(selectedKind)) selectedKind = state.active >= 0 ? state.rats[state.active].kind : kinds[0]
    const rows = Math.max(1, Math.ceil(kinds.length / 2))
    const cardHeight = Math.min(76, Math.max(50, (h - 344) / Math.max(3, rows + 1)))
    const detailTop = y + 96 + rows * (cardHeight + 8)
    zone(18, y - 22, 354, h + 22, () => {})
    raised(18, y, 354, h, 25)
    for (const x of [127, 263]) {
      oval(x, y, 22, 22, '#f4ca79')
      oval(x, y, 13, 13, '#f5a898')
    }
    rect(94, y - 11, 202, 49, 23, '#f8d387')
    label('鼠鼠信息', 195, y + 14, 21, '#69492e')
    closeButton(343, y + 23)
    label('在养 ' + state.rats.length + ' / ' + profiles.length, 44, y + 57, 14, ink, 'left')
    label(count ? count + ' 只待照顾' : '大家都很好', 344, y + 57, 13, count ? '#ae4136' : '#527051', 'right')
    kinds.forEach((kind, i) => {
      rosterCard(kind, 36 + (i % 2) * 163, y + 76 + Math.floor(i / 2) * (cardHeight + 8), cardHeight)
    })
    rosterDetails(detailTop, y + h - detailTop - 65)
  }

  function closeButton(x, y) {
    raised(x - 17, y - 17, 34, 34, 17, '#efcec4')
    for (const d of [-1, 1]) line([[x - 6, y - 6 * d], [x + 6, y + 6 * d]], ink, 1.8)
    zone(x - 22, y - 22, 44, 44, () => { modal = null })
  }

  function dialog() {
    ctx.fillStyle = '#443c488c'
    ctx.fillRect(0, 0, 390, height)
    zones = []
    zone(0, 0, 390, height, () => { modal = null })
    if (modal === 'roster') return roster()

    const titles = { shop: rooms[state.room].name + '小铺', info: '照顾指南', rooms: '我的小家', unlock: '解锁' + rooms[targetRoom].name }
    const h = { shop: 476, foodBowl: 254, waterBowl: 254, info: 463, rooms: 356, unlock: 370 }[modal]
    const y = Math.max(top, (height + top - bottom - h) / 2)

    zone(26, y, 338, h, () => {})
    raised(26, y, 338, h, 25)
    label(titles[modal] || items[modal].name, 195, y + 35, 22)
    closeButton(328, y + 33)

    if (modal === 'info') info(y)
    if (modal === 'rooms') roomList(y)
    if (modal === 'shop') shop(y)
    if (items[modal] && items[modal].bowl) bowlPanel(y, modal)
    if (modal === 'unlock') unlock(y)
  }

  // 木板沿房间纵深铺开，接缝错行。两侧和底部多画一些，覆盖操作栏下方。
  function drawBoards() {
    const tones = ['#f5d8ba', '#f9dfc4', '#f8dabc', '#fce2c9', '#f6d7b7']
    const end = 1.55
    for (let i = 0; i < 12; i++) {
      const x = (i - 2) * 48.75
      const right = x + 48.75
      const plank = groundRect(x, right, 0, end)
      polygon(plank, tones[i % tones.length], '#bb896682', 0.9)
      line([groundPoint(x + 1.6, 0), groundPoint(x + 1.6, end)], '#fff7df9c', 1.4)
      for (let d = 0.08 + (i * 3 % 7) * 0.07; d < end; d += 0.55) {
        line([groundPoint(x, d), groundPoint(right, d)], '#b77b525c', 0.9)
      }
      for (let j = 0; j < 6; j++) {
        const grain = x + 6 + (i * 17 + j * 13) % 37
        const d = j * 0.22 + (i % 3) * 0.04
        line([groundPoint(grain, d), groundPoint(grain + 1, d + 0.08), groundPoint(grain, d + 0.15)],
          j % 2 ? '#b8784726' : '#fff9dc85', 1)
      }
    }
    const shade = ctx.createLinearGradient(0, floorLine, 0, floorLine + floorSpan * 0.4)
    shade.addColorStop(0, '#95572f50')
    shade.addColorStop(0.22, '#a6694026')
    shade.addColorStop(1, '#bb744000')
    ctx.fillStyle = shade
    ctx.fillRect(0, floorLine, 390, floorSpan * 0.4)
  }

  function drawRug() {
    const [base, rim, thread] = [
      ['#e1e7c4', '#a5ad81', '#919d72'], ['#f9d6bd', '#d5997b', '#bb8068'],
      ['#d8e6de', '#89aaa3', '#71958e']
    ][state.room]
    const corners = groundRect(31, 359, 0.29, 0.82)
    function edge(inset, dy) {
      const points = corners.map(([x, y], i) => [x + (x < 195 ? inset : -inset), y + dy + (i < 2 ? inset : -inset)])
      ctx.beginPath()
      ctx.moveTo(195, points[0][1])
      const radius = Math.max(0, Math.min(50, floorSpan * 0.17) - inset)
      for (let i = 1; i <= 4; i++) ctx.arcTo(...points[i % 4], ...points[(i + 1) % 4], radius)
      ctx.closePath()
    }
    ctx.save()
    for (const [dy, color] of [[7, '#985a3a22'], [4, rim], [0, base]]) {
      edge(0, dy)
      ctx.fillStyle = color
      ctx.fill()
      if (dy !== 7) {
        ctx.strokeStyle = '#84624d99'
        ctx.lineWidth = 1
        ctx.stroke()
      }
    }
    edge(6, 0)
    ctx.strokeStyle = '#fffbea'
    ctx.lineWidth = 3
    ctx.stroke()
    edge(12, 0)
    ctx.strokeStyle = thread
    ctx.lineWidth = 1.1
    if (ctx.setLineDash) ctx.setLineDash([5, 5])
    ctx.stroke()
    ctx.restore()
  }

  // 按三个房间的踢脚线裁切墙面，家具、地毯和木地板使用同一透视。
  function drawRoom() {
    const room = images[rooms[state.room].image]
    const seam = [799, 806, 832][state.room]
    const wall = 245
    const objects = (seam - wall) * 390 / room.width
    const start = floorLine - objects
    ctx.drawImage(room, 0, 0, room.width, wall, 0, 0, 390, start + 0.6)
    ctx.drawImage(room, 0, wall, room.width, seam - wall, 0, start, 390, objects + 0.6)
    drawBoards()
    drawRug()
    // 窗外斜照进来的两束光。
    for (const x of [285, 363]) {
      polygon([groundPoint(x, 0.07), groundPoint(x + 72, 0.07),
        groundPoint(x - 76, 0.68), groundPoint(x - 157, 0.68)], '#fffae42e')
    }
  }

  function draw(time) {
    now = time
    if (pendingPress && now >= pendingPress.due) {
      const press = pendingPress
      pendingPress = null
      arrange(press.id)
      startDrag(press.id, press.x, press.y)
    }
    tick()
    if (now - lastSave > 5000) persist()
    zones = []
    drawRoom()
    drawScene()
    if (edit) {
      editorControls()
    } else {
      header()
      controls()
      if (modal) dialog()
    }
    if (now < messageEnd) {
      const w = message.length * 15 + 36
      const y = modal ? height - bottom - 25 : top + 82
      rect(195 - w / 2, y - 18, w, 36, 18, '#655450ee')
      label(message, 195, y, 14, paper)
    }
  }
  return { resize, draw, hit, tap, move, release, persist }
}

if (typeof module !== 'undefined') module.exports = createGame

'use strict'

function createGame(ctx, images, model, raw, save) {
  const state = model.restore(raw, Date.now())
  const { items, rooms, stats, profiles, data } = model
  const priorityStats = data.stats.slice().sort((first, second) => first.priority - second.priority)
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
  let selectedRatId = state.rats[state.active] ? state.rats[state.active].id : null
  let rosterPage = 0
  let shopCategory = 'furniture'

  let message = ''
  let messageEnd = 0
  let rareBanner = null
  let reaction = null
  let reactionEnd = 0
  let partnerReaction = null
  let partnerReactionEnd = 0
  let floorFeedback = null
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

  function showRareBanner(event) {
    if (!event) return
    rareBanner = {
      text: '发现稀有行为 · ' + event.petName + '「' + event.behaviorName + '」 +' + event.coins,
      end: now + 3800
    }
  }

  function tick() {
    const event = model.advance(state, now)
    if (!event || edit || modal === 'roster') return
    if (event.kind === 'rare') showRareBanner(event)
    if (event.kind === 'prop_used') toast(model.pieceName(event.typeId) + '啃完啦，去玩具页再放一个吧')
    if (event.kind === 'explore_find') {
      toast(event.petName + (event.reward === 'gift' ? '探险叼回一枚金色便便！' : '探险找到 2 份小零食！'))
    }
    if (event.kind === 'litter_full') toast('鼠鼠厕所满啦，快点厕所收集清空吧！', 3000)
    if (event.kind === 'dirt') toast('点棕色便便打扫房间')
    if (event.kind === 'gift') toast('点金色便便，收下礼物吧！')
    if (event.kind === 'return') {
      toast(event.depletedProps
        ? '欢迎回来！已结算 ' + event.seconds + ' 秒，有磨牙玩具啃完啦'
        : '欢迎回来！已结算 ' + event.seconds + ' 秒')
    }
  }

  function switchRoom(index) {
    if (index >= state.unlocked) {
      modal = 'unlock'
      targetRoom = index
      return
    }
    model.enter(state, index, now)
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

  function portrait(coat, x, y, r) {
    const coatInfo = data.coats[coat] || data.coats[0]
    oval(x, y, r, r, coatInfo.tint)
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.clip()
    rat(0, x + r * 0.32, y + r * 1.66, r * 2.48, false, 1, coat)
    ctx.restore()
  }


  function meter(x, y, width, ratio, color) {
    rect(x, y, width, 9, 5, '#eee7da', '#b09a8a', 1.2)
    if (ratio > 0) rect(x + 1, y + 1, (width - 2) * ratio, 7, 4, color)
  }

  function openRoster() {
    selectedRatId = current().id
    rosterPage = Math.floor(state.active / 4)
    modal = 'roster'
    messageEnd = 0
  }

  function status(pet) {
    const alertStat = priorityStats.find(stat => model.needsCare(pet, stat.key))
    if (alertStat) return alertStat.alertLabel
    const idx = state.rats.indexOf(pet)
    if (idx < 0) return '自由活动'
    const info = model.ratStatusInfo(state, idx, now || state.time)
    return info.shortLabel || '自由活动'
  }

  function header() {
    const pet = current()
    const mid = top + 26
    const count = state.rats.filter(needsAttention).length
    raised(12, top, 366, 52, 26, '#fff9eef7')
    portrait(pet.coat, 39, mid, 20)
    label(pet.name, 67, mid - 8, 15, ink, 'left')
    label(status(pet), 67, mid + 10, 12, needsAttention(pet) ? '#af4434' : '#547258', 'left', false)
    if (count) {
      oval(55, mid - 15, 9, 9, '#c65e4e')
      label(count, 55, mid - 14, 12, 'white')
    }
    zone(12, top, 118, 52, openRoster)

    rect(132, mid - 18, 110, 36, 18, '#f7dfcd')
    label(rooms[state.room].name, 187, mid, 16)
    for (const dir of [-1, 1]) {
      const x = 187 + dir * 41
      line([[x - dir * 2, mid - 5], [x + dir * 3, mid], [x - dir * 2, mid + 5]], ink, 1.8)
      zone(x - 17, top, 34, 52, () => switchRoom((state.room + dir + rooms.length) % rooms.length))
    }
    zone(164, top, 46, 52, () => { modal = 'rooms' })

    icon(6, 265, mid - 2, 34)
    label(state.coins, 302, mid, String(state.coins).length > 4 ? 12 : 15)
    zone(248, top, 86, 52, () => { modal = 'shop' })

    oval(352, mid, 14, 14, '#f2e5d5')
    label('?', 352, mid + 1, 14, ink)
    zone(336, top, 42, 52, () => { modal = 'info'; messageEnd = 0 })

    const timeInfo = model.timeInfo(state)
    const clockY = top + 66
    const clockText = '第' + timeInfo.day + '天 ' + timeInfo.formatted + ' · ' + timeInfo.periodTag
    const clockW = Math.min(200, clockText.length * 8.5 + 26)
    rect(195 - clockW / 2, clockY - 11, clockW, 22, 11, '#fff9eed9', '#b89f8f88', 1)
    label(clockText, 195, clockY + 0.5, 11, '#6f584d')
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
    icon(4, 229, mid - 1, 38)
    label('布置', 269, mid + 1, 15)
    zone(195, mid - 25, 110, 50, () => arrange())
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
    const item = edit.purchase ? model.itemDef(edit.purchase) : null
    edit = null
    if (item && item.bowl) {
      toast('点' + item.name + (item.bowl === 'food' ? '添加食物' : '添加清水'))
    } else if (item && item.litter) {
      toast('已摆好鼠鼠厕所，点厕所可收集便便和升级')
    } else if (item && item.repeatable) {
      toast('已摆好' + item.name + '，可继续叠加摆放')
    } else {
      toast('已摆好家具')
    }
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
    const nextTurn = ((Number.isInteger(turn) ? turn : 0) + 1) % 4
    layout[selected] = model.boundPosition(selected, x, depth, nextTurn)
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
    if (drag) place(x, y)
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

  function drawLitterBox(x, y, width, turn) {
    const litter = state.litter || { dirt: 0, rewards: 0 }
    const dirt = litter.dirt || 0
    const rewards = litter.rewards || 0
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(width / 64, width / 64)
    if (turn === 1 || turn === 3) ctx.scale(turn === 3 ? -0.92 : 0.92, 1)
    const backHigh = turn !== 2
    if (backHigh) {
      rect(-29, -35, 58, 18, 9, '#b9cfbe', outline, 1.5)
    }
    rect(-30, -25, 60, 25, 10, '#d2e2d4', outline, 1.6)
    rect(-25, -23, 50, 14, 7, '#f2e6cf', '#b59d88', 1.2)
    for (const [sx, sy] of [[-16, -17], [-6, -15], [7, -18], [16, -14], [-11, -13], [3, -13]]) {
      oval(sx, sy, 2.2, 1.1, '#d8c5a4')
    }
    const spots = [[-13, -16], [-3, -15], [9, -16], [15, -14], [-8, -13], [3, -13]]
    const shownGold = Math.min(rewards, 3)
    const shownDirt = Math.min(dirt, spots.length - shownGold)
    let idx = 0
    for (let i = 0; i < shownDirt; i++) {
      const [px, py] = spots[idx++]
      oval(px, py, 3.6, 2.4, '#8d5b3e')
      oval(px - 0.8, py - 0.7, 1.4, 0.8, '#c5906a')
    }
    for (let i = 0; i < shownGold; i++) {
      const [px, py] = spots[idx++]
      oval(px, py, 3.8, 2.6, '#d99c38')
      oval(px - 0.8, py - 0.8, 1.6, 0.9, '#fff1b5')
    }
    if (!backHigh) {
      rect(-29, -33, 58, 14, 8, '#b9cfbe', outline, 1.5)
    }
    ctx.restore()
  }

  function drawChewStick(x, y, width, turn) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(width / 56, width / 56)
    if (turn === 1 || turn === 3) ctx.scale(turn === 3 ? -0.92 : 0.92, 1)
    const angles = turn === 2 ? [-0.22, 0.04, 0.25] : [-0.26, -0.02, 0.22]
    const colors = ['#d7ab7e', '#e7c69e', '#cca073']
    angles.forEach((angle, idx) => {
      ctx.save()
      ctx.translate(0, -12 + idx * 1.5)
      ctx.rotate(angle)
      rect(-24, -4, 48, 8, 4, colors[idx], outline, 1.3)
      ctx.restore()
    })
    rect(-4, -18, 8, 15, 3, '#b9d4bd', outline, 1.2)
    ctx.restore()
  }

  function drawCardboardBox(x, y, width, turn) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(width / 76, width / 76)
    rect(-33, -44, 66, 44, 6, '#e5c299', outline, 1.4)
    polygon([[-33, -44], [-25, -56], [25, -56], [33, -44]], '#eed3b0', outline, 1.3)
    line([[-25, -56], [25, -56]], outline, 1.2)
    if (turn !== 2) {
      const holeX = turn === 1 ? -11 : turn === 3 ? 11 : 0
      ctx.beginPath()
      ctx.arc(holeX, -15, 13, Math.PI, 0)
      ctx.lineTo(holeX + 13, 0)
      ctx.lineTo(holeX - 13, 0)
      ctx.closePath()
      ctx.fillStyle = '#8b6852'
      ctx.fill()
      ctx.strokeStyle = outline
      ctx.lineWidth = 1.3
      ctx.stroke()
    } else {
      line([[-20, -24], [20, -24]], '#caa278', 2.4)
    }
    ctx.restore()
  }

  function sprite(id, x, y, width, view = model.pieceView(id, 0)) {
    const type = model.baseType(id)
    const def = items[type]
    if (def && def.bowl) return drawBowl(def.bowl, x, y, width, view.turn)
    if (type === 'litterBox') return drawLitterBox(x, y, width, view.turn)
    if (type === 'chewStick') return drawChewStick(x, y, width, view.turn)
    if (type === 'cardboardBox') return drawCardboardBox(x, y, width, view.turn)
    const { sheet, crop, flip } = view
    if (!crop) {
      icon(def.icon, x, y - width * 0.39, width)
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
      const type = model.baseType(id)
      const def = items[type]
      const bowl = def && def.bowl
      const litter = Boolean(def && def.litter)
      const ratio = bowl ? 0.67 : litter ? 0.64 : type === 'chewStick' ? 0.52 : type === 'cardboardBox' ? 0.76 : 0.8
      const h = crop ? width * crop[3] / crop[2] : width * ratio
      return { id, view, ...foot, width, h, bowl, litter, order: bowl || litter ? 3 : 0 }
    })
    if (edit) {
      zone(0, floorLine - 8, 390, dock - floorLine, place)
      scene.sort((a, b) => Number(a.id === edit.selected) - Number(b.id === edit.selected) || a.y - b.y)
      for (const piece of scene) drawPiece(piece, false)
      return
    }
    zone(0, floorLine, 390, dock - floorLine, tapRoomFloor)
    const drops = floorDrops(scene)
    for (const drop of drops) {
      if (!drop.covered) scene.push(drop)
    }
    state.rats.forEach((pet, index) => scene.push(petFrame(pet, index)))
    // 落脚点决定前后，弹跳只改变绘制位置。并排时盆沿盖住爪子。
    // 站在家具上的鼠鼠按家具底部排序，实际高度用于绘制、遮挡和点选。
    scene.sort((a, b) => (a.floorY || a.y) - (b.floorY || b.y) || a.order - b.order)
    const overlays = []
    const targets = []
    for (const obj of scene) {
      if (obj.drop) {
        drawDrop(obj)
      } else if (!obj.id) {
        drawPet(obj, overlays)
        targets.push(obj)
      } else {
        const faded = !obj.bowl && !obj.litter && targets.some(back =>
          Math.abs(obj.x - back.x) < (obj.width + back.width) * 0.4 &&
          obj.y - obj.h < back.y - back.h * 0.18)
        drawPiece(obj, faded)
        if (obj.bowl || obj.litter) targets.push(obj)
      }
    }
    const bowls = targets.filter(obj => obj.bowl || obj.litter)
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
      if (!bowl.bowl) continue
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
    ctx.rotate([0, Math.PI / 2, Math.PI, Math.PI * 1.5][turn])
    oval(0, 0, 11, 11, color)
    line([[-5, -2], [0, 3], [5, -2]], paper, 2.5)
    ctx.restore()
  }

  function tapRoomFloor(x, y) {
    if (modal || edit) return
    const fraction = Math.max(0, Math.min(1, (y - floorLine) / Math.max(1, floorSpan)))
    const scale = farScale + (1 - farScale) * fraction
    const worldX = 195 + (x - 195) / scale
    const depth = fraction / scale
    const result = model.tapFloor(state, worldX, depth, now)
    if (result && result.text) toast(result.text, 1800)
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
    const item = model.itemDef(id)
    if (faded) ctx.restore()
    if (!edit && !faded && item && item.consumable && item.durability) {
      const currentDurability = model.getDurability(state, id)
      if (currentDurability < item.durability) {
        const remaining = currentDurability / item.durability
        meter(x - 23, y, 46, remaining, remaining < 0.3 ? '#dd6241' : '#eaa73e')
      }
    }
    if (!edit && !faded && item && item.litter) {
      const count = model.litterCount(state)
      const cap = model.litterCapacity(state)
      if (count > 0) {
        const ratio = Math.min(1, count / cap)
        meter(x - 23, y, 46, ratio, count >= cap ? '#dd6241' : ratio >= 0.75 ? '#eaa73e' : '#8cb88a')
      }
      if (count >= cap) {
        rect(x - 21, y - h - 18, 42, 18, 9, '#b53c29')
        label('已满', x, y - h - 9, 11, paper)
      }
    }
    if (!edit && (piece.bowl || piece.litter)) return bowlZone(piece)
    zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, (px, py) => startDrag(id, px, py), faded)
  }

  function editorControls() {
    const { layout, selected, purchase } = edit
    const ids = Object.keys(layout)
    const valid = ids.every(id => model.fits(layout, id, layout[id]))
    const name = model.pieceName(selected)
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
      const maxW = Math.min(42, Math.max(14, slot - 4))
      if (crop) {
        const scale = Math.min(maxW / crop[2], 30 / crop[3])
        sprite(id, x, dock + 20 + crop[3] * scale / 2, crop[2] * scale, view)
      } else {
        const w = Math.min(34, maxW)
        sprite(id, x, dock + 20 + w * 0.36, w, view)
      }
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
    const text = purchase ? '购买并摆放 ' + model.itemDef(purchase).price : '保存布局'
    button(222, dock + 43, 146, text, valid ? finishLayout : null, valid)
  }

  function overlapsDrop(drop, obj) {
    return Math.abs(drop.x - obj.x) < obj.width / 2 + 16 &&
      drop.y > obj.y - obj.h - 14 && drop.y < obj.y + 14
  }

  function coveredByPiece(drop, piece) {
    return piece.y >= drop.y - 4 &&
      Math.abs(drop.x - piece.x) < piece.width / 2 + 8 &&
      drop.y > piece.y - piece.h - 6
  }

  function floorDrops(pieces) {
    const floor = state.floors[state.room]
    const { dirt, rewards } = floor
    if (!dirt && !rewards) return []
    const drops = []
    const addList = (list, gold) => {
      ;(list || []).forEach((spot, index) => {
        const foot = project(spot)
        const drop = {
          drop: true,
          gold,
          spotIndex: index,
          x: foot.x,
          y: foot.y,
          scale: foot.scale,
          order: -1
        }
        drop.covered = pieces.some(piece => coveredByPiece(drop, piece))
        drops.push(drop)
      })
    }
    addList(floor.dirtSpots, false)
    addList(floor.rewardSpots, true)
    return drops
  }

  function drawDrop({ x, y, scale, gold, spotIndex }) {
    const s = scale || 1
    oval(x, y + 2 * s, 13 * s, 4 * s, '#76471738')
    if (gold) {
      icon(6, x, y - 10 * s + Math.sin(now / 240 + x) * 2, 38 * s)
    } else {
      oval(x - 4 * s, y - 4 * s, 7.5 * s, 5.5 * s, '#71452f')
      oval(x + 4.5 * s, y - 4 * s, 6.5 * s, 5.5 * s, '#925e40')
      oval(x, y - 9.5 * s, 7.5 * s, 5.5 * s, '#aa704d')
      oval(x - 2 * s, y - 11.5 * s, 2.8 * s, 1.4 * s, '#e4b48b')
    }
    zone(x - 24, y - 30, 48, 44, () => {
      const result = model.care(state, gold ? 'collect' : 'clean', gold ? spotIndex : null, now)
      if (!result) return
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
    for (const stat of priorityStats) {
      if (model.needsCare(pet, stat.key)) return stat.thought
    }
    if (state.floors[state.room].dirt >= data.sim.maxRoomDirt) return '帮我扫一扫吧～'
    if (pet.age < 14) return '摸摸我吧！'
    if (pet.age % 24 < 5) {
      const trait = data.traits[pet.traits && pet.traits.primary]
      if (trait && trait.idleLines && trait.idleLines.length) {
        return trait.idleLines[Math.floor(pet.age / 24) % trait.idleLines.length]
      }
      return '吱吱～'
    }
  }

  function selectPet(index) {
    reaction = model.interactRat(state, index, now)
    if (!reaction) return
    if (reaction.rareEvent) showRareBanner(reaction.rareEvent)
    reactionEnd = now + 1800
    if (reaction.partnerWake) {
      partnerReaction = reaction.partnerWake
      partnerReactionEnd = now + 1800
    } else if (reaction.pairIndexes && reaction.pairIndexes.length > 1) {
      const otherIndex = reaction.pairIndexes.find(idx => idx !== index)
      partnerReaction = otherIndex !== undefined ? { index: otherIndex, icon: 7, sleepPet: true } : null
      partnerReactionEnd = now + 1800
    } else {
      partnerReaction = null
    }
    messageEnd = 0
    if (reaction.tip) toast(reaction.tip, 3000)
  }

  function petFrame(pet, index) {
    const motion = model.ratMotion(state, index, now)
    const reacting = index === state.active && reaction && now < reactionEnd
    const partnerReacting = partnerReaction && partnerReaction.index === index && now < partnerReactionEnd
    const { walking, right, serving, idle, idleMs, behavior } = motion
    const { x, y: floorY, scale } = project(motion)
    const drinking = serving === 'water'
    const eating = serving === 'food'
    const growth = model.growth(pet)
    let h = 48 * growth * scale
    let pose = 0
    let tilt = 0
    let bounce = 1 + Math.sin(now / 420 + index) * 0.018
    const arc = motion.arc || 0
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
    } else if (behavior === 'belly_sleep' || behavior === 'cuddle_pile' || behavior === 'nap_floor') {
      const phaseMs = motion.behaviorMs || 0
      pose = behavior === 'nap_floor' && phaseMs < 650 ? 'lie' : 'sleep'
      h *= idlePoses[pose][pet.coat][3] / 127
      const breath = behavior === 'cuddle_pile'
        ? Math.sin(phaseMs / 460)
        : Math.sin(phaseMs / 480 + index)
      const gentle = (reacting && reaction.sleepPet) || (partnerReacting && partnerReaction.sleepPet)
      const pulse = gentle ? Math.sin(Math.max(0, Math.min(1, (now + 1800 - reactionEnd) / 700)) * Math.PI) * 0.055 : 0
      bounce = 1 + 0.038 * breath + pulse
    } else if (idle === 'nap') {
      const longFurnitureNap = behavior === 'nap_furniture' || Boolean(motion.furniture)
      const sleeping = longFurnitureNap ? idleMs >= 650 : (idleMs >= 650 && idleMs < 3340)
      pose = (reacting && reaction.sleepPet) ? 'sleep' : (sleeping ? 'sleep' : 'lie')
      h *= idlePoses[pose][pet.coat][3] / 127
      const pulse = reacting && reaction.sleepPet
        ? Math.sin(Math.max(0, Math.min(1, (now + 1800 - reactionEnd) / 700)) * Math.PI) * 0.055 : 0
      bounce = 1 + 0.045 * Math.sin(idleMs / 420) + pulse
    } else if (behavior === 'flee_hide') {
      pose = 'lie'
      h *= idlePoses[pose][pet.coat][3] / 127
    } else if (behavior === 'boggle' || behavior === 'tail_wag' || behavior === 'follow_tap') {
      pose = 1
    } else if (behavior === 'stash_food') {
      pose = 3
    } else if (reacting && reaction.pose !== undefined) {
      pose = reaction.pose
      if (idlePoses[pose]) h *= idlePoses[pose][pet.coat][3] / 127
    } else if (idle === 'groom' && idleMs >= 240 && idleMs < 3640) {
      // 舔爪、抹脸、放下，三轮之间留出短暂停顿。
      const stroke = (idleMs - 240) % 1120
      const washing = stroke >= 440 && stroke < 910
      const nod = washing ? Math.sin((stroke - 440) / 38) : Math.sin(stroke / 54)
      pose = washing ? 'wash' : 'lick'
      h *= 0.9
      bounce = 0.98 + 0.035 * nod
      tilt = (washing ? -0.08 : -0.035) + nod * 0.045
    } else if (idle === 'sniff' && idleMs > 400 && idleMs < 3350) {
      const sniff = (idleMs - 400) % 1450
      if (sniff < 980) {
        pose = 1
        bounce = 1 + 0.04 * Math.sin(Math.PI * sniff / 980)
        tilt = 0.035 * Math.sin(sniff / 52)
      }
    }
    const y = floorY - ((motion.elevation || 0) + arc * 42) * scale
    const crop = idlePoses[pose] && idlePoses[pose][pet.coat]
    const width = crop ? h * crop[2] / crop[3] : h * (pose === 2 ? 1.8 : 0.82)
    const order = index === state.active ? 2 : 1
    return {
      index, x, y, floorY, scale, arc, width, h, pose, tilt, right, bounce,
      walking, serving, reacting, partnerReacting, order, behavior,
      bubbleText: motion.bubble, partnerRole: motion.partnerRole,
      onFurniture: !!motion.furniture
    }
  }

  function drawPet(frame, overlays) {
    const { index, x, y, width, h, pose, right, bounce, walking, serving, reacting, partnerReacting, behavior, bubbleText } = frame
    const pet = state.rats[index]
    const lift = walking ? Math.abs(Math.sin(now / 90 + index)) * 3 : 0
    oval(x, y + (frame.arc * 42 - 3) * frame.scale, width * (0.43 - frame.arc * 0.18),
      (frame.onFurniture ? 4 : 7) * frame.scale, '#6e4c622c')
    rat(pose, x, y - lift, h, right, bounce, pet.coat, frame.tilt)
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
    } else if (partnerReacting && partnerReaction.icon !== undefined) {
      const rise = (now + 1800 - partnerReactionEnd) / 30
      overlays.push(() => icon(partnerReaction.icon, x + (x > 330 ? -32 : 32), y - h * 0.72 - rise, 24))
    }
    if (walking) return
    let hint = null
    if (bubbleText && (!frame.partnerRole || frame.partnerRole === 'initiator')) {
      hint = bubbleText
    } else if (!frame.onFurniture && !serving && pose !== 'sleep' && index === state.active) {
      hint = thought(pet)
    }
    if (reacting) hint = reaction.text
    else if (partnerReacting && partnerReaction.text) hint = partnerReaction.text
    if (hint) overlays.push(() => bubble(hint, x, y - h - 32))
  }

  function button(x, y, w, text, action, active = true) {
    raised(x, y, w, 36, 16, active ? honey : '#e8e5de', active ? '#62877836' : '#8c817939')
    label(text, x + w / 2, y + 19, 14)
    if (action) zone(x - 1, y - 4, w + 2, 44, action)
  }

  function shop(y) {
    const room = rooms[state.room]
    icon(6, 56, y + 34, 24)
    label(state.coins, 72, y + 35, 14, ink, 'left')
    const tabs = data.economy.shopTabs
    tabs.forEach((tab, index) => {
      const x = 42 + index * 78
      const active = shopCategory === tab.key
      rect(x, y + 54, 72, 30, 15, active ? '#dce9d5' : '#f5ede4',
        active ? '#78966f' : '#d6bdb0', 1.1)
      label(tab.name, x + 36, y + 70, 13)
      zone(x, y + 50, 72, 38, () => { shopCategory = tab.key })
    })
    if (shopCategory === 'toy') return toyShop(y)
    if (shopCategory === 'food') return foodShop(y)
    if (shopCategory === 'rats') return ratShop(y)
    room.furniture.forEach((id, i) => {
      const item = items[id]
      const row = y + 96 + i * 58
      const owned = id in state.owned
      const cost = model.price(state, id)
      rect(43, row, 304, 52, 14, '#f5ede4', '#d6bdb0', 1.3)
      const piece = model.pieces[id]
      if (piece.crop) {
        const [, , w, h] = piece.crop
        const scale = Math.min(54 / w, 42 / h)
        sprite(id, 78, row + 26 + h * scale / 2, w * scale)
      } else sprite(id, 78, row + (item.litter ? 40 : 44), item.litter ? 46 : 45)
      label(item.name, 110, row + 16, 14.5, ink, 'left')
      if (item.comfort) {
        const tagX = 110 + item.name.length * 14.5 + 8
        rect(tagX, row + 7, 46, 18, 9, '#e4efdb')
        label('温馨+' + item.comfort, tagX + 23, row + 16, 10.5, '#547258')
      }
      const canRest = item.tags && item.tags.includes('rest')
      let detail = (canRest ? '可供鼠鼠小睡' : '房间装饰') + ' · ' + (owned ? '已拥有' : '永久家具')
      if (item.bowl) {
        const bowl = state.bowls[item.bowl]
        const seats = '同时' + model.bowlSeats[bowl.level] + '只'
        detail = seats + ' · ' + (owned ? '余' + bowl.amount + '/' + model.bowlCaps[bowl.level] : '限购1个')
        const location = model.bowlRoom(state, id)
        if (location >= 0 && location !== state.room) {
          label('已摆在' + rooms[location].name, 110, row + 37, 11.5, '#77615b', 'left', false)
          button(250, row + 8, 86, '前往', () => switchRoom(location))
          return
        }
      } else if (item.litter) {
        const count = model.litterCount(state)
        const cap = model.litterCapacity(state)
        detail = owned ? ('容量 ' + count + '/' + cap + ' · 防乱拉') : ('限购1个 · 初始容量' + model.litterCaps[1])
        const location = model.sharedRoom(state, id)
        if (location >= 0 && location !== state.room) {
          label('已摆在' + rooms[location].name, 110, row + 37, 11.5, '#77615b', 'left', false)
          button(250, row + 8, 86, '前往', () => switchRoom(location))
          return
        }
      }
      label(detail, 110, row + 37, 11.5, '#77615b', 'left', false)
      const caption = owned ? '移动' : '购买 ' + cost
      button(250, row + 8, 86, caption, () => {
        if (cost > state.coins) return toast('开心便便还差 ' + (cost - state.coins) + ' 枚')
        if (!owned) return arrange(id, id)
        return arrange(id)
      }, owned || cost <= state.coins)
    })
    const comfort = model.roomComfort(state)
    const comfortText = comfort.giftReduce
      ? '温馨度 ' + comfort.total + ' · 产便加速 ' + comfort.giftReduce + 's'
      : '温馨度 ' + comfort.total + ' · 满 ' + data.sim.comfortGiftStep + ' 加速产便'
    label(comfortText, 48, y + 474, 12, '#547258', 'left', false)
    button(236, y + 456, 111, '去其他房间', () => { modal = 'rooms' })
  }

  function toyShop(y) {
    const totalProps = model.roomPropCount(state)
    const roomFull = totalProps >= data.sim.maxRoomProps
    data.economy.toyShopItems.forEach((typeId, index) => {
      const item = items[typeId]
      const row = y + 102 + index * 78
      rect(43, row, 304, 68, 14, '#f5ede4', '#d6bdb0', 1.3)
      sprite(typeId, 78, row + (typeId === 'ball' ? 49 : 51), typeId === 'cardboardBox' ? 48 : 44)
      label(item.name, 108, row + 21, 15, ink, 'left')
      if (item.repeatable) {
        const placed = model.roomPropCount(state, typeId)
        const extra = item.tags && item.tags.includes('cover') ? '可躲藏 · ' : '解压 · '
        label(extra + '可用' + item.durability + '次 · 已放' + placed, 108, row + 46, 11, '#77615b', 'left', false)
        const canBuy = !roomFull && state.coins >= item.price
        button(248, row + 16, 88, roomFull ? '本房已满' : '购买 ' + item.price, () => {
          if (roomFull) return toast('本房间最多同时摆放 ' + data.sim.maxRoomProps + ' 个磨牙道具')
          if (state.coins < item.price) return toast('开心便便还差 ' + (item.price - state.coins) + ' 枚')
          const nextId = model.nextPropInstanceId(state, typeId)
          arrange(nextId, nextId)
        }, canBuy)
      } else {
        const location = model.sharedRoom(state, typeId)
        if (location >= 0 && location !== state.room) {
          label('已摆在' + rooms[location].name, 108, row + 46, 11, '#77615b', 'left', false)
          button(248, row + 16, 88, '前往', () => switchRoom(location))
          return
        }
        const owned = typeId in state.owned
        label(owned ? '已摆在本房 · 玩耍涨好感' : '永久玩具 · 玩耍涨好感与健康', 108, row + 46, 11, '#77615b', 'left', false)
        button(248, row + 16, 88, owned ? '移动' : '购买 ' + item.price, () => {
          if (owned) return arrange(typeId)
          if (state.coins < item.price) return toast('开心便便还差 ' + (item.price - state.coins) + ' 枚')
          arrange(typeId, typeId)
        }, owned || state.coins >= item.price)
      }
    })
    rect(43, y + 346, 304, 72, 14, '#e9f2e1', '#b8ceb1', 1.1)
    label('磨牙棒和纸箱可在同房间/多房间重复摆放', 195, y + 371, 13, '#547258')
    label('本房已放 ' + totalProps + '/' + data.sim.maxRoomProps + ' 个 · 啃咬解压涨健康与好感', 195, y + 396, 12, '#547258', 'center', false)
  }

  function foodShop(y) {
    data.economy.foodPacks.forEach((pack, index) => {
      const row = y + 106 + index * 86
      rect(43, row, 304, 76, 14, '#f5ede4', '#d6bdb0', 1.3)
      icon(pack.icon, 80, row + 38, 42)
      label(pack.name, 112, row + 24, 16, ink, 'left')
      label(pack.amount + ' 份食物 · ' + pack.price + ' 枚', 112, row + 51, 13, '#77615b', 'left', false)
      button(249, row + 20, 87, '购买', () => {
        if (model.buyFood(state, pack.amount)) toast('买到 ' + pack.amount + ' 份食物')
        else toast('开心便便还不够')
      }, state.coins >= pack.price)
    })
    rect(43, y + 300, 304, 62, 14, '#e9f2e1', '#b8ceb1', 1.1)
    label('食盆里的余粮会自动消耗', 195, y + 323, 14, '#547258')
    label('打开食盆可以把库存装进去', 195, y + 345, 13, '#547258', 'center', false)
  }

  function ratShop(y) {
    profiles.forEach((profile, starterIndex) => {
      const row = y + 98 + starterIndex * 64
      const pet = state.rats.find(rat => rat.starter === starterIndex)
      rect(43, row, 304, 58, 14, pet ? '#e9f2e1' : '#f5ede4', '#d6bdb0', 1.3)
      portrait(profile.coatIndex, 78, row + 29, 22)
      label(profile.name, 110, row + 19, 16, ink, 'left')
      label(profile.coat + ' · ' + profile.trait, 110, row + 41, 12, '#77615b', 'left', false)
      button(245, row + 11, 91, pet ? '照顾中' : '领养 ' + model.adoptionCost, pet ? () => focusRat(pet.id) : () => {
        if (state.coins < model.adoptionCost) return toast('开心便便还差 ' + (model.adoptionCost - state.coins) + ' 枚')
        if (model.adopt(state, starterIndex)) {
          modal = null
          reaction = null
          toast('欢迎回家，' + profile.name)
        }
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
      const result = model.care(state, food ? 'addFood' : 'addWater', null, now)
      if (result.icon !== undefined) modal = null
      toast(result.text)
    }, !full && (!food || state.foodStock > 0))
    const cost = model.bowlCosts[bowl.level]
    button(234, y + 191, 107, max ? '已满级' : '升级 ' + cost + ' 枚', max ? null : () => {
      if (model.upgradeBowl(state, kind)) toast(name + '升级到 Lv.' + bowl.level)
      else toast('开心便便还不够')
    }, !max && state.coins >= cost)
  }

  function litterPanel(y) {
    const litter = state.litter || { level: 1, dirt: 0, rewards: 0 }
    const capacity = model.litterCapacity(state)
    const count = model.litterCount(state)
    const full = count >= capacity
    const max = litter.level === model.litterCaps.length - 1
    const next = max ? '已满级' : '下一级容量 ' + model.litterCaps[litter.level + 1]
    rect(43, y + 64, 304, 82, 15, '#f5ede4', '#d6bdb0', 1.3)
    sprite('litterBox', 87, y + 123, 62)
    label('Lv.' + litter.level + '   便便 ' + count + ' / ' + capacity, 136, y + 83, 16, ink, 'left')
    meter(136, y + 100, 186, Math.min(1, count / capacity), full ? '#dd6241' : '#8cb88a')
    label('金色 ' + litter.rewards + ' · 普通 ' + litter.dirt + '  ·  ' + next, 136, y + 127, 12, '#547258', 'left')
    const coinBonus = litter.rewards * data.sim.rewardCoins
    const tipText = full
      ? '已满，鼠鼠会到处乱拉哦！'
      : coinBonus > 0 ? '可领开心便便 +' + coinBonus + ' 枚' : '鼠鼠会自觉来这里上厕所'
    label(tipText, 51, y + 169, 13.5, full ? '#b53c29' : ink, 'left')
    label('拥有 ' + state.coins + ' 枚', 338, y + 169, 14, ink, 'right')
    const collectLabel = count === 0 ? '暂无便便' : (coinBonus > 0 ? '收集 (+' + coinBonus + '枚)' : '收集')
    button(49, y + 191, 174, collectLabel, () => {
      const result = model.care(state, 'collectLitter', null, now)
      if (result.collected) modal = null
      toast(result.text)
    }, count > 0)
    const cost = model.litterCosts[litter.level]
    button(234, y + 191, 107, max ? '已满级' : '升级 ' + cost + ' 枚', max ? null : () => {
      if (model.upgradeLitter(state)) toast('鼠鼠厕所升级到 Lv.' + litter.level)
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
    const pet = current()
    const coatInfo = data.coats[pet.coat] || data.coats[0]
    rat(1, 87, y + 138, 80, false, 1, pet.coat)
    label(pet.name + ' · ' + model.stage(pet) + '花枝鼠', 153, y + 84, 18, ink, 'left')
    label(coatInfo.name + ' · ' + model.traitLabel(pet) + ' · ' + model.bondStage(pet), 153, y + 114, 13, ink, 'left', false)
    const hints = [
      [2, '点鼠鼠摸摸它，点左上头像查看全家。', '点地板可呼唤亲人鼠，连续急点会吓到胆小鼠。'],
      [6, '点棕色便便打扫，点金色便便收 5 枚。', '布置家具可提升房间温馨度，加速产便哦！'],
      [0, '商店“玩具”页买磨牙棒、纸箱和彩虹球。', '睡觉时轻摸不吵醒，连点 2 下可轻轻叫醒！'],
      [5, '点底部“布置”或长按家具挪动和旋转。', '聪明鼠会藏粮躲猫猫，点中晃动尾巴有奖励。']
    ]
    hints.forEach(([pic, a, b], i) => {
      const row = y + 177 + i * 59
      icon(pic, 65, row + 6, 36)
      label(a, 91, row - 5, 12, ink, 'left')
      label(b, 91, row + 17, 12, ink, 'left', false)
    })
    label(saved ? '自动存档 · 离线最多结算 10 分钟' : '设备存储不可用，本次进度无法保存', 195, y + 428, 13)
  }

  function focusRat(ratId) {
    const index = state.rats.findIndex(pet => pet.id === ratId)
    if (index < 0) return
    state.active = index
    modal = null
    reaction = null
    toast('正在照顾 · ' + state.rats[index].name)
  }

  function rosterCard(pet, x, y, h) {
    const selected = selectedRatId === pet.id
    const alert = needsAttention(pet)
    rect(x, y, 155, h, 15, selected ? '#e4efdb' : '#fff5df',
      selected ? '#63845e' : '#dfcdb8', selected ? 2 : 1)
    portrait(pet.coat, x + 33, y + h / 2, Math.min(24, h / 2 - 4))
    label(pet.name, x + 65, y + h / 2 - 10, 15, ink, 'left')
    label(alert ? status(pet) : model.traitLabel(pet), x + 65, y + h / 2 + 11, 12,
      alert ? '#ae4136' : '#507051', 'left')
    if (pet === current()) icon(7, x + 135, y + 18, 24)
    if (alert) {
      oval(x + 133, y + h / 2 + 11, 8, 8, '#d76254')
      label('!', x + 133, y + h / 2 + 12, 12, 'white')
    }
    zone(x, y, 155, h, () => { selectedRatId = pet.id })
  }

  function rosterDetails(y, h) {
    const pet = state.rats.find(entry => entry.id === selectedRatId) || current()
    const petIndex = state.rats.indexOf(pet)
    const isCurrent = pet === current()
    const coatInfo = data.coats[pet.coat] || data.coats[0]
    const summary = model.behaviorSummary(pet)
    const activity = model.ratStatusInfo(state, petIndex, now || state.time)
    rect(36, y, 318, h, 19, '#fffefa', '#e4d3bb')
    const statsArea = Math.max(86, h - 148)
    const rowHeight = statsArea / 4
    portrait(pet.coat, 73, y + 36, 24)
    label(pet.name, 108, y + 24, 18, ink, 'left')
    const bondText = model.bondStage(pet)
    rect(166, y + 13, 72, 21, 10, '#f7e7d6')
    label(bondText, 202, y + 24, 11)
    if (pet.generation > 0) {
      rect(244, y + 13, 30, 21, 10, '#dce8f5')
      label('G' + (pet.generation + 1), 259, y + 24, 11, '#4c6582')
    }
    if (isCurrent) label('照顾中', 318, y + 24, 12, '#527051')
    label(model.stage(pet) + ' · ' + coatInfo.name + ' · ' + model.traitLabel(pet), 108, y + 48, 13, '#84695c', 'left')
    label(activity.label + ' · 精力 ' + activity.energy, 108, y + 67, 11.5,
      activity.sleeping ? '#5a6f92' : '#527051', 'left', false)
    line([[51, y + 81], [339, y + 81]], '#efe3cf', 1)
    stats.forEach(([key, name, pic, color], i) => {
      const cy = y + 85 + (i + 0.5) * rowHeight
      const danger = model.needsCare(pet, key)
      icon(pic, 64, cy, Math.min(22, rowHeight))
      label(name, 96, cy + 1, 13)
      meter(124, cy - 4, 166, pet[key] / 100, danger ? '#e98b77' : color)
      label(Math.round(pet[key]), 332, cy + 1, 13, danger ? '#ad3c2a' : ink, 'right')
    })

    const badgeTop = y + 88 + statsArea
    line([[51, badgeTop], [339, badgeTop]], '#efe3cf', 1)
    label('行为印记 · 稀有 ' + summary.discoveredRare.length + '/' + summary.totalRare +
      ' · 性格 ' + summary.discoveredTraits.length, 52, badgeTop + 14, 11, '#7a6357', 'left')
    summary.rareList.forEach((def, idx) => {
      const unlocked = pet.discovered && pet.discovered.includes(def.id)
      const bx = 50 + idx * 73
      const by = badgeTop + 26
      rect(bx, by, 68, 22, 11, unlocked ? '#f8e2ad' : '#f1ebe2', unlocked ? '#c79b47' : '#d8c8b6', 1)
      label(unlocked ? def.name : '???', bx + 34, by + 11, 10, unlocked ? '#6c491d' : '#9c8a7e')
      zone(bx, by - 2, 68, 26, () => toast(def.name + '：' + def.hint, 2800))
    })

    const caption = (isCurrent ? '继续照顾' : '切换到') + pet.name
    button(75, y + h + 12, 240, caption, () => focusRat(pet.id), true)
  }

  function roster() {
    const h = Math.min(574, height - top - bottom - 25)
    const y = top + 22 + (height - top - bottom - 22 - h) / 2
    const count = state.rats.filter(needsAttention).length
    if (!state.rats.some(pet => pet.id === selectedRatId)) {
      selectedRatId = current().id
    }
    const pageSize = 4
    const totalPages = Math.max(1, Math.ceil(state.rats.length / pageSize))
    rosterPage = Math.max(0, Math.min(totalPages - 1, rosterPage))
    const visibleRats = state.rats.slice(rosterPage * pageSize, rosterPage * pageSize + pageSize)
    const rows = Math.max(1, Math.ceil(visibleRats.length / 2))
    const cardHeight = Math.min(68, Math.max(48, (h - 376) / Math.max(2, rows)))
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
    label('在养 ' + state.rats.length + ' 只', 44, y + 57, 14, ink, 'left')
    if (totalPages > 1) {
      label((rosterPage + 1) + ' / ' + totalPages, 195, y + 57, 13, ink)
      label('‹', 162, y + 57, 18, ink)
      label('›', 228, y + 57, 18, ink)
      zone(146, y + 43, 32, 28, () => { rosterPage = (rosterPage - 1 + totalPages) % totalPages })
      zone(212, y + 43, 32, 28, () => { rosterPage = (rosterPage + 1) % totalPages })
    }
    label(count ? count + ' 只待照顾' : '大家都很好', 344, y + 57, 13, count ? '#ae4136' : '#527051', 'right')
    visibleRats.forEach((pet, i) => {
      rosterCard(pet, 36 + (i % 2) * 163, y + 76 + Math.floor(i / 2) * (cardHeight + 8), cardHeight)
    })
    rosterDetails(detailTop, y + h - detailTop - 62)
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
    const h = { shop: 514, foodBowl: 254, waterBowl: 254, litterBox: 254, info: 463, rooms: 356, unlock: 370 }[modal]
    const y = Math.max(top, (height + top - bottom - h) / 2)

    zone(26, y, 338, h, () => {})
    raised(26, y, 338, h, 25)
    label(titles[modal] || items[modal].name, 195, y + 35, 22)
    closeButton(328, y + 33)

    if (modal === 'info') info(y)
    if (modal === 'rooms') roomList(y)
    if (modal === 'shop') shop(y)
    if (items[modal] && items[modal].bowl) bowlPanel(y, modal)
    if (modal === 'litterBox') litterPanel(y)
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
    const [base, rim, thread] = rooms[state.room].rug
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

  // 预留昼夜光影渲染钩子：默认由 data.sim.enableDayNightLighting 关闭，后续开启即生效。
  function drawDayNightOverlay(timeInfo) {
    if (!data.sim.enableDayNightLighting || !timeInfo) return
    if (timeInfo.ambientTint) {
      ctx.fillStyle = timeInfo.ambientTint
      ctx.fillRect(0, 0, 390, height)
    }
    if (timeInfo.lampGlow > 0 && state.owned.lamp > 0) {
      const layout = edit ? edit.layout : model.layoutFor(state)
      const lampPos = layout.lamp
      if (lampPos) {
        const foot = project(lampPos)
        const glowX = foot.x
        const glowY = foot.y - 46 * foot.scale
        const radius = 84 * foot.scale
        const grad = ctx.createRadialGradient(glowX, glowY, 6, glowX, glowY, radius)
        grad.addColorStop(0, 'rgba(255, 224, 152, ' + (0.42 * timeInfo.lampGlow).toFixed(3) + ')')
        grad.addColorStop(1, 'rgba(255, 224, 152, 0)')
        ctx.fillStyle = grad
        ctx.fillRect(glowX - radius, glowY - radius, radius * 2, radius * 2)
      }
    }
  }

  // 按三个房间的踢脚线裁切墙面，家具、地毯和木地板使用同一透视。
  function drawRoom() {
    const roomDef = rooms[state.room]
    const room = images[roomDef.image]
    const seam = roomDef.wallSeam
    const wall = 245
    const objects = (seam - wall) * 390 / room.width
    const start = floorLine - objects
    ctx.drawImage(room, 0, 0, room.width, wall, 0, 0, 390, start + 0.6)
    ctx.drawImage(room, 0, wall, room.width, seam - wall, 0, start, 390, objects + 0.6)
    drawBoards()
    drawRug()
    const timeInfo = model.timeInfo(state)
    // 窗外斜照进来的两束光。
    const beamAlpha = data.sim.enableDayNightLighting
      ? Math.round(46 * timeInfo.sunbeamAlpha)
      : 46
    const beamColor = '#fffae4' + Math.max(0, Math.min(255, beamAlpha)).toString(16).padStart(2, '0')
    for (const x of [285, 363]) {
      polygon([groundPoint(x, 0.07), groundPoint(x + 72, 0.07),
        groundPoint(x - 76, 0.68), groundPoint(x - 157, 0.68)], beamColor)
    }
    drawDayNightOverlay(timeInfo)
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
    if (rareBanner && now < rareBanner.end) {
      const bannerY = top + 98
      raised(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b4755')
      rect(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b47', 1.5)
      label(rareBanner.text, 195, bannerY + 1, 13, '#6b471b')
    }
    if (now < messageEnd) {
      const w = Math.min(366, message.length * 14 + 34)
      const bannerOffset = rareBanner && now < rareBanner.end ? 46 : 0
      const y = modal ? height - bottom - 25 : top + 104 + bannerOffset
      rect(195 - w / 2, y - 18, w, 36, 18, '#655450ee')
      label(message, 195, y, 13, paper)
    }
  }
  return { resize, draw, hit, tap, move, release, persist }
}

if (typeof module !== 'undefined') module.exports = createGame

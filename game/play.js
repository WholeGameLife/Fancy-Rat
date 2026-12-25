'use strict'

function createGame(ctx, images, model, raw, save) {
  const state = model.restore(raw, Date.now())
  const { items, rooms, stats } = model
  const ink = '#5c4a48'
  const outline = '#957a6d'
  const paper = '#fff9ee'
  const honey = '#b9d4bd'
  const shadow = '#84625325'
  let height, top, bottom, now, dock, feet, floorLine
  let saved = true
  let lastSave = 0
  let modal = null
  let targetRoom = 0
  let motionStart = Date.now()
  let ratX = 195
  let message = ''
  let messageEnd = 0
  let reaction = null
  let reactionEnd = 0
  let zones = []
  let edit = null
  let drag = null

  function resize(screenHeight, topInset, bottomInset) {
    release(true)
    height = screenHeight
    top = topInset + 12
    bottom = bottomInset + 10
    dock = height - bottom - 86
    feet = Math.min(height * 0.743, dock - 25)
  }

  function persist() {
    lastSave = Date.now()
    saved = save(state)
  }

  function zone(x, y, w, h, fn) {
    zones.push({ x, y, w, h, fn })
  }

  function hit(x, y) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]
      if (x >= z.x && y >= z.y && x <= z.x + z.w && y <= z.y + z.h) return z.fn
    }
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
    if (!event || edit) return
    if (event.kind === 'bite') toast('咔嚓！' + items[event.id].name + ' 耐久 −1')
    if (event.kind === 'dirt') toast('地板弄脏了，扫一扫吧')
    if (event.kind === 'gift') toast('点金色便便，收下礼物吧！')
    if (event.kind === 'return') toast('欢迎回来！已结算 ' + event.seconds + ' 秒')
  }

  function care(action) {
    reaction = model.care(state, action)
    if (!reaction) return
    reactionEnd = now + 1800
    motionStart = now
    if (reaction.gift) toast('获得开心便便，点一下收集吧！')
    else messageEnd = 0
  }

  function switchRoom(index) {
    if (index >= state.unlocked) {
      modal = 'unlock'
      targetRoom = index
      return
    }
    model.enter(state, index)
    motionStart = now
    reaction = null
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

  // 坐姿、被摸、走路、进食在图集中的边界，坐标以原稿为准。
  const poses = [[154, 154, 358, 410], [757, 154, 384, 410], [53, 855, 565, 255], [740, 744, 403, 400]]
  function rat(pose, x, y, h, flip, bounce = 1) {
    const [sx, sy, sw, sh] = poses[pose]
    const scale = images.rat.width / 1248
    const w = sw * h / sh
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(flip ? -1 : 1, bounce)
    ctx.drawImage(images.rat, sx * scale, sy * scale, sw * scale, sh * scale, -w / 2, -h, w, h)
    ctx.restore()
  }

  function meter(x, y, width, ratio, color) {
    rect(x, y, width, 9, 5, '#eee7da', '#b09a8a', 1.2)
    if (ratio > 0) rect(x + 1, y + 1, (width - 2) * ratio, 7, 4, color)
  }

  function header() {
    raised(18, top + 3, 136, 47, 23)
    raised(12, top, 54, 54, 27, '#f1d2bb')
    ctx.save()
    ctx.beginPath()
    ctx.arc(39, top + 27, 25, 0, Math.PI * 2)
    ctx.clip()
    rat(0, 43, top + 68, 65, false)
    ctx.restore()
    label('奶糖', 77, top + 17, 18, ink, 'left')
    label(model.stage(state) + ' · 胆小', 76, top + 36, 12, '#806765', 'left')
    zone(10, top, 145, 56, () => { modal = 'info' })

    raised(226, top + 9, 99, 34, 17)
    icon(6, 238, top + 23, 43)
    label(state.coins, 287, top + 26, 18)
    zone(216, top, 110, 52, () => { modal = 'shop' })
    raised(337, top + 5, 41, 41, 21, '#f2d5c5')
    label('?', 357, top + 26, 24)
    zone(332, top, 52, 53, () => { modal = 'info' })

    const y = top + 66
    raised(12, y, 366, 59, 12)
    stats.forEach(([key, name, pic, color], i) => {
      const x = 51 + 72 * i
      icon(pic, x - 16, y + 18, 23)
      label(name, x + 10, y + 19, 13)
      meter(x - 28, y + 33, 55, state[key] / 100, color)
      const danger = key === 'play' ? state[key] >= 80 : state[key] < 30
      label(Math.round(state[key]), x, y + 50, 11, danger ? '#c43c25' : '#7d645b')
    })
    zone(10, y, 370, 59, () => { modal = 'info' })

    const mid = y + 93
    for (const x of [151, 239]) {
      line([[x, y + 58], [x, mid - 9]], outline, 1.5)
    }
    raised(128, mid - 18, 134, 36, 13, '#f3d4c5')
    label(rooms[state.room].name, 195, mid + 1, 17)
    for (const dir of [-1, 1]) {
      const x = 195 + dir * 48
      line([[x - dir * 3, mid - 6], [x + dir * 3, mid], [x - dir * 3, mid + 6]], ink, 2)
      zone(x - 23, mid - 20, 46, 44, () => switchRoom((state.room + dir + rooms.length) % rooms.length))
    }
    button(301, mid - 18, 76, '布置', () => arrange())
    zone(171, mid - 20, 48, 44, () => { modal = 'rooms' })
  }

  function controls() {
    const floor = state.floors[state.room]
    const actions = [
      ['food', 0, '喂食'], ['water', 1, '喂水'], ['pet', 2, '摸摸'], ['clean', 3, '清理'],
      ['cage', state.caged ? 4 : 8, state.caged ? '放风' : '回笼'], ['shop', 5, '商店']
    ]
    raised(8, dock, 374, 85, 15, '#fdf6e9ed')
    actions.forEach(([action, pic, text], i) => {
      const x = 42.5 + i * 61
      if (i) line([[x - 30, dock + 17], [x - 30, dock + 68]], '#e2d5c8', 0.8)
      icon(pic, x, dock + 30, 43)
      label(text, x, dock + 69, 15)
      if (action === 'clean' && floor.dirt) {
        rect(x + 10, dock + 1, 20, 20, 10, '#e05939', 'white', 1.5)
        label(floor.dirt, x + 20, dock + 11, 12, 'white')
      }
      zone(x - 30, dock - 2, 60, 89, () => {
        if (action === 'shop') modal = 'shop'
        else care(action)
      })
    })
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
    if (!model.commitLayout(state, edit.layout, edit.purchase)) {
      toast('家具位置重叠了，请挪开一点')
      return
    }
    edit = null
    toast('已摆好家具')
  }

  function groundY(pos) {
    return floorLine + (dock - 19 - floorLine) * pos.depth
  }

  function place(x, y) {
    const id = edit.selected
    const depth = (y - floorLine) / (dock - 19 - floorLine)
    edit.layout[id] = model.boundPosition(id, x, depth, edit.layout[id].turn)
    messageEnd = 0
  }

  function rotateSelected() {
    const { layout, selected } = edit
    const { x, depth, turn } = layout[selected]
    layout[selected] = model.boundPosition(selected, x, depth, (turn + 1) % 4)
    messageEnd = 0
  }

  function startDrag(id, x, y) {
    if (!edit) arrange(id)
    edit.selected = id
    const original = edit.layout[id]
    drag = { dx: x - original.x, dy: y - groundY(original), original }
  }

  function move(x, y) {
    if (drag) place(x - drag.dx, y - drag.dy)
  }

  function release(cancelled = false) {
    if (cancelled && drag) edit.layout[edit.selected] = drag.original
    drag = null
  }

  function sprite(id, x, y, width, view = model.pieceView(id, 0)) {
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

  function drawFurniture() {
    const layout = edit ? edit.layout : model.layoutFor(state)
    const ids = Object.keys(layout).sort((a, b) => layout[a].depth - layout[b].depth)
    if (edit) {
      rect(5, floorLine, 380, dock - 15 - floorLine, 12, '#cce1bf24', '#899c7c', 1)
      zone(0, floorLine - 8, 390, dock - floorLine, place)
      ids.splice(ids.indexOf(edit.selected), 1)
      ids.push(edit.selected)
    }
    for (const id of ids) {
      const pos = layout[id]
      const view = model.pieceView(id, pos.turn)
      const { width, crop } = view
      const h = crop ? width * crop[3] / crop[2] : width * 0.8
      const x = pos.x
      const y = groundY(pos)
      const selected = edit && id === edit.selected
      if (selected) {
        const ok = model.fits(layout, id, pos)
        rect(x - width / 2 - 3, y - h - 5, width + 6, h + 11, 9,
          ok ? '#ffffff50' : '#fa9b8950', ok ? '#678965' : '#cd5038', 2)
      }
      oval(x, y - 1, width * 0.43, 5, '#7a566229')
      sprite(id, x, y, width, view)
      const item = items[id]
      if (!edit && item && state.owned[id] < item.durability) {
        const remaining = state.owned[id] / item.durability
        meter(x - 23, y, 46, remaining, remaining < 0.3 ? '#dd6241' : '#eaa73e')
        if (!remaining) {
          rect(x - 26, y - 22, 52, 20, 10, '#a13529')
          label('待修理', x, y - 12, 12, paper)
        }
      }
      zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, (px, py) => startDrag(id, px, py))
    }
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
    ids.forEach((id, i) => {
      const x = 150 + gap * (i - (ids.length - 1) / 2)
      if (selected === id) rect(x - 25, dock + 3, 50, 35, 9, '#dce9d5', '#849c80')
      const view = model.pieceView(id, layout[id].turn)
      const { crop } = view
      const scale = crop ? Math.min(42 / crop[2], 30 / crop[3]) : 1
      sprite(id, x, dock + (crop ? 20 + crop[3] * scale / 2 : 34), crop ? crop[2] * scale : 38, view)
      zone(x - 26, dock, 52, 40, () => { edit.selected = id })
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

  function drawFloor() {
    const floor = state.floors[state.room]
    for (let i = 0; i < floor.dirt; i++) {
      const [x, y] = [[64, feet + 7], [299, feet - 38], [143, feet + 22]][i]
      oval(x, y, 23, 9, '#90501659')
      oval(x + 5, y - 5, 8, 5, '#82411f')
      oval(x - 5, y - 3, 7, 5, '#aa6136')
      oval(x + 1, y - 10, 6, 4, '#9e5228')
      zone(x - 24, y - 24, 48, 48, () => care('clean'))
    }
  }

  function drawRewards() {
    for (let i = 0; i < state.floors[state.room].rewards; i++) {
      const [x, y] = [[323, feet + 4], [86, feet - 39], [264, feet + 15]][i]
      oval(x, y + 11, 17, 5, '#76471750')
      icon(6, x, y - 9 + Math.sin(now / 240 + i) * 3, 46)
      zone(x - 28, y - 35, 56, 58, () => care('collect'))
    }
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

  function thought() {
    if (state.food < 40) return '肚子咕咕叫了…'
    if (state.water < 40) return '想喝水啦'
    if (state.caged && state.play >= 65) return '带我出去玩吧！'
    if (state.floors[state.room].dirt === 3) return '帮我扫一扫吧～'
    if (state.love < 40) return '可以摸摸我吗？'
    if (state.age < 14) return '摸摸我吧！'
    if (state.age % 24 < 5) return state.caged ? '窝里暖呼呼的～' : '吱吱～'
  }

  function drawRat() {
    const elapsed = Math.max(0, now - motionStart)
    const reacting = reaction && now < reactionEnd
    const phase = (elapsed % 20000) / 1000
    const walking = !state.caged && phase > 7 && phase < 13
    const offset = walking ? Math.sin((phase - 7) * Math.PI / 3) * 84 : 0
    ratX = 195 + offset
    const flip = walking && Math.cos((phase - 7) * Math.PI / 3) > 0
    let pose = walking ? 2 : 0
    if (reacting && reaction.pose) pose = reaction.pose
    const growth = state.age < 300 ? 1 : state.age < 1800 ? 1.08 : 1.15
    let h = Math.min(108, height * 0.139) * growth
    let y = feet
    if (state.caged) {
      const size = Math.min(231, height * 0.28)
      oval(195, y, 103, 17, '#82627928')
      icon(8, 195, y - size * 0.45, size)
      h = size * 0.48
      y -= size * 0.15
      if (state.owned.ball) icon(9, 143, y - 10, 44)
    }
    if (walking) h *= 0.55
    oval(ratX, y - 4, h * (walking ? 0.76 : 0.38), 7, '#6e4c622c')
    const bounce = walking ? Math.abs(Math.sin(now / 90)) * 3 : 0
    rat(pose, ratX, y - bounce, h, flip, 1 + Math.sin(now / 420) * 0.018)
    zone(ratX - 65, y - h, 130, h + 8, () => care('pet'))
    if (reacting && reaction.icon !== undefined) {
      const rise = (now + 1800 - reactionEnd) / 30
      icon(reaction.icon, ratX + 60, y - h * 0.72 - rise, 33)
    }
    const hint = reacting ? reaction.text : thought()
    if (hint && !walking && !modal) bubble(hint, ratX, y - h - (state.caged ? 90 : 39))
  }

  function button(x, y, w, text, action, active = true) {
    raised(x, y, w, 36, 16, active ? honey : '#e8e5de', active ? '#62877836' : '#8c817939')
    label(text, x + w / 2, y + 19, 14)
    if (action) zone(x - 1, y - 4, w + 2, 44, action)
  }

  function shop(y) {
    const room = rooms[state.room]
    icon(6, 66, y + 72, 29)
    label(state.coins, 85, y + 74, 16, ink, 'left')
    label('吸引力越高，越容易被啃', 331, y + 74, 13, ink, 'right', false)
    room.furniture.concat('ball').forEach((id, i) => {
      const item = items[id]
      const row = y + 99 + i * 78
      const owned = id in state.owned
      const cost = model.price(state, id)
      rect(43, row, 304, 69, 14, '#f5ede4', '#d6bdb0', 1.3)
      const piece = model.pieces[id]
      if (piece && piece.crop) {
        const [, , w, h] = piece.crop
        const scale = Math.min(56 / w, 48 / h)
        sprite(id, 78, row + 34 + h * scale / 2, w * scale)
      } else icon(item.icon, 78, row + 34, 51)
      label(item.name, 110, row + 22, 16, ink, 'left')
      const detail = id === 'ball' ? '笼内贪玩增长减半' :
        '吸引 ' + item.attraction + ' · 耐久 ' + (owned ? state.owned[id] + '/' : '') + item.durability
      label(detail, 110, row + 46, 12, '#77615b', 'left', false)
      const canMove = owned && piece && !cost
      const caption = cost ? (owned ? '修理 ' : '购买 ') + cost : canMove ? '移动' : '已摆放'
      button(250, row + 15, 86, caption, () => {
        if (canMove) return arrange(id)
        if (!cost) return
        if (piece && !owned && cost <= state.coins) return arrange(id, id)
        if (!model.buy(state, id)) return toast('开心便便还差 ' + (cost - state.coins) + ' 枚')
        toast(item.name + (owned ? ' 修好啦！' : ' 已摆好！'))
        modal = null
      }, canMove || (!!cost && cost <= state.coins))
    })
    button(117, y + 418, 156, '去其他房间', () => { modal = 'rooms' })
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
        toast('照顾奶糖，收集金色便便吧！')
      } else if (model.enter(state, targetRoom)) {
        switchRoom(targetRoom)
        toast('欢迎来到' + room.name + '！')
      }
    }, enough)
  }

  function info(y) {
    rat(1, 87, y + 138, 80, false)
    label('奶糖 · ' + model.stage(state) + '花枝鼠', 153, y + 84, 18, ink, 'left')
    label('胆小，摸摸时会吱吱叫', 153, y + 114, 14, ink, 'left', false)
    const hints = [
      [2, '喂食、喂水、摸摸能让奶糖开心。', '点头像或状态栏就能看这份指南。'],
      [6, '开心时会掉落金色便便，每个值 5 枚。', '点它收集，攒够就能买家具、开房间。'],
      [8, '回笼能保护家具，贪玩会慢慢升高。', '贪玩过高伤健康，记得放风和清理。'],
      [5, '拖动家具布置房间，在商店修理家具。', '点房间名选房间，奶糖会跟着你。']
    ]
    hints.forEach(([pic, a, b], i) => {
      const row = y + 177 + i * 59
      icon(pic, 67, row + 6, 37)
      label(a, 94, row - 5, 13, ink, 'left')
      label(b, 94, row + 17, 13, ink, 'left', false)
    })
    label(saved ? '自动存档 · 离线最多结算 10 分钟' : '设备存储不可用，本次进度无法保存', 195, y + 428, 13)
  }

  function dialog() {
    const titles = { shop: rooms[state.room].name + '小铺', info: '照顾指南', rooms: '我的小家', unlock: '解锁' + rooms[targetRoom].name }
    const h = { shop: 476, info: 463, rooms: 356, unlock: 370 }[modal]
    const y = Math.max(top, (height + top - bottom - h) / 2)
    ctx.fillStyle = '#443c4877'
    ctx.fillRect(0, 0, 390, height)
    zones = []
    const close = () => { modal = null }
    zone(0, 0, 390, height, close)
    zone(26, y, 338, h, () => {})
    raised(26, y, 338, h, 25)
    label(titles[modal], 195, y + 35, 22)
    raised(311, y + 16, 34, 34, 17, '#efcec4')
    for (const d of [-1, 1]) line([[322, y + 33 - 6 * d], [334, y + 33 + 6 * d]], ink, 1.8)
    zone(303, y + 8, 50, 50, close)
    if (modal === 'info') info(y)
    if (modal === 'rooms') roomList(y)
    if (modal === 'shop') shop(y)
    if (modal === 'unlock') unlock(y)
  }

  // 保持家具的原始宽高比，只让留白墙面和地板适应竖屏。
  function drawRoom() {
    const room = images[rooms[state.room].image]
    const seam = state.room === 2 ? 900 : 850
    const wall = 245
    const objects = (seam - wall) * 390 / room.width
    floorLine = Math.round(height * 0.54)
    const start = floorLine - objects
    ctx.drawImage(room, 0, 0, room.width, wall, 0, 0, 390, start + 0.6)
    ctx.drawImage(room, 0, wall, room.width, seam - wall, 0, start, 390, objects + 0.6)
    ctx.drawImage(room, 0, seam, room.width, room.height - seam,
      0, floorLine, 390, height - floorLine)
  }

  function draw(time) {
    now = time
    tick()
    if (now - lastSave > 5000) persist()
    zones = []
    drawRoom()
    drawFurniture()
    if (edit) {
      editorControls()
    } else {
      drawFloor()
      drawRat()
      drawRewards()
      header()
      controls()
      if (modal) dialog()
    }
    if (now < messageEnd) {
      const w = message.length * 15 + 36
      const y = modal ? height - bottom - 25 : top + 208
      rect(195 - w / 2, y - 18, w, 36, 18, '#655450ee')
      label(message, 195, y, 14, paper)
    }
  }
  return { resize, draw, hit, tap, move, release, persist }
}

if (typeof module !== 'undefined') module.exports = createGame

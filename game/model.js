'use strict'

function createModel() {
  const rooms = [
    { name: '客厅', image: 'living', price: 0, decor: ['tree', 'stool'], furniture: ['sofa', 'plant', 'tea', 'foodBowl', 'waterBowl'] },
    { name: '厨房', image: 'kitchen', price: 40, decor: ['sink', 'basket'], furniture: ['stove', 'apple', 'flowers', 'foodBowl', 'waterBowl'] },
    { name: '卧室', image: 'bedroom', price: 75, decor: ['nightstand', 'bookcase'], furniture: ['bed', 'lamp', 'pillow', 'foodBowl', 'waterBowl'] }
  ]
  const items = {
    sofa:    { name: '青叶沙发', icon: 4, attraction: 4, durability: 12 },
    plant:   { name: '圆叶盆栽', icon: 10, price: 12, attraction: 6, durability: 6 },
    tea:     { name: '午后茶几', icon: 11, price: 20, attraction: 3, durability: 14 },
    stove:   { name: '奶油灶台', icon: 4, attraction: 2, durability: 15 },
    apple:   { name: '苹果篮子', icon: 12, price: 15, attraction: 8, durability: 6 },
    flowers: { name: '春日花瓶', icon: 15, price: 24, attraction: 3, durability: 10 },
    bed:     { name: '拼布小床', icon: 4, attraction: 5, durability: 12 },
    lamp:    { name: '小花夜灯', icon: 13, price: 22, attraction: 2, durability: 10 },
    pillow:  { name: '星星软垫', icon: 14, price: 18, attraction: 7, durability: 8 },
    foodBowl:  { name: '食盆', bowl: 'food', icon: 0, price: 8, attraction: 0, durability: 20 },
    waterBowl: { name: '水盆', bowl: 'water', icon: 1, price: 8, attraction: 0, durability: 20 },
    ball:    { name: '彩虹球', icon: 9, price: 16, durability: 1 }
  }
  // x 使用 390 宽的游戏坐标，depth 表示从墙脚到地板前缘的相对距离。
  const pieces = {
    sofa:       { crop: [10, 116, 425, 235], width: 184, x: 177, depth: 0.22 },
    tree:       { crop: [475, 10, 308, 400], width: 102, x: 56, depth: 0.09 },
    stool:      { crop: [916, 65, 255, 326], width: 51, x: 309, depth: 0.28 },
    stove:      { crop: [78, 419, 268, 395], width: 90, x: 78, depth: 0.17 },
    sink:       { crop: [418, 445, 411, 360], width: 184, x: 221, depth: 0.17 },
    basket:     { crop: [903, 430, 263, 376], width: 57, x: 352, depth: 0.31 },
    bed:        { crop: [12, 906, 400, 317], width: 190, x: 105, depth: 0.24 },
    nightstand: { crop: [500, 862, 248, 361], width: 66, x: 234, depth: 0.17 },
    bookcase:   { crop: [899, 837, 275, 387], width: 97, x: 333, depth: 0.08 },
    plant:      { width: 102, x: 334, depth: 0.32 },
    tea:        { width: 116, x: 84, depth: 0.4 },
    apple:      { width: 76, x: 51, depth: 0.34 },
    flowers:    { width: 74, x: 330, depth: 0.36 },
    lamp:       { width: 100, x: 325, depth: 0.37 },
    pillow:     { width: 90, x: 65, depth: 0.41 },
    foodBowl:   { width: 44, x: 65, depth: 0.91 },
    waterBowl:  { width: 44, x: 310, depth: 0.91 }
  }
  const decorNames = {
    tree: '落地绿植', stool: '阅读边几', sink: '薄荷水槽', basket: '蔬菜筐',
    nightstand: '床头柜', bookcase: '木书架'
  }

  // 侧面和背面图集的裁切框。宽度按各视图的实际轮廓与正面素材对齐。
  const views = {
    sofa:       { side: [136, 43, 240, 209],   sideWidth: 126, back: [78, 52, 338, 212] },
    tree:       { side: [515, 10, 203, 240],   sideWidth: 106, back: [497, 10, 254, 263] },
    stool:      { side: [914, 25, 178, 225],   sideWidth: 51,  back: [903, 30, 209, 242] },
    stove:      { side: [152, 259, 192, 256],  sideWidth: 98,  back: [137, 277, 213, 292] },
    sink:       { side: [506, 261, 220, 253],  sideWidth: 141, back: [467, 288, 316, 274] },
    basket:     { side: [906, 260, 168, 250],  sideWidth: 56,  back: [901, 284, 209, 280] },
    bed:        { side: [81, 532, 317, 232],   sideWidth: 208, back: [89, 600, 312, 225] },
    nightstand: { side: [533, 525, 180, 238],  sideWidth: 71,  back: [526, 579, 202, 251] },
    bookcase:   { side: [910, 518, 183, 245],  sideWidth: 92,  back: [875, 574, 248, 258] },
    plant:      { side: [155, 776, 171, 199],  sideWidth: 74,  back: [142, 834, 190, 183], backWidth: 85 },
    tea:        { side: [499, 813, 230, 141],  sideWidth: 92,  back: [503, 861, 245, 146], backWidth: 92 },
    apple:      { side: [904, 788, 172, 180],  sideWidth: 49,  back: [914, 841, 182, 174], backWidth: 52 },
    lamp:       { side: [164, 985, 138, 248],  sideWidth: 48,  back: [183, 1028, 117, 208], backWidth: 48 },
    pillow:     { side: [511, 1016, 185, 197], sideWidth: 52,  back: [536, 1066, 178, 153], backWidth: 63 },
    flowers:    { side: [889, 984, 180, 245],  sideWidth: 44,  back: [920, 1030, 162, 205], backWidth: 46 }
  }

  // 0 正面、1 朝左、2 背面、3 朝右。两侧共用一张图，朝右时水平翻转。
  function pieceView(id, turn) {
    const piece = pieces[id]
    const view = views[id]
    turn = Number.isInteger(turn) ? ((turn % 4) + 4) % 4 : 0
    if (!view) return { width: piece.width, turn, angle: turn * Math.PI / 2 }
    if (turn === 1 || turn === 3) {
      return { sheet: 'side', crop: view.side, width: view.sideWidth, flip: turn === 3, turn, angle: turn === 1 ? -Math.PI / 2 : Math.PI / 2 }
    }
    if (turn === 2) return { sheet: 'back', crop: view.back, width: view.backWidth || piece.width, turn, angle: Math.PI }
    return { sheet: 'pieces', crop: piece.crop, width: piece.width, turn, angle: 0 }
  }

  // 每种盆全家共用一个，位置随购买时确认的房间布局保存。
  function bowlRoom(state, id) {
    if (!(id in state.owned)) return -1
    return state.floors.findIndex(floor => floor.layout && floor.layout[id])
  }

  function roomPieces(state, index = state.room) {
    const room = rooms[index]
    return room.decor.concat(room.furniture.filter(id =>
      items[id].bowl ? bowlRoom(state, id) === index : id in state.owned))
  }

  function boundPosition(id, x, depth, turn = 0) {
    if (!Number.isInteger(turn) || turn < 0 || turn > 3) turn = 0
    const margin = pieceView(id, turn).width / 2 + 5
    return { x: Math.max(margin, Math.min(390 - margin, x)), depth: Math.max(0, Math.min(depth, 1)), turn }
  }

  // 比较家具落地的占地范围。允许前排挡住后排的一部分。
  function fits(layout, id, pos) {
    const width = pieceView(id, pos.turn).width
    return Object.keys(layout).every(other => {
      if (other === id) return true
      const point = layout[other]
      return Math.abs(point.depth - pos.depth) >= 0.14 ||
        Math.abs(point.x - pos.x) >= (width + pieceView(other, point.turn).width) * 0.66 / 2
    })
  }

  function suggest(layout, id, preferred) {
    const piece = pieces[id]
    const initial = preferred || boundPosition(id, piece.x, piece.depth)
    if (fits(layout, id, initial)) return initial
    let nearest = initial
    let distance = Infinity
    for (let row = 0; row <= 10; row++) {
      for (let x = 5; x < 390; x += 10) {
        const point = boundPosition(id, x, row / 10, initial.turn)
        const gap = Math.hypot(point.x - initial.x, (point.depth - initial.depth) * 390)
        if (gap < distance && fits(layout, id, point)) {
          nearest = point
          distance = gap
        }
      }
    }
    return nearest
  }

  function layoutFor(state) {
    const stored = state.floors[state.room].layout || {}
    const layout = {}
    for (const id of roomPieces(state)) {
      const pos = stored[id]
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.depth)) {
        layout[id] = boundPosition(id, pos.x, pos.depth, pos.turn)
      } else {
        layout[id] = suggest(layout, id)
      }
    }
    return layout
  }

  // 整套沿用旧默认摆法的房间可切换到新布局。玩家挪过的家具和盆优先保留原位。
  const oldPositions = {
    tree: [47, 0], stool: [210, 0.02], sofa: [119, 0.02], plant: [330, 0.14], tea: [85, 0.45],
    sink: [272, 0], basket: [360, 0.05], stove: [111, 0], apple: [47, 0.24], flowers: [338, 0.35],
    nightstand: [172, 0], bookcase: [236, 0], bed: [77, 0.03], lamp: [331, 0.11], pillow: [65, 0.45]
  }

  function restoreLayout(state, index) {
    const floor = state.floors[index]
    if (!floor.layout) return
    const ids = roomPieces(state, index)
    const useDefaults = ids.every(id => {
      const pos = floor.layout[id]
      const old = oldPositions[id]
      return !old || !pos || (!pos.turn && pos.x === old[0] && pos.depth === old[1])
    })
    const layout = {}
    const priority = id => !oldPositions[id] ? 0 : items[id] ? 1 : 2
    ids.sort((a, b) => priority(a) - priority(b))
    for (const id of ids) {
      const pos = useDefaults && oldPositions[id] ? pieces[id] : floor.layout[id]
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.depth)) continue
      layout[id] = suggest(layout, id, boundPosition(id, pos.x, pos.depth, pos.turn))
    }
    floor.layout = layout
  }

  function commitLayout(state, layout, purchase, time = state.time) {
    const ids = roomPieces(state)
    if (purchase) {
      if (purchase in state.owned || !rooms[state.room].furniture.includes(purchase)) return false
      ids.push(purchase)
    }
    const checked = {}
    for (const id of ids) {
      const pos = layout[id]
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.depth)) return false
      const point = boundPosition(id, pos.x, pos.depth, pos.turn)
      if (!fits(checked, id, point)) return false
      checked[id] = point
    }
    if (purchase && !payForItem(state, purchase)) return false
    state.floors[state.room].layout = checked
    state.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (route && route.rest) {
        const { id, pos } = route.rest
        const next = checked[id]
        if (!next || next.x !== pos.x || next.depth !== pos.depth || next.turn !== pos.turn) {
          journeys.delete(pet)
        }
        return
      }
      if (!route || !route.kind) return
      const pos = checked[route.kind + 'Bowl']
      if (pos.x === route.bowl.x && pos.depth === route.bowl.depth) return
      walk(state, index, time, route.used ? null : route.kind, pos, route.seat)
    })
    return true
  }

  const stats = [
    ['food', '饱食', 0, '#edc68b'], ['water', '饮水', 1, '#9fc6d5'],
    ['love', '好感', 7, '#e7a9a6'], ['health', '健康', -1, '#a3c3a0']
  ]
  const bowlCaps = [0, 12, 24, 40]
  const bowlSeats = [0, 2, 3, 4]
  const bowlCosts = [0, 30, 60, 100]
  const clamp = value => Math.max(0, Math.min(100, value))

  const profiles = [
    { name: '奶糖', coat: '奶白', trait: '胆小', tint: '#f7decb' },
    { name: '金豆', coat: '金黄', trait: '勇敢', tint: '#ffe5a8' },
    { name: '墨墨', coat: '黑白', trait: '聪明', tint: '#dbe5f1' },
    { name: '可可', coat: '暹罗', trait: '亲人', tint: '#f5d4d3' }
  ]
  const adoptionCost = 20

  function newRat(kind) {
    return {
      kind, age: 0, food: 72, water: 82, love: 55, health: 95,
      giftTimer: 0, petTimer: 0, foodTimer: 0, waterTimer: 0
    }
  }

  function fresh(now) {
    return {
      version: 3, time: now, room: 0, unlocked: 1, coins: 30, outside: 0,
      rats: [newRat(0)], active: 0,
      floors: rooms.map(() => ({ dirt: 0, rewards: 0 })), owned: { sofa: 12 },
      foodStock: 0, bowls: { food: { level: 1, amount: 0 }, water: { level: 1, amount: 0 } }
    }
  }

  function adopt(state, kind) {
    if (!Number.isInteger(kind) || !profiles[kind] || state.coins < adoptionCost ||
        state.rats.some(pet => pet.kind === kind)) return false
    state.coins -= adoptionCost
    state.rats.push(newRat(kind))
    state.active = state.rats.length - 1
    return true
  }

  function validRat(pet) {
    return pet && Number.isInteger(pet.kind) && profiles[pet.kind] &&
      ['age', 'petTimer', 'giftTimer', 'foodTimer', 'waterTimer'].every(key => Number.isSafeInteger(pet[key]) && pet[key] >= 0) &&
      stats.every(([key]) => Number.isFinite(pet[key]) && clamp(pet[key]) === pet[key]) &&
      !('caged' in pet) && !('play' in pet)
  }

  function restore(raw, now) {
    if (!raw) return fresh(now)
    try {
      const saved = JSON.parse(raw)
      // 沿用原存储键，把旧版单鼠属性移入奶糖的档案，房间与家具留在家庭存档中。
      if (saved.version === 1) {
        const first = newRat(0)
        for (const key of Object.keys(first)) {
          if (key === 'kind') continue
          if (key in saved) first[key] = saved[key]
          delete saved[key]
        }
        saved.rats = [first]
        saved.active = 0
        saved.version = 2
      }
      if (saved.version === 2) {
        if (!Array.isArray(saved.rats)) {
          const first = newRat(0)
          for (const key of Object.keys(first)) {
            if (key === 'kind') continue
            if (key in saved) first[key] = saved[key]
            delete saved[key]
          }
          saved.rats = [first]
          saved.active = 0
        }
        saved.rats.forEach(pet => { delete pet.caged; delete pet.play })
        saved.version = 3
        saved.foodStock = 0
        saved.bowls = { food: { level: 1, amount: 0 }, water: { level: 1, amount: 0 } }
      }
      if (Array.isArray(saved.rats)) {
        for (const pet of saved.rats) {
          if (pet.foodTimer === undefined) pet.foodTimer = 0
          if (pet.waterTimer === undefined) pet.waterTimer = 0
        }
      }
      const current = saved.version === 3 && Number.isFinite(saved.time) &&
        ['coins', 'room', 'unlocked', 'outside', 'active', 'foodStock'].every(
          key => Number.isSafeInteger(saved[key]) && saved[key] >= 0) &&
        Array.isArray(saved.rats) && saved.active < saved.rats.length && saved.rats.every(validRat) &&
        saved.rats.every(pet => !('caged' in pet) && !('play' in pet)) &&
        saved.bowls && ['food', 'water'].every(key => saved.bowls[key] &&
          Number.isInteger(saved.bowls[key].level) && saved.bowls[key].level >= 1 && saved.bowls[key].level < bowlCaps.length &&
          Number.isInteger(saved.bowls[key].amount) && saved.bowls[key].amount >= 0 && saved.bowls[key].amount <= bowlCaps[saved.bowls[key].level]) &&
        new Set(saved.rats.map(pet => pet.kind)).size === saved.rats.length &&
        saved.room < saved.unlocked && saved.unlocked <= rooms.length &&
        Array.isArray(saved.floors) && saved.floors.length === rooms.length && saved.floors.every(f =>
          Number.isInteger(f.dirt) && f.dirt >= 0 && f.dirt <= 3 && Number.isInteger(f.rewards) && f.rewards >= 0 && f.rewards <= 3) &&
        Object.keys(saved.owned).every(id => items[id] && Number.isInteger(saved.owned[id]) && saved.owned[id] >= 0 && saved.owned[id] <= items[id].durability) &&
        rooms.slice(0, saved.unlocked).every(room => room.furniture[0] in saved.owned)
      if (current) {
        for (let index = 0; index < saved.unlocked; index++) restoreLayout(saved, index)
        return saved
      }
    } catch (e) {
      console.warn('无法读取旧存档', e)
    }
    return fresh(now)
  }

  function needsCare(pet, key) {
    return pet[key] < (key === 'health' ? 30 : 40)
  }

  function happy(s, pet = s.rats[s.active]) {
    return s.floors[s.room].dirt < 3 && !stats.some(([key]) => needsCare(pet, key))
  }

  function gift(s, pet) {
    const floor = s.floors[s.room]
    if (!happy(s, pet) || pet.giftTimer || floor.rewards >= 3) return false
    floor.rewards++
    pet.giftTimer = 15
    return true
  }


  function nibble(s, random) {
    const candidates = rooms[s.room].furniture.filter(id => s.owned[id] > 0)
    let n = random() * candidates.reduce((sum, id) => sum + items[id].attraction, 0)
    for (const id of candidates) {
      n -= items[id].attraction
      if (n < 0) {
        s.owned[id]--
        return id
      }
    }
  }

  // 路线只在运行时使用。用地板深度而非屏幕像素，切换屏幕尺寸时仍对准盆。
  const journeys = new WeakMap()
  const napSchedule = new WeakMap()
  const supplies = ['food', 'water']
  const needDecaySeconds = 30
  const mealThreshold = 82
  const mealCooldown = 60
  const portionRestore = 20

  const idleActions = ['groom', 'nap', 'sniff', 'groom', 'stand', 'nap', 'sniff']

  function home(s, index, time) {
    const count = s.rats.length
    const center = 195 + (index - (count - 1) / 2) * (count === 2 ? 148 : count === 3 ? 106 : 80)
    const localTime = time + index * 4700
    const phase = localTime % 16000 / 1000
    const progress = Math.min(1, (phase % 8) / 4)
    const stride = Math.sin(Math.PI * progress) * (phase < 8 ? 1 : -1)
    const offset = (count === 1 ? 110 : 32) * stride
    const depth = count === 1 ? 0.58 : [0.69, 0.49, 0.75, 0.55][index]
    return {
      x: center + offset, depth: depth + stride * (count === 1 ? 0.18 : 0.09),
      walking: progress < 1, right: (phase < 8) === (progress < 0.5),
      idle: progress === 1 ? idleActions[(Math.floor(localTime / 8000) + index * 2) % idleActions.length] : null,
      idleMs: localTime % 8000 - 4000
    }
  }

  // 各朝向的落点以家具底部中心为原点，单位与家具绘制宽度一致。
  const cushions = {
    sofa: [[-9, 40], [-22, 56], null, [22, 56]],
    bed: [[0, 60], [-15, 64], [0, 109], [15, 64]]
  }

  function restMotion(route, time) {
    const { rest, to, arrival } = route
    const elapsed = time - arrival
    const remaining = rest.end - time
    const goingUp = elapsed < 1000
    const jumping = goingUp || remaining <= 1000
    const t = Math.max(0, Math.min(1, (goingUp ? elapsed - 220 : remaining - 160) / 620))
    const arc = 4 * t * (1 - t)
    return {
      x: to.x + (rest.x - to.x) * t,
      depth: t === 1 ? rest.pos.depth : to.depth + (rest.pos.depth - to.depth) * t,
      right: goingUp ? rest.x > to.x : rest.x < to.x,
      tilt: arc * (goingUp ? 0.48 - 0.65 * t : 0.65 * t - 0.48),
      furniture: rest.id, elevation: rest.height * t, arc, jumping,
      idle: jumping ? null : 'nap', idleMs: (elapsed - 1000) / 2
    }
  }

  function ratMotion(s, index, time) {
    const route = journeys.get(s.rats[index])
    if (!route || route.room !== s.room) return home(s, index, time)
    const { from, start, arrival, kind, rest } = route
    if (rest && time >= arrival) return restMotion(route, time)
    const to = kind || rest ? route.to : home(s, index, arrival)
    const t = Math.max(0, Math.min(1, (time - start) / (arrival - start)))
    return {
      x: from.x + (to.x - from.x) * t,
      depth: from.depth + (to.depth - from.depth) * t,
      walking: t < 1, right: t < 1 ? to.x > from.x : to.right,
      serving: t === 1 ? kind : null
    }
  }

  // 贴墙时各座位的横向偏移和所在排，横向正值指向房间中央。
  const wallSeats = {
    food: [[29, 0], [-10, 1], [79, 0], [43, 1]],
    water: [[46, 0], [-10, 1], [28, 2], [67, 1]]
  }

  function seatPosition(pos, kind, seat) {
    // 优先分坐两侧，靠墙时沿盆边错开。喝水用侧身姿势，身体更长、所需行距更小。
    const dir = pos.x > 195 ? -1 : 1
    const water = kind === 'water'
    const offset = water ? 46 : 29
    const margin = water ? 33 : 28
    const nearWall = Math.min(pos.x, 390 - pos.x) < offset + margin
    const [dx, row] = nearWall ? wallSeats[kind][seat] : [seat % 2 ? -offset : offset, Math.floor(seat / 2)]
    const spacing = water ? 0.085 : 0.125
    const depth = pos.depth + row * (pos.depth > 0.5 ? -spacing : spacing)
    const x = Math.max(margin, Math.min(390 - margin, pos.x + dir * dx))
    return { x, depth, right: dx <= 0 ? dir > 0 : dir < 0 }
  }

  function walkTo(s, index, time, to) {
    const from = ratMotion(s, index, time)
    const distance = Math.hypot(to.x - from.x, (to.depth - from.depth) * 390)
    const arrival = time + Math.max(1, Math.ceil(distance / 115)) * 1000
    const route = { room: s.room, from, to, start: time, arrival }
    journeys.set(s.rats[index], route)
    return route
  }

  function walk(s, index, time, kind, bowl, seat) {
    const to = kind ? seatPosition(bowl, kind, seat) : home(s, index, time)
    const route = walkTo(s, index, time, to)
    return Object.assign(route, { kind, bowl, seat })
  }

  function wantsMeal(s, pet, layout) {
    return supplies.some(kind => layout[kind + 'Bowl'] && s.bowls[kind].amount &&
      !pet[kind + 'Timer'] && pet[kind] <= mealThreshold)
  }

  function planNap(s, time, layout) {
    const id = rooms[s.room].furniture[0]
    const pos = layout[id]
    if (!pos || !s.owned[id] || !cushions[id]) return
    const spot = cushions[id][pos.turn]
    if (!spot) return
    let schedule = napSchedule.get(s)
    if (!schedule) {
      schedule = { next: time + 3000, index: 0 }
      napSchedule.set(s, schedule)
    }
    if (time < schedule.next) return
    for (let i = 0; i < s.rats.length; i++) {
      const index = (schedule.index + i) % s.rats.length
      const pet = s.rats[index]
      if (journeys.has(pet) || wantsMeal(s, pet, layout)) continue
      const x = pos.x + spot[0]
      let side = x > 195 ? -1 : 1
      if (pos.turn === 1 && x >= 84) side = -1
      if (pos.turn === 3 && x <= 306) side = 1
      const base = { x: x + side * 48, depth: Math.min(1, pos.depth + 0.09) }
      const route = walkTo(s, index, time, base)
      route.rest = { id, pos, x, height: spot[1], end: route.arrival + 10000 }
      schedule.next = route.rest.end + 14000
      schedule.index = index + 1
      break
    }
  }

  function advanceMeals(s, time, layout) {
    // 在途鼠鼠预留一份，到达并取用后仍占座到动画结束。
    const occupied = { food: new Set(), water: new Set() }
    const available = { food: s.bowls.food.amount, water: s.bowls.water.amount }
    const leaving = new Set()
    s.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (!route) return
      const { kind, arrival, bowl, seat } = route
      if (route.rest) {
        const rest = route.rest
        const interrupted = !s.owned[rest.id] || wantsMeal(s, pet, layout)
        if (interrupted && time >= arrival) {
          rest.end = Math.min(rest.end, Math.max(time, arrival + 1000) + 1000)
        }
        if (time >= rest.end || (interrupted && time < arrival)) leaving.add(index)
        return
      }
      if (!kind) {
        if (time >= arrival) journeys.delete(pet)
        return
      }
      const pos = layout[kind + 'Bowl']
      if (!pos || (!route.used && !available[kind]) || (route.used && time >= arrival + 2000)) {
        walk(s, index, time, null)
        return
      }
      occupied[kind].add(seat)
      if (route.used) return
      available[kind]--
      if (pos.x !== bowl.x || pos.depth !== bowl.depth) {
        walk(s, index, time, kind, pos, seat)
      } else if (time >= arrival + 1000) {
        s.bowls[kind].amount--
        pet[kind] = clamp(pet[kind] + portionRestore)
        pet[kind + 'Timer'] = mealCooldown
        route.used = true
      }
    })

    // 两个盆独立分配座位，同一只鼠鼠优先满足数值最低的需求。
    const requests = []
    for (const kind of supplies) {
      if (!layout[kind + 'Bowl'] || !available[kind]) continue
      s.rats.forEach((pet, index) => {
        if ((!journeys.has(pet) || leaving.has(index)) && !pet[kind + 'Timer'] && pet[kind] <= mealThreshold) {
          requests.push({ index, kind, value: pet[kind] })
        }
      })
    }
    requests.sort((a, b) => a.value - b.value)
    const groups = { food: [], water: [] }
    for (const { index, kind } of requests) {
      const seats = occupied[kind]
      if (!available[kind] || seats.size >= bowlSeats[s.bowls[kind].level]) continue
      if (journeys.has(s.rats[index]) && !leaving.has(index)) continue
      leaving.delete(index)
      let seat = 0
      while (seats.has(seat)) seat++
      groups[kind].push(walk(s, index, time, kind, layout[kind + 'Bowl'], seat))
      seats.add(seat)
      available[kind]--
    }
    // 从落地点直接去盆边，没分到座位才回到活动区。
    for (const index of leaving) walk(s, index, time, null)
    // 同批出发的鼠鼠一起开饭，避免近处的鼠鼠在同伴到达前就离开。
    for (const routes of Object.values(groups)) {
      if (routes.length < 2) continue
      const arrival = Math.max(...routes.map(route => route.arrival))
      for (const route of routes) route.arrival = arrival
    }
  }

  function advanceRat(s, pet) {
    pet.age++
    pet.petTimer = Math.max(0, pet.petTimer - 1)
    pet.giftTimer = Math.max(0, pet.giftTimer - 1)
    pet.foodTimer = Math.max(0, pet.foodTimer - 1)
    pet.waterTimer = Math.max(0, pet.waterTimer - 1)
    if (pet.age % needDecaySeconds === 0) {
      pet.food = clamp(pet.food - 1)
      pet.water = clamp(pet.water - 1.2)
    }
    if (pet.age % 5 === 0) {
      if (pet.food < 20 || pet.water < 20 || s.floors[s.room].dirt >= 3) {
        pet.health = Math.max(1, pet.health - 1)
        pet.love = clamp(pet.love - 0.4)
      } else if (pet.food >= 40 && pet.water >= 40) {
        pet.health = clamp(pet.health + 1)
      }
    }
  }

  // 每只鼠鼠独立成长，房间按有鼠鼠放风的总时长结算脏污和啃咬。
  function advance(s, now, random = Math.random) {
    const elapsed = Math.floor((now - s.time) / 1000)
    if (elapsed < 0) {
      s.time = now
      napSchedule.delete(s)
      s.rats.forEach(pet => journeys.delete(pet))
    }
    if (elapsed <= 0) return
    const seconds = Math.min(elapsed, 600)
    const start = s.time
    s.time += elapsed * 1000
    const floor = s.floors[s.room]
    const layout = layoutFor(s)
    const roaming = true
    let event
    for (let i = 0; i < seconds; i++) {
      const time = start + (i + 1) * 1000
      advanceMeals(s, time, layout)
      planNap(s, time, layout)
      for (const pet of s.rats) advanceRat(s, pet)
      if (roaming) {
        s.outside++
        if (s.outside % 35 === 0 && floor.dirt < 3) {
          floor.dirt++
          event = { kind: 'dirt' }
        }
        if (s.outside % 48 === 0) {
          const id = nibble(s, random)
          if (id) event = { kind: 'bite', id }
        }
      }
      for (const pet of s.rats) {
        if (pet.age % 25 === 0 && gift(s, pet)) event = { kind: 'gift' }
      }
    }
    if (elapsed > seconds) s.rats.forEach(pet => journeys.delete(pet))
    return seconds > 30 ? { kind: 'return', seconds } : event
  }

  function care(s, action) {
    const floor = s.floors[s.room]
    const pet = s.rats[s.active]
    if (action === 'collect') {
      if (!floor.rewards) return
      floor.rewards--
      s.coins += 5
      return { text: '开心便便 +5', icon: 6 }
    }
    let effect
    if (action === 'addFood' || action === 'addWater') {
      const food = action === 'addFood'
      const id = food ? 'foodBowl' : 'waterBowl'
      const item = items[id]
      if (bowlRoom(s, id) !== s.room) return { text: '请先在房间里摆放' + item.name }
      const bowl = s.bowls[item.bowl]
      const space = bowlCaps[bowl.level] - bowl.amount
      if (!space) return { text: item.name + '已经满啦' }
      const amount = food ? Math.min(space, s.foodStock) : space
      if (!amount) return { text: '先购买食物吧' }
      if (food) s.foodStock -= amount
      bowl.amount += amount
      effect = { text: food ? '添加了 ' + amount + ' 份食物' : '水盆已加满清水', icon: item.icon }
    } else if (action === 'pet') {
      if (pet.petTimer) return { text: '吱吱，再摸一下～', pose: 1, icon: 7 }
      pet.petTimer = 4
      pet.love = clamp(pet.love + 8)
      effect = { text: '吱吱～ 好舒服', pose: 1, icon: 7 }
    } else if (action === 'clean') {
      if (!floor.dirt) return { text: '地板亮晶晶！' }
      floor.dirt = 0
      for (const rat of s.rats) rat.health = clamp(rat.health + 5)
      effect = { text: '打扫干净啦！', icon: 3 }
    } else return
    if (pet.food >= 40 && pet.water >= 40) pet.health = clamp(pet.health + 2)
    effect.gift = gift(s, pet)
    return effect
  }


  function enter(s, index) {
    const room = rooms[index]
    if (!room || index > s.unlocked) return false
    if (index === s.unlocked) {
      if (s.coins < room.price) return false
      s.coins -= room.price
      s.unlocked++
      const base = room.furniture[0]
      s.owned[base] = items[base].durability
    }
    if (s.room !== index) {
      s.rats.forEach(pet => journeys.delete(pet))
      napSchedule.delete(s)
    }
    s.room = index
    return true
  }

  function price(s, id) {
    const item = items[id]
    if (!(id in s.owned)) return item.price
    if (s.owned[id] === item.durability) return 0
    return Math.ceil((item.durability - s.owned[id]) / 2)
  }

  function buy(s, id) {
    if (id !== 'ball' && !rooms[s.room].furniture.includes(id)) return false
    if (items[id].bowl && !(id in s.owned)) return false
    return payForItem(s, id)
  }

  function payForItem(s, id) {
    const cost = price(s, id)
    if (!cost || cost > s.coins) return false
    s.coins -= cost
    s.owned[id] = items[id].durability
    return true
  }

  function buyFood(s, amount = 12) {
    const cost = Math.ceil(amount / 4)
    if (s.coins < cost) return false
    s.coins -= cost
    s.foodStock += amount
    return true
  }

  function upgradeBowl(s, kind) {
    if (bowlRoom(s, kind + 'Bowl') !== s.room) return false
    const bowl = s.bowls[kind]
    if (!bowl || bowl.level >= bowlCaps.length - 1) return false
    const cost = bowlCosts[bowl.level]
    if (s.coins < cost) return false
    s.coins -= cost
    bowl.level++
    return true
  }

  function stage(s) {
    if (s.age >= 1800) return '成年'
    if (s.age >= 300) return '少年'
    return '幼年'
  }

  return {
    rooms, items, stats, profiles, adoptionCost, adopt, needsCare, bowlCaps, bowlSeats, bowlCosts, buyFood, upgradeBowl,
    restore, happy, advance, ratMotion, care, enter, price, buy, stage,
    pieces, pieceView, decorNames, boundPosition, fits, suggest, layoutFor, commitLayout, bowlRoom
  }
}

if (typeof module !== 'undefined') module.exports = createModel

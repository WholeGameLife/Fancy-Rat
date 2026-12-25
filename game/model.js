'use strict'

function createModel() {
  const rooms = [
    { name: '客厅', image: 'living', price: 0, decor: ['tree', 'stool'], furniture: ['sofa', 'plant', 'tea'] },
    { name: '厨房', image: 'kitchen', price: 40, decor: ['sink', 'basket'], furniture: ['stove', 'apple', 'flowers'] },
    { name: '卧室', image: 'bedroom', price: 75, decor: ['nightstand', 'bookcase'], furniture: ['bed', 'lamp', 'pillow'] }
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
    ball:    { name: '彩虹球', icon: 9, price: 16, durability: 1 }
  }
  // x 使用 390 宽的游戏坐标，depth 表示从墙脚到地板前缘的相对距离。
  const pieces = {
    sofa:       { crop: [10, 116, 425, 235], width: 126, x: 119, depth: 0.02 },
    tree:       { crop: [475, 10, 308, 400], width: 81, x: 47, depth: 0 },
    stool:      { crop: [916, 65, 255, 326], width: 39, x: 210, depth: 0.02 },
    stove:      { crop: [78, 419, 268, 395], width: 60, x: 111, depth: 0 },
    sink:       { crop: [418, 445, 411, 360], width: 132, x: 272, depth: 0 },
    basket:     { crop: [903, 430, 263, 376], width: 44, x: 360, depth: 0.05 },
    bed:        { crop: [12, 906, 400, 317], width: 139, x: 77, depth: 0.03 },
    nightstand: { crop: [500, 862, 248, 361], width: 52, x: 172, depth: 0 },
    bookcase:   { crop: [899, 837, 275, 387], width: 74, x: 236, depth: 0 },
    plant:      { width: 84, x: 330, depth: 0.14 },
    tea:        { width: 93, x: 85, depth: 0.45 },
    apple:      { width: 64, x: 47, depth: 0.24 },
    flowers:    { width: 61, x: 338, depth: 0.35 },
    lamp:       { width: 82, x: 331, depth: 0.11 },
    pillow:     { width: 78, x: 65, depth: 0.45 }
  }
  const decorNames = {
    tree: '落地绿植', stool: '阅读边几', sink: '薄荷水槽', basket: '蔬菜筐',
    nightstand: '床头柜', bookcase: '木书架'
  }

  // 侧面和背面图集的裁切框。宽度按各视图的实际轮廓与正面素材对齐。
  const views = {
    sofa:       { side: [136, 43, 240, 209],   sideWidth: 86,  back: [78, 52, 338, 212] },
    tree:       { side: [515, 10, 203, 240],   sideWidth: 84,  back: [497, 10, 254, 263] },
    stool:      { side: [914, 25, 178, 225],   sideWidth: 39,  back: [903, 30, 209, 242] },
    stove:      { side: [152, 259, 192, 256],  sideWidth: 65,  back: [137, 277, 213, 292] },
    sink:       { side: [506, 261, 220, 253],  sideWidth: 101, back: [467, 288, 316, 274] },
    basket:     { side: [906, 260, 168, 250],  sideWidth: 43,  back: [901, 284, 209, 280] },
    bed:        { side: [81, 532, 317, 232],   sideWidth: 152, back: [89, 600, 312, 225] },
    nightstand: { side: [533, 525, 180, 238],  sideWidth: 56,  back: [526, 579, 202, 251] },
    bookcase:   { side: [910, 518, 183, 245],  sideWidth: 70,  back: [875, 574, 248, 258] },
    plant:      { side: [155, 776, 171, 199],  sideWidth: 61,  back: [142, 834, 190, 183], backWidth: 70 },
    tea:        { side: [499, 813, 230, 141],  sideWidth: 74,  back: [503, 861, 245, 146], backWidth: 74 },
    apple:      { side: [904, 788, 172, 180],  sideWidth: 41,  back: [914, 841, 182, 174], backWidth: 44 },
    lamp:       { side: [164, 985, 138, 248],  sideWidth: 39,  back: [183, 1028, 117, 208], backWidth: 39 },
    pillow:     { side: [511, 1016, 185, 197], sideWidth: 45,  back: [536, 1066, 178, 153], backWidth: 55 },
    flowers:    { side: [889, 984, 180, 245],  sideWidth: 36,  back: [920, 1030, 162, 205], backWidth: 38 }
  }

  // 0 正面、1 朝左、2 背面、3 朝右。两侧共用一张图，朝右时水平翻转。
  function pieceView(id, turn) {
    const piece = pieces[id]
    const view = views[id]
    if (turn === 1 || turn === 3) {
      return { sheet: 'side', crop: view.side, width: view.sideWidth, flip: turn === 3 }
    }
    if (turn === 2) return { sheet: 'back', crop: view.back, width: view.backWidth || piece.width }
    return { sheet: 'pieces', crop: piece.crop, width: piece.width }
  }

  function roomPieces(state, index = state.room) {
    const room = rooms[index]
    return room.decor.concat(room.furniture.filter(id => id in state.owned))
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
      return Math.abs(point.depth - pos.depth) >= 0.18 ||
        Math.abs(point.x - pos.x) >= (width + pieceView(other, point.turn).width) * 0.66 / 2
    })
  }

  function suggest(layout, id) {
    const piece = pieces[id]
    const initial = boundPosition(id, piece.x, piece.depth)
    if (fits(layout, id, initial)) return initial
    for (let row = 0; row <= 5; row++) {
      for (let x = 25; x < 390; x += 15) {
        const point = boundPosition(id, x, row / 5)
        if (fits(layout, id, point)) return point
      }
    }
    return initial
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

  function commitLayout(state, layout, purchase) {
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
    if (purchase && !buy(state, purchase)) return false
    state.floors[state.room].layout = checked
    return true
  }

  const stats = [
    ['food', '饱食', 0, '#edc68b'], ['water', '饮水', 1, '#9fc6d5'],
    ['love', '好感', 7, '#e7a9a6'], ['play', '贪玩', 9, '#bfaecb'],
    ['health', '健康', -1, '#a3c3a0']
  ]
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
      kind, age: 0, food: 72, water: 82, love: 55, play: 48, health: 95,
      caged: false, giftTimer: 0, petTimer: 0
    }
  }

  function fresh(now) {
    return {
      version: 2, time: now, room: 0, unlocked: 1, coins: 30, outside: 0,
      rats: [newRat(0)], active: 0,
      floors: rooms.map(() => ({ dirt: 0, rewards: 0 })), owned: { sofa: 12 }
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
      ['age', 'petTimer', 'giftTimer'].every(key => Number.isSafeInteger(pet[key]) && pet[key] >= 0) &&
      stats.every(([key]) => Number.isFinite(pet[key]) && clamp(pet[key]) === pet[key]) &&
      typeof pet.caged === 'boolean'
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
          first[key] = saved[key]
          delete saved[key]
        }
        saved.rats = [first]
        saved.active = 0
        saved.version = 2
      }
      const valid = saved.version === 2 && Number.isFinite(saved.time) &&
        ['coins', 'room', 'unlocked', 'outside', 'active'].every(
          key => Number.isSafeInteger(saved[key]) && saved[key] >= 0) &&
        Array.isArray(saved.rats) && saved.active < saved.rats.length && saved.rats.every(validRat) &&
        new Set(saved.rats.map(pet => pet.kind)).size === saved.rats.length &&
        saved.room < saved.unlocked && saved.unlocked <= rooms.length &&
        Array.isArray(saved.floors) && saved.floors.length === rooms.length && saved.floors.every(f =>
          Number.isInteger(f.dirt) && f.dirt >= 0 && f.dirt <= 3 &&
          Number.isInteger(f.rewards) && f.rewards >= 0 && f.rewards <= 3) &&
        Object.keys(saved.owned).every(id => items[id] && Number.isInteger(saved.owned[id]) &&
          saved.owned[id] >= 0 && saved.owned[id] <= items[id].durability) &&
        rooms.slice(0, saved.unlocked).every(room => room.furniture[0] in saved.owned)
      if (valid) return saved
    } catch (e) {
      console.warn('无法读取旧存档', e)
    }
    return fresh(now)
  }

  function needsCare(pet, key) {
    if (key === 'play') return pet.play >= 80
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

  function advanceRat(s, pet) {
    pet.age++
    pet.petTimer = Math.max(0, pet.petTimer - 1)
    pet.giftTimer = Math.max(0, pet.giftTimer - 1)
    if (pet.age % 5 === 0) {
      pet.food = clamp(pet.food - 1)
      pet.water = clamp(pet.water - 1.2)
      pet.play = clamp(pet.play + (pet.caged ? (s.owned.ball ? 1 : 2) : -3))
      if (pet.food < 20 || pet.water < 20 || pet.play >= 90 || s.floors[s.room].dirt >= 3) {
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
    if (elapsed < 0) s.time = now
    if (elapsed <= 0) return
    const seconds = Math.min(elapsed, 600)
    s.time += elapsed * 1000
    const floor = s.floors[s.room]
    const roaming = s.rats.some(pet => !pet.caged)
    let event
    for (let i = 0; i < seconds; i++) {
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
    return seconds > 30 ? { kind: 'return', seconds } : event
  }

  function care(s, action) {
    const floor = s.floors[s.room]
    const pet = s.rats[s.active]
    if (action === 'cage') {
      pet.caged = !pet.caged
      return { text: pet.caged ? '回窝啦，记得带我放风哦' : '放风咯！', pose: 1 }
    }
    if (action === 'collect') {
      if (!floor.rewards) return
      floor.rewards--
      s.coins += 5
      return { text: '开心便便 +5', icon: 6 }
    }
    let effect
    if (action === 'food' || action === 'water') {
      const feed = action === 'food'
      if (pet[action] >= 99) return { text: feed ? '小肚子饱饱的' : '已经喝饱啦' }
      pet[action] = clamp(pet[action] + 32)
      effect = { text: feed ? '嚼嚼，真香呀！' : '咕嘟咕嘟～', pose: feed ? 3 : 1, icon: feed ? 0 : 1 }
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
    const cost = price(s, id)
    if (!cost || cost > s.coins) return false
    s.coins -= cost
    s.owned[id] = items[id].durability
    return true
  }

  function stage(s) {
    if (s.age >= 1800) return '成年'
    if (s.age >= 300) return '少年'
    return '幼年'
  }

  return {
    rooms, items, stats, profiles, adoptionCost, adopt, needsCare,
    restore, happy, advance, care, enter, price, buy, stage,
    pieces, pieceView, decorNames, boundPosition, fits, suggest, layoutFor, commitLayout
  }
}

if (typeof module !== 'undefined') module.exports = createModel

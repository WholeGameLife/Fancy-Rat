'use strict'

function createModel(injectedData, injectedBehaviorFactory) {
  const data = injectedData || (typeof GAME_DATA !== 'undefined' ? GAME_DATA : require('./data.js'))
  const behaviorFactory = injectedBehaviorFactory ||
    (typeof createBehaviorEngine !== 'undefined' ? createBehaviorEngine : require('./behaviors.js'))

  const rooms = data.rooms
  const items = {}
  const pieces = {}
  const views = {}
  const decorNames = {}
  const cushions = {}
  const oldPositions = {}

  for (const [id, def] of Object.entries(data.furniture)) {
    if (def.category === 'decor') {
      decorNames[id] = def.name
    } else {
      items[id] = {
        name: def.name,
        icon: def.icon,
        price: def.price,
        attraction: def.attraction,
        durability: def.durability,
        bowl: def.bowl,
        litter: Boolean(def.litter),
        category: def.category,
        chewRole: def.chewRole,
        comfort: def.comfort || 0,
        shared: Boolean(def.shared),
        repeatable: Boolean(def.repeatable),
        consumable: Boolean(def.consumable),
        placeholderArt: Boolean(def.placeholderArt),
        tags: def.tags
      }
    }
    if (def.placement) {
      pieces[id] = {
        crop: def.placement.crop,
        width: def.placement.width,
        x: def.placement.x,
        depth: def.placement.depth
      }
      if (def.placement.oldPos) oldPositions[id] = def.placement.oldPos
    }
    if (def.views) views[id] = def.views
    if (def.cushions) cushions[id] = def.cushions
  }

  function baseType(id) {
    if (typeof id !== 'string') return ''
    const sep = id.indexOf('#')
    return sep >= 0 ? id.slice(0, sep) : id
  }

  function itemDef(id) {
    return items[baseType(id)]
  }

  function pieceName(id) {
    const type = baseType(id)
    if (items[type]) return items[type].name
    return decorNames[type] || type
  }

  // 0 正面、1 朝左、2 背面、3 朝右。两侧共用一张图，朝右时水平翻转。
  function pieceView(id, turn) {
    const type = baseType(id)
    const piece = pieces[type]
    const view = views[type]
    turn = Number.isInteger(turn) ? ((turn % 4) + 4) % 4 : 0
    if (!view) return { width: piece.width, turn, angle: turn * Math.PI / 2 }
    if (turn === 1 || turn === 3) {
      return { sheet: 'side', crop: view.side, width: view.sideWidth, flip: turn === 3, turn, angle: turn === 1 ? -Math.PI / 2 : Math.PI / 2 }
    }
    if (turn === 2) return { sheet: 'back', crop: view.back, width: view.backWidth || piece.width, turn, angle: Math.PI }
    return { sheet: 'pieces', crop: piece.crop, width: piece.width, turn, angle: 0 }
  }

  // 全家共用一个的道具（食盆、水盆、彩虹球），位置随确认的房间布局保存。
  function sharedRoom(state, id) {
    const type = baseType(id)
    if (!(type in state.owned)) return -1
    return state.floors.findIndex(floor => floor.layout && floor.layout[type])
  }

  const bowlRoom = sharedRoom

  function roomPropCount(state, typeId = null, index = state.room) {
    const props = (state.floors[index] && state.floors[index].props) || {}
    const keys = Object.keys(props)
    if (!typeId) return keys.length
    return keys.filter(id => baseType(id) === typeId).length
  }

  function nextPropInstanceId(state, typeId) {
    return typeId + '#' + (state.nextPropId || 1)
  }

  function getDurability(state, id, roomIndex = state.room) {
    const floor = state.floors[roomIndex]
    if (floor && floor.props && id in floor.props) return floor.props[id]
    if (id in state.owned) return 1
    return 0
  }

  function consumeDurability(state, id, roomIndex = state.room, time = state.time) {
    const floor = state.floors[roomIndex]
    if (floor && floor.props && id in floor.props) {
      floor.props[id] = Math.max(0, floor.props[id] - 1)
      const remaining = floor.props[id]
      if (remaining === 0) {
        delete floor.props[id]
        if (floor.layout) delete floor.layout[id]
        state.rats.forEach((pet, index) => {
          const route = journeys.get(pet)
          if (route && route.targetId === id) clearJourney(state, index, time, 600)
        })
      }
      return remaining
    }
    if (id in state.owned) return 1
    return 0
  }

  function roomComfort(state, roomIndex = state.room) {
    const room = rooms[roomIndex]
    let total = 0
    for (const id of room.furniture) {
      const def = items[id]
      if (def && def.comfort && id in state.owned) total += def.comfort
    }
    const giftReduce = Math.min(
      data.sim.maxComfortGiftReduce,
      Math.floor(total / data.sim.comfortGiftStep) * data.sim.comfortGiftReduce
    )
    return { total, giftReduce }
  }

  function roomPieces(state, index = state.room) {
    const room = rooms[index]
    const list = room.decor.concat(room.furniture.filter(id =>
      items[id].shared ? sharedRoom(state, id) === index : id in state.owned))
    for (const id of data.economy.toyShopItems) {
      if (items[id] && items[id].shared && !list.includes(id) && sharedRoom(state, id) === index) {
        list.push(id)
      }
    }
    const props = (state.floors[index] && state.floors[index].props) || {}
    for (const instanceId of Object.keys(props)) list.push(instanceId)
    return list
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
    const piece = pieces[baseType(id)]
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

  function restoreLayout(state, index) {
    const floor = state.floors[index]
    if (!floor.layout) return
    const ids = roomPieces(state, index)
    const useDefaults = ids.every(id => {
      const pos = floor.layout[id]
      const old = oldPositions[baseType(id)]
      return !old || !pos || (!pos.turn && pos.x === old[0] && pos.depth === old[1])
    })
    const layout = {}
    const priority = id => !oldPositions[baseType(id)] ? 0 : itemDef(id) ? 1 : 2
    ids.sort((a, b) => priority(a) - priority(b))
    for (const id of ids) {
      const type = baseType(id)
      const pos = useDefaults && oldPositions[type] ? pieces[type] : floor.layout[id]
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.depth)) continue
      layout[id] = suggest(layout, id, boundPosition(id, pos.x, pos.depth, pos.turn))
    }
    floor.layout = layout
  }

  function commitLayout(state, layout, purchase, time = state.time) {
    const ids = roomPieces(state)
    const purchaseType = purchase ? baseType(purchase) : null
    const purchaseDef = purchaseType ? items[purchaseType] : null
    if (purchase) {
      if (!purchaseDef) return false
      if (purchaseDef.repeatable) {
        const existingProps = (state.floors[state.room] && state.floors[state.room].props) || {}
        if (purchase in existingProps || roomPropCount(state) >= data.sim.maxRoomProps || state.coins < purchaseDef.price) return false
      } else if (purchaseDef.shared) {
        if (purchase in state.owned || state.coins < purchaseDef.price) return false
      } else {
        if (purchase in state.owned || !rooms[state.room].furniture.includes(purchase)) return false
      }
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
    if (purchase) {
      if (purchaseDef.repeatable) {
        if (state.coins < purchaseDef.price) return false
        state.coins -= purchaseDef.price
        const floor = state.floors[state.room]
        if (!floor.props) floor.props = {}
        floor.props[purchase] = purchaseDef.durability
        const seq = Number(purchase.split('#')[1])
        state.nextPropId = Math.max((state.nextPropId || 1) + 1, Number.isSafeInteger(seq) ? seq + 1 : 1)
      } else if (!payForItem(state, purchase)) {
        return false
      }
    }
    state.floors[state.room].layout = checked
    state.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (route && route.rest) {
        const { id, pos } = route.rest
        const next = checked[id]
        if (!next || next.x !== pos.x || next.depth !== pos.depth || next.turn !== pos.turn) {
          if (time < route.arrival) {
            clearJourney(state, index, time, 600)
          } else {
            route.rest.end = Math.min(route.rest.end, Math.max(time, route.arrival + 1000) + 1000)
          }
        }
        return
      }
      if (route && route.targetId && !route.kind) {
        const next = checked[route.targetId]
        const targetPos = route.targetPos
        if (!next || (targetPos && (next.x !== targetPos.x || next.depth !== targetPos.depth || next.turn !== targetPos.turn))) {
          clearJourney(state, index, time, 600)
        }
        return
      }
      if (!route || !route.kind) return
      const pos = checked[route.kind + 'Bowl']
      if (pos.x === route.bowl.x && pos.depth === route.bowl.depth) return
      if (route.used) clearJourney(state, index, time, 500)
      else walk(state, index, time, route.kind, pos, route.seat)
    })
    return true
  }

  const statMap = {}
  for (const stat of data.stats) statMap[stat.key] = stat
  const stats = data.stats.map(stat => [stat.key, stat.name, stat.icon, stat.color])
  const bowlCaps = data.economy.bowls.caps
  const bowlSeats = data.economy.bowls.seats
  const bowlCosts = data.economy.bowls.upgradeCosts
  const litterCaps = data.economy.litter.caps
  const litterCosts = data.economy.litter.upgradeCosts
  const clamp = value => Math.max(0, Math.min(100, value))

  function litterCount(s) {
    if (!s || !s.litter) return 0
    return (s.litter.dirt || 0) + (s.litter.rewards || 0)
  }

  function litterCapacity(s) {
    const level = (s && s.litter && s.litter.level) || 1
    return litterCaps[level] || litterCaps[1]
  }

  const profiles = data.starters.map(starter => {
    const coatInfo = data.coats[starter.coat]
    const traitInfo = data.traits[starter.traits.primary]
    return {
      starterId: starter.starterId,
      name: starter.name,
      coat: coatInfo.name,
      coatIndex: starter.coat,
      trait: traitInfo.name,
      traitId: starter.traits.primary,
      tint: coatInfo.tint
    }
  })
  const adoptionCost = data.economy.adoptionCost

  function cloneGenes(starter) {
    return {
      traits: {
        primary: starter.traits.primary,
        secondary: starter.traits.secondary || null,
        recessive: starter.traits.recessive || null
      },
      behaviorGenes: {
        habits: (starter.behaviorGenes.habits || []).slice(),
        rareAptitudes: (starter.behaviorGenes.rareAptitudes || []).slice()
      }
    }
  }

  function newRat(starterIndex, id = 'rat_1', overrides = null) {
    const starter = data.starters[starterIndex] || data.starters[0]
    const genes = cloneGenes(starter)
    const base = {
      id,
      kind: starter.coat,
      coat: starter.coat,
      starter: starter.starterId,
      name: starter.name,
      gender: starter.gender,
      generation: 0,
      parents: null,
      traits: genes.traits,
      behaviorGenes: genes.behaviorGenes,
      discovered: [],
      bond: 0,
      age: 0,
      food: 72,
      water: 82,
      love: 55,
      health: 95,
      energy: data.sim.defaultEnergy,
      giftTimer: 0,
      petTimer: 0,
      foodTimer: 0,
      waterTimer: 0
    }
    if (!overrides) return base
    const merged = Object.assign(base, overrides)
    merged.kind = merged.coat
    return merged
  }

  function defaultEnergyForIndex(index) {
    const base = data.sim.defaultEnergy || 80
    const offsets = [0, -14, 12, -26, -8, 8]
    return clamp(base + offsets[index % offsets.length])
  }

  function normalizeClock(clock) {
    const startMin = data.sim.startMinute || 480
    if (!clock || typeof clock !== 'object') return { day: 1, minute: startMin }
    const day = Number.isSafeInteger(clock.day) && clock.day >= 1 ? clock.day : 1
    const rawMinute = Number.isFinite(clock.minute) ? Math.floor(clock.minute) : startMin
    const minute = ((rawMinute % 1440) + 1440) % 1440
    return { day, minute }
  }

  function advanceClock(s, minutes = 1) {
    if (!s.clock) s.clock = normalizeClock(null)
    const step = Number.isFinite(minutes) ? minutes : 0
    const total = s.clock.minute + step
    const dayDelta = Math.floor(total / 1440)
    if (dayDelta !== 0) s.clock.day = Math.max(1, s.clock.day + dayDelta)
    s.clock.minute = ((total % 1440) + 1440) % 1440
    return s.clock
  }

  function periodForMinute(minute) {
    const m = ((Math.floor(minute) % 1440) + 1440) % 1440
    if (m >= 360 && m < 540) return 'dawn'
    if (m >= 540 && m < 1020) return 'day'
    if (m >= 1020 && m < 1200) return 'dusk'
    if (m >= 1200 || m < 120) return 'night'
    return 'lateNight'
  }

  function daylightAt(minute) {
    const m = ((minute % 1440) + 1440) % 1440
    // 深夜 03:00 (180) 最低 0.0，正午 13:00 (780) 最高 1.0，正弦平滑连续无跳变。
    const phase = ((m - 180) / 1440) * Math.PI * 2
    const raw = (1 - Math.cos(phase)) / 2
    return Math.round(raw * 1000) / 1000
  }

  function timeInfo(s) {
    const clock = normalizeClock(s && s.clock)
    const minute = clock.minute
    const hour = Math.floor(minute / 60)
    const mm = minute % 60
    const formatted = String(hour).padStart(2, '0') + ':' + String(mm).padStart(2, '0')
    const period = periodForMinute(minute)
    const periodDef = (data.timePeriods && data.timePeriods[period]) || {
      name: '白天', tag: '白天', lighting: { ambientTint: null, sunbeamAlpha: 1, lampGlow: 0 }
    }
    const daylight = daylightAt(minute)
    const lighting = periodDef.lighting || {}
    const sunbeamAlpha = Math.round(Math.max(0, Math.min(1, (daylight - 0.18) / 0.65)) * 1000) / 1000
    const lampGlow = Math.round(Math.max(0, Math.min(1, (0.45 - daylight) / 0.45)) * 1000) / 1000
    return {
      day: clock.day,
      minute,
      hour,
      mm,
      formatted,
      period,
      periodName: periodDef.name,
      periodTag: periodDef.tag || periodDef.name,
      daylight,
      ambientTint: lighting.ambientTint !== undefined ? lighting.ambientTint : null,
      sunbeamAlpha,
      lampGlow
    }
  }

  function fresh(now) {
    return {
      version: 4,
      time: now,
      clock: { day: 1, minute: data.sim.startMinute || 480 },
      room: 0,
      unlocked: 1,
      coins: 30,
      outside: 0,
      nextRatId: 2,
      nextPropId: 1,
      rats: [newRat(0, 'rat_1')],
      active: 0,
      floors: rooms.map(() => ({ dirt: 0, rewards: 0, dirtSpots: [], rewardSpots: [], props: {} })),
      owned: { sofa: 1 },
      foodStock: 0,
      bowls: { food: { level: 1, amount: 0 }, water: { level: 1, amount: 0 } },
      litter: { level: 1, dirt: 0, rewards: 0 }
    }
  }

  function adopt(state, starterIndex) {
    if (!Number.isInteger(starterIndex) || !data.starters[starterIndex] ||
        state.coins < adoptionCost || state.rats.length >= data.sim.maxRats ||
        state.rats.some(pet => pet.starter === starterIndex)) return false
    state.coins -= adoptionCost
    const id = 'rat_' + state.nextRatId++
    const nextIndex = state.rats.length
    state.rats.push(newRat(starterIndex, id, { energy: defaultEnergyForIndex(nextIndex) }))
    state.active = state.rats.length - 1
    return true
  }

  function validTraitId(id) {
    return typeof id === 'string' && Boolean(data.traits[id])
  }

  function validRat(pet) {
    return pet &&
      typeof pet.id === 'string' && pet.id.length > 0 &&
      typeof pet.name === 'string' && pet.name.length > 0 &&
      Number.isInteger(pet.coat) && Boolean(data.coats[pet.coat]) &&
      pet.kind === pet.coat &&
      (pet.starter === null || (Number.isInteger(pet.starter) && Boolean(data.starters[pet.starter]))) &&
      (pet.gender === 'F' || pet.gender === 'M') &&
      Number.isSafeInteger(pet.generation) && pet.generation >= 0 &&
      (pet.parents === null || (Array.isArray(pet.parents) && pet.parents.length === 2)) &&
      pet.traits && validTraitId(pet.traits.primary) &&
      (pet.traits.secondary === null || validTraitId(pet.traits.secondary)) &&
      (pet.traits.recessive === null || validTraitId(pet.traits.recessive)) &&
      pet.behaviorGenes &&
      Array.isArray(pet.behaviorGenes.habits) &&
      pet.behaviorGenes.habits.every(id => Boolean(data.behaviors[id])) &&
      Array.isArray(pet.behaviorGenes.rareAptitudes) &&
      pet.behaviorGenes.rareAptitudes.every(id => Boolean(data.behaviors[id])) &&
      Array.isArray(pet.discovered) &&
      pet.discovered.every(id => Boolean(data.behaviors[id])) &&
      ['age', 'bond', 'petTimer', 'giftTimer', 'foodTimer', 'waterTimer'].every(
        key => Number.isSafeInteger(pet[key]) && pet[key] >= 0) &&
      Number.isFinite(pet.energy) && clamp(pet.energy) === pet.energy &&
      data.stats.every(stat => Number.isFinite(pet[stat.key]) && clamp(pet[stat.key]) === pet[stat.key]) &&
      !('caged' in pet) && !('play' in pet)
  }

  function upgradeRatToV4(pet, index) {
    const starterIndex = Number.isInteger(pet.kind) && data.starters[pet.kind] ? pet.kind : 0
    const starter = data.starters[starterIndex]
    const genes = cloneGenes(starter)
    pet.id = typeof pet.id === 'string' && pet.id ? pet.id : 'rat_' + (index + 1)
    pet.coat = Number.isInteger(pet.coat) && data.coats[pet.coat] ? pet.coat : starter.coat
    pet.kind = pet.coat
    if (pet.starter === undefined) pet.starter = starter.starterId
    if (typeof pet.name !== 'string' || !pet.name) pet.name = starter.name
    if (pet.gender !== 'F' && pet.gender !== 'M') pet.gender = starter.gender
    if (!Number.isSafeInteger(pet.generation) || pet.generation < 0) pet.generation = 0
    if (pet.parents === undefined) pet.parents = null
    if (!Number.isSafeInteger(pet.bond) || pet.bond < 0) {
      pet.bond = Math.max(0, Math.round(((pet.love || 50) - 50) * 0.5))
    }
    if (!pet.traits || !validTraitId(pet.traits.primary)) pet.traits = genes.traits
    if (!pet.behaviorGenes || !Array.isArray(pet.behaviorGenes.habits) || !Array.isArray(pet.behaviorGenes.rareAptitudes)) {
      pet.behaviorGenes = genes.behaviorGenes
    }
    if (!Array.isArray(pet.discovered)) pet.discovered = []
    if (pet.foodTimer === undefined) pet.foodTimer = 0
    if (pet.waterTimer === undefined) pet.waterTimer = 0
    if (!Number.isFinite(pet.energy)) pet.energy = defaultEnergyForIndex(index)
  }

  function validSpot(spot) {
    return spot && Number.isFinite(spot.x) && spot.x >= 10 && spot.x <= 380 &&
      Number.isFinite(spot.depth) && spot.depth >= 0.02 && spot.depth <= 0.99
  }

  function normalizeFloorDrops(floor) {
    const defaults = [
      { x: 112, depth: 0.72 }, { x: 245, depth: 0.64 }, { x: 318, depth: 0.78 },
      { x: 76, depth: 0.56 }, { x: 190, depth: 0.82 }, { x: 286, depth: 0.52 }
    ]
    floor.dirtSpots = Array.isArray(floor.dirtSpots) ? floor.dirtSpots.filter(validSpot).slice(0, floor.dirt) : []
    floor.rewardSpots = Array.isArray(floor.rewardSpots) ? floor.rewardSpots.filter(validSpot).slice(0, floor.rewards) : []
    let fallbackIndex = 0
    while (floor.dirtSpots.length < floor.dirt) {
      floor.dirtSpots.push({ ...defaults[fallbackIndex++ % defaults.length] })
    }
    while (floor.rewardSpots.length < floor.rewards) {
      floor.rewardSpots.push({ ...defaults[(fallbackIndex++ + 3) % defaults.length] })
    }
  }

  function restore(raw, now) {
    if (!raw) return fresh(now)
    try {
      const saved = JSON.parse(raw)
      // 沿用原存储键，把旧版单鼠属性移入奶糖的档案，房间与家具留在家庭存档中。
      if (saved.version === 1) {
        const first = {
          kind: 0, age: 0, food: 72, water: 82, love: 55, health: 95,
          giftTimer: 0, petTimer: 0, foodTimer: 0, waterTimer: 0
        }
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
          const first = {
            kind: 0, age: 0, food: 72, water: 82, love: 55, health: 95,
            giftTimer: 0, petTimer: 0, foodTimer: 0, waterTimer: 0
          }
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
      if (saved.version === 3 && Array.isArray(saved.rats)) {
        saved.rats.forEach((pet, index) => upgradeRatToV4(pet, index))
        saved.nextRatId = saved.rats.length + 1
        saved.nextPropId = 1
        saved.version = 4
      }
      if (saved.version === 4) {
        if (saved.nextPropId === undefined) saved.nextPropId = 1
        saved.clock = normalizeClock(saved.clock)
        if (!saved.litter || typeof saved.litter !== 'object') {
          saved.litter = { level: 1, dirt: 0, rewards: 0 }
        }
        if (Array.isArray(saved.rats)) {
          saved.rats.forEach((pet, index) => {
            if (pet && !Number.isFinite(pet.energy)) {
              pet.energy = defaultEnergyForIndex(index)
            } else if (pet) {
              pet.energy = clamp(pet.energy)
            }
            if (pet && Array.isArray(pet.discovered)) {
              pet.discovered = pet.discovered.filter(id => Boolean(data.behaviors[id]))
            }
            if (pet && pet.behaviorGenes) {
              if (Array.isArray(pet.behaviorGenes.habits)) {
                pet.behaviorGenes.habits = pet.behaviorGenes.habits.filter(id => Boolean(data.behaviors[id]))
              }
              if (Array.isArray(pet.behaviorGenes.rareAptitudes)) {
                pet.behaviorGenes.rareAptitudes = pet.behaviorGenes.rareAptitudes.filter(id => Boolean(data.behaviors[id]))
              }
            }
          })
        }
        if (saved.owned && typeof saved.owned === 'object' && !Array.isArray(saved.owned)) {
          for (const id of Object.keys(saved.owned)) {
            if (items[id] && Number.isInteger(saved.owned[id]) && saved.owned[id] >= 0) {
              saved.owned[id] = 1
            }
          }
        }
        if (Array.isArray(saved.floors)) {
          let maxPropSeq = 0
          for (const floor of saved.floors) {
            if (floor && floor.props === undefined) floor.props = {}
            if (floor && Number.isInteger(floor.dirt) && Number.isInteger(floor.rewards)) {
              normalizeFloorDrops(floor)
            }
            if (floor && floor.props && typeof floor.props === 'object') {
              for (const propId of Object.keys(floor.props)) {
                const seq = Number(propId.split('#')[1])
                if (Number.isSafeInteger(seq) && seq > maxPropSeq) maxPropSeq = seq
              }
            }
          }
          if (Number.isSafeInteger(saved.nextPropId) && saved.nextPropId <= maxPropSeq) {
            saved.nextPropId = maxPropSeq + 1
          }
        }
      }
      const current = saved.version === 4 && Number.isFinite(saved.time) &&
        saved.clock && Number.isSafeInteger(saved.clock.day) && saved.clock.day >= 1 &&
        Number.isSafeInteger(saved.clock.minute) && saved.clock.minute >= 0 && saved.clock.minute < 1440 &&
        ['coins', 'room', 'unlocked', 'outside', 'active', 'foodStock', 'nextRatId', 'nextPropId'].every(
          key => Number.isSafeInteger(saved[key]) && saved[key] >= 0) &&
        Array.isArray(saved.rats) && saved.rats.length > 0 && saved.rats.length <= data.sim.maxRats &&
        saved.active < saved.rats.length && saved.rats.every(validRat) &&
        saved.rats.every(pet => !('caged' in pet) && !('play' in pet)) &&
        saved.bowls && ['food', 'water'].every(key => saved.bowls[key] &&
          Number.isInteger(saved.bowls[key].level) && saved.bowls[key].level >= 1 && saved.bowls[key].level < bowlCaps.length &&
          Number.isInteger(saved.bowls[key].amount) && saved.bowls[key].amount >= 0 && saved.bowls[key].amount <= bowlCaps[saved.bowls[key].level]) &&
        saved.litter &&
          Number.isInteger(saved.litter.level) && saved.litter.level >= 1 && saved.litter.level < litterCaps.length &&
          Number.isInteger(saved.litter.dirt) && saved.litter.dirt >= 0 &&
          Number.isInteger(saved.litter.rewards) && saved.litter.rewards >= 0 &&
          saved.litter.dirt + saved.litter.rewards <= litterCaps[saved.litter.level] &&
        new Set(saved.rats.map(pet => pet.id)).size === saved.rats.length &&
        saved.room < saved.unlocked && saved.unlocked <= rooms.length &&
        Array.isArray(saved.floors) && saved.floors.length === rooms.length && saved.floors.every(f =>
          Number.isInteger(f.dirt) && f.dirt >= 0 && f.dirt <= data.sim.maxRoomDirt &&
          Number.isInteger(f.rewards) && f.rewards >= 0 && f.rewards <= data.sim.maxRoomRewards &&
          Array.isArray(f.dirtSpots) && f.dirtSpots.length === f.dirt && f.dirtSpots.every(validSpot) &&
          Array.isArray(f.rewardSpots) && f.rewardSpots.length === f.rewards && f.rewardSpots.every(validSpot) &&
          f.props && typeof f.props === 'object' && !Array.isArray(f.props) &&
          Object.keys(f.props).length <= data.sim.maxRoomProps &&
          Object.keys(f.props).every(propId => {
            const def = itemDef(propId)
            return propId.includes('#') && def && def.repeatable && Number.isInteger(f.props[propId]) &&
              f.props[propId] > 0 && f.props[propId] <= def.durability
          })) &&
        Object.keys(saved.owned).every(id => items[id] && saved.owned[id] === 1) &&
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
    const stat = statMap[key]
    return pet[key] < (stat ? stat.careThreshold : 40)
  }

  function happy(s, pet = s.rats[s.active]) {
    return s.floors[s.room].dirt < data.sim.maxRoomDirt && !data.stats.some(stat => needsCare(pet, stat.key))
  }

  function dropSpotForRat(s, index, time, random = Math.random) {
    const floor = s.floors[s.room]
    const layout = layoutFor(s)
    const motion = ratMotion(s, index, time)
    const behind = motion.right ? -16 : 16
    const baseX = motion.x + behind + (random() - 0.5) * 8
    const baseDepth = (motion.furniture ? Math.min(0.92, motion.depth + 0.14) : motion.depth) + (random() - 0.5) * 0.03
    const existing = (floor.dirtSpots || []).concat(floor.rewardSpots || [])
    const bowls = ['foodBowl', 'waterBowl', 'litterBox'].map(id => layout[id]).filter(Boolean)
    const offsets = [
      [0, 0], [behind, 0.03], [-behind, 0.03],
      [0, 0.08], [behind * 1.5, 0.07], [-behind * 1.5, 0.07],
      [0, -0.07], [behind * 2, 0], [-behind * 2, 0]
    ]
    let bowlFree = null
    for (const [ox, od] of offsets) {
      const cx = Math.max(32, Math.min(358, baseX + ox))
      const cd = Math.max(0.14, Math.min(0.94, baseDepth + od))
      const hitsBowl = bowls.some(pos => Math.hypot(cx - pos.x, (cd - pos.depth) * 390) < 36)
      if (hitsBowl) continue
      const spot = { x: Math.round(cx * 10) / 10, depth: Math.round(cd * 1000) / 1000 }
      if (!bowlFree) bowlFree = spot
      const hitsDrop = existing.some(other => Math.hypot(cx - other.x, (cd - other.depth) * 390) < 26)
      if (!hitsDrop) return spot
    }
    return bowlFree || {
      x: Math.round(Math.max(32, Math.min(358, baseX)) * 10) / 10,
      depth: Math.round(Math.max(0.14, Math.min(0.94, baseDepth)) * 1000) / 1000
    }
  }

  function addDrop(s, kind, index, time = s.time, random = Math.random) {
    const floor = s.floors[s.room]
    const isReward = kind === 'reward'
    const limit = isReward ? data.sim.maxRoomRewards : data.sim.maxRoomDirt
    if ((isReward ? floor.rewards : floor.dirt) >= limit) return false
    const ratIndex = Number.isInteger(index) && s.rats[index] ? index : s.active
    const spot = dropSpotForRat(s, ratIndex, time, random)
    if (isReward) {
      if (!Array.isArray(floor.rewardSpots)) floor.rewardSpots = []
      floor.rewards++
      floor.rewardSpots.push(spot)
    } else {
      if (!Array.isArray(floor.dirtSpots)) floor.dirtSpots = []
      floor.dirt++
      floor.dirtSpots.push(spot)
    }
    return true
  }

  function isRatAsleep(s, index, time = s.time, online = true) {
    const pet = s.rats[index]
    if (!pet) return false
    if (!online) return Boolean(offlineSleepState.get(pet))
    return behaviorEngine.isSleeping(s, index, time)
  }

  function reservedLitter(s) {
    let pending = 0
    for (const pet of s.rats) {
      const route = journeys.get(pet)
      if (route && route.behavior === 'use_litter' && !route.deposited) pending++
    }
    return pending
  }

  function hasAvailableLitter(s, layout) {
    if (!s.litter || sharedRoom(s, 'litterBox') !== s.room) return false
    if (!layout || !layout.litterBox) return false
    return litterCount(s) + reservedLitter(s) < litterCapacity(s)
  }

  function depositLitter(s, index, kind, time = s.time, random = Math.random) {
    if (s.litter && sharedRoom(s, 'litterBox') === s.room && litterCount(s) < litterCapacity(s)) {
      if (kind === 'reward') s.litter.rewards++
      else s.litter.dirt++
      return litterCount(s) >= litterCapacity(s) ? { kind: 'litter_full' } : null
    }
    if (addDrop(s, kind, index, time, random)) {
      return kind === 'reward' ? { kind: 'gift' } : { kind: 'dirt' }
    }
    return null
  }

  function gift(s, pet, time = s.time, index = null, random = Math.random, online = true) {
    const floor = s.floors[s.room]
    if (!happy(s, pet) || pet.giftTimer) return false
    const ratIndex = Number.isInteger(index) ? index : s.rats.indexOf(pet)
    if (ratIndex >= 0 && isRatAsleep(s, ratIndex, time, online)) return false
    const layout = layoutFor(s)
    if (hasAvailableLitter(s, layout)) {
      pet.giftTimer = data.sim.giftCooldown
      if (online && ratIndex >= 0 && !journeys.has(pet)) {
        behaviorEngine.startLitterUse(s, ratIndex, time, layout, 'reward')
      } else {
        s.litter.rewards++
      }
      return true
    }
    if (floor.rewards >= data.sim.maxRoomRewards) return false
    if (!addDrop(s, 'reward', ratIndex >= 0 ? ratIndex : s.active, time, random)) return false
    pet.giftTimer = data.sim.giftCooldown
    return true
  }


  function offlineChew(s, random) {
    const floor = s.floors[s.room]
    const props = (floor && floor.props) || {}
    const decoys = Object.keys(props).filter(id => props[id] > 0 && itemDef(id) && itemDef(id).attraction > 0)
    if (!decoys.length) return null
    let roll = random() * decoys.reduce((sum, id) => sum + itemDef(id).attraction, 0)
    for (const id of decoys) {
      roll -= itemDef(id).attraction
      if (roll < 0) {
        const def = data.furniture[baseType(id)]
        const remaining = consumeDurability(s, id)
        if (def && def.chewBonus && s.rats.length) {
          const pet = s.rats[Math.floor(random() * s.rats.length)]
          pet.health = clamp(pet.health + (def.chewBonus.health || 0))
          pet.love = clamp(pet.love + (def.chewBonus.love || 0))
        }
        return remaining === 0 ? { kind: 'prop_used', id, typeId: baseType(id) } : null
      }
    }
    return null
  }

  // 路线只在运行时使用。用地板深度而非屏幕像素，切换屏幕尺寸时仍对准盆。
  const journeys = new WeakMap()
  const roams = new WeakMap()
  const supplies = ['food', 'water']
  const needDecaySeconds = data.sim.needDecaySeconds
  const mealThreshold = data.sim.mealThreshold
  const mealCooldown = data.sim.mealCooldown
  const portionRestore = data.sim.portionRestore

  const idleActions = ['groom', 'nap', 'sniff', 'groom', 'stand', 'nap', 'sniff']
  const awakeIdleActions = ['groom', 'sniff', 'groom', 'stand', 'sniff']
  const needDecayProgress = new WeakMap()
  const offlineSleepState = new WeakMap()

  function ratMetabolismFactor(pet) {
    const id = String(pet && pet.id || 'rat_1')
    let hash = 0
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 1000
    return 0.9 + (hash / 999) * 0.2
  }

  function roamZone(s, index) {
    const count = s.rats.length
    const pet = s.rats[index]
    const mod = behaviorEngine.getModifiers(pet)
    const spread = count === 2 ? 148 : count === 3 ? 106 : Math.min(80, 290 / Math.max(1, count - 1))
    let center = 195 + (index - (count - 1) / 2) * spread
    if (mod.edgeBias > 0) {
      const edgeTarget = index % 2 === 0 ? 72 : 318
      center = center + (edgeTarget - center) * mod.edgeBias
    }
    const baseDepths = [0.69, 0.49, 0.75, 0.55]
    const baseDepth = count === 1 ? 0.58 : baseDepths[index % baseDepths.length]
    const rangeX = (count === 1 ? 110 : 54) * mod.roamRadiusScale
    const rangeDepth = count === 1 ? 0.18 : 0.12
    return { center, baseDepth, rangeX, rangeDepth }
  }

  function roamTarget(s, index, step) {
    const { center, baseDepth, rangeX, rangeDepth } = roamZone(s, index)
    const seed = step * 1.6180339 + index * 2.3999632
    const dir = step % 2 === 0 ? 1 : -1
    const factorX = dir * (0.45 + 0.55 * Math.abs(Math.sin(seed * 3.1)))
    const factorD = Math.sin(seed * 2.3)
    return {
      x: Math.max(28, Math.min(362, center + rangeX * factorX)),
      depth: Math.max(0.15, Math.min(0.92, baseDepth + rangeDepth * factorD))
    }
  }

  function initRoam(s, index, time) {
    const spot = roamTarget(s, index, 0)
    const next = roamTarget(s, index, 1)
    const dist = Math.hypot(next.x - spot.x, (next.depth - spot.depth) * 390)
    const walkMs = Math.max(1600, Math.min(4400, Math.round(dist / 68 * 1000)))
    const stagger = (index * 1300) % 3200
    const roam = {
      room: s.room,
      mode: stagger > 0 ? 'idle' : 'walk',
      fromX: spot.x,
      fromDepth: spot.depth,
      toX: stagger > 0 ? spot.x : next.x,
      toDepth: stagger > 0 ? spot.depth : next.depth,
      right: next.x >= spot.x,
      start: time,
      end: time + (stagger > 0 ? stagger : walkMs),
      idleAction: stagger > 0 ? idleActions[(index * 2) % idleActions.length] : null,
      step: stagger > 0 ? 0 : 1
    }
    roams.set(s.rats[index], roam)
    return roam
  }

  function anchorRoam(s, index, time, pos, pauseMs = 800) {
    const pet = s.rats[index]
    if (!pet) return
    const prev = roams.get(pet)
    const x = Math.max(26, Math.min(364, pos.x))
    const depth = Math.max(0.06, Math.min(0.95, pos.depth))
    roams.set(pet, {
      room: s.room,
      mode: 'idle',
      fromX: x,
      fromDepth: depth,
      toX: x,
      toDepth: depth,
      right: Boolean(pos.right),
      start: time,
      end: time + Math.max(200, pauseMs),
      idleAction: 'stand',
      step: prev ? prev.step : 0
    })
  }

  function clearJourney(s, index, time, pauseMs = 800) {
    const pet = s.rats[index]
    if (!pet) return
    const route = journeys.get(pet)
    if (route && route.room === s.room) {
      const pos = ratMotion(s, index, time)
      anchorRoam(s, index, time, pos, pauseMs)
    }
    journeys.delete(pet)
  }

  function home(s, index, time) {
    const pet = s.rats[index]
    let roam = roams.get(pet)
    if (!roam || roam.room !== s.room || time < roam.start - 5000 || time - roam.end > 30000) {
      roam = initRoam(s, index, time)
    }
    while (time >= roam.end) {
      const cursor = roam.end
      if (roam.mode === 'walk') {
        const runtime = behaviorEngine.getRuntime(pet)
        const pool = runtime && runtime.awakeGuardUntil > cursor ? awakeIdleActions : idleActions
        roam = {
          room: s.room,
          mode: 'idle',
          fromX: roam.toX,
          fromDepth: roam.toDepth,
          toX: roam.toX,
          toDepth: roam.toDepth,
          right: roam.right,
          start: cursor,
          end: cursor + 4000,
          idleAction: pool[(roam.step + index * 2) % pool.length],
          step: roam.step
        }
      } else {
        const nextStep = roam.step + 1
        const target = roamTarget(s, index, nextStep)
        const dist = Math.hypot(target.x - roam.toX, (target.depth - roam.toDepth) * 390)
        const walkMs = Math.max(1400, Math.min(4800, Math.round(dist / 68 * 1000)))
        roam = {
          room: s.room,
          mode: 'walk',
          fromX: roam.toX,
          fromDepth: roam.toDepth,
          toX: target.x,
          toDepth: target.depth,
          right: target.x >= roam.toX,
          start: cursor,
          end: cursor + walkMs,
          idleAction: null,
          step: nextStep
        }
      }
      roams.set(pet, roam)
    }
    if (roam.mode === 'walk') {
      const rawT = Math.max(0, Math.min(1, (time - roam.start) / Math.max(1, roam.end - roam.start)))
      const progress = 0.5 - 0.5 * Math.cos(Math.PI * rawT)
      return {
        x: roam.fromX + (roam.toX - roam.fromX) * progress,
        depth: roam.fromDepth + (roam.toDepth - roam.fromDepth) * progress,
        walking: rawT < 1,
        right: roam.right,
        idle: null,
        idleMs: 0
      }
    }
    return {
      x: roam.toX,
      depth: roam.toDepth,
      walking: false,
      right: roam.right,
      idle: roam.idleAction,
      idleMs: Math.max(0, time - roam.start)
    }
  }

  function restMotion(route, time) {
    const { rest, to, arrival } = route
    const elapsed = time - arrival
    const remaining = rest.end - time
    const goingUp = elapsed < 1000
    const jumping = goingUp || remaining <= 1000
    const t = Math.max(0, Math.min(1, (goingUp ? elapsed - 220 : remaining - 160) / 620))
    const arc = 4 * t * (1 - t)
    const isPerch = route.behavior === 'high_perch'
    return {
      x: to.x + (rest.x - to.x) * t,
      depth: t === 1 ? rest.pos.depth : to.depth + (rest.pos.depth - to.depth) * t,
      right: goingUp ? rest.x > to.x : rest.x < to.x,
      tilt: arc * (goingUp ? 0.48 - 0.65 * t : 0.65 * t - 0.48),
      furniture: rest.id, elevation: rest.height * t, arc, jumping,
      behavior: route.behavior || 'nap_furniture',
      bubble: !jumping && elapsed < 3600 ? route.bubbleText : null,
      idle: jumping || isPerch ? null : 'nap',
      idleMs: isPerch ? 0 : Math.max(0, elapsed - 1000),
      sleepElapsedMs: isPerch || jumping ? 0 : Math.max(0, elapsed - 1000)
    }
  }

  function ratMotion(s, index, time) {
    const route = journeys.get(s.rats[index])
    if (!route || route.room !== s.room) return home(s, index, time)
    const { from, start, arrival, kind, rest } = route
    if (rest && time >= arrival) return restMotion(route, time)
    if (route.behavior && !kind && !rest) return behaviorEngine.behaviorMotion(route, time)
    const to = route.to
    const t = Math.max(0, Math.min(1, (time - start) / Math.max(1, arrival - start)))
    return {
      x: from.x + (to.x - from.x) * t,
      depth: from.depth + (to.depth - from.depth) * t,
      walking: t < 1, right: t < 1 ? to.x > from.x : to.right,
      serving: t === 1 ? kind : null,
      behavior: route.behavior || null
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
    return Object.assign(route, { kind, bowl, seat, behavior: kind === 'food' ? 'eat' : kind === 'water' ? 'drink' : null })
  }

  function petMealThreshold(pet) {
    return mealThreshold + behaviorEngine.getModifiers(pet).mealThresholdOffset
  }

  function wantsMeal(s, pet, layout, sleeping = false) {
    const threshold = sleeping ? data.sim.sleepMealThreshold : petMealThreshold(pet)
    return supplies.some(kind => layout[kind + 'Bowl'] && s.bowls[kind].amount &&
      !pet[kind + 'Timer'] && pet[kind] <= threshold)
  }

  const behaviorEngine = behaviorFactory(data, {
    clamp,
    happy,
    homeMotion: home,
    ratMotion,
    walkTo,
    journeys,
    clearJourney,
    anchorRoam,
    timeInfo,
    addDrop,
    depositLitter,
    pieceView,
    needsCare,
    baseType,
    getDurability,
    consumeDurability
  })

  function advanceMeals(s, time, layout) {
    // 在途鼠鼠预留一份，到达并取用后仍占座到动画结束。
    const occupied = { food: new Set(), water: new Set() }
    const available = { food: s.bowls.food.amount, water: s.bowls.water.amount }
    const leaving = new Set()
    const interruptible = new Set()
    s.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (!route) return
      const { kind, arrival, bowl, seat } = route
      const sleeping = behaviorEngine.isSleepingRoute(route)
      if (route.rest) {
        const rest = route.rest
        const interrupted = !(rest.id in s.owned) || wantsMeal(s, pet, layout, sleeping)
        if (interrupted && time >= arrival) {
          rest.end = Math.min(rest.end, Math.max(time, arrival + 1000) + 1000)
        }
        if (time >= rest.end || (interrupted && time < arrival)) leaving.add(index)
        return
      }
      if (route.behavior && !kind) {
        if (route.behavior === 'use_litter') return
        const allowInterrupt = sleeping
          ? wantsMeal(s, pet, layout, true)
          : (route.layer !== 'rare' && wantsMeal(s, pet, layout, false))
        if (allowInterrupt) {
          interruptible.add(index)
        }
        return
      }
      if (!kind) {
        if (time >= arrival) clearJourney(s, index, time, 600)
        return
      }
      const pos = layout[kind + 'Bowl']
      if (!pos || (!route.used && !available[kind]) || (route.used && time >= arrival + 2000)) {
        clearJourney(s, index, time, 600)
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
        const route = journeys.get(pet)
        const sleeping = route && behaviorEngine.isSleepingRoute(route)
        const threshold = sleeping ? data.sim.sleepMealThreshold : petMealThreshold(pet)
        if ((!journeys.has(pet) || leaving.has(index) || interruptible.has(index)) && !pet[kind + 'Timer'] && pet[kind] <= threshold) {
          requests.push({ index, kind, value: pet[kind] })
        }
      })
    }
    requests.sort((a, b) => a.value - b.value)
    const groups = { food: [], water: [] }
    for (const { index, kind } of requests) {
      const seats = occupied[kind]
      if (!available[kind] || seats.size >= bowlSeats[s.bowls[kind].level]) continue
      if (journeys.has(s.rats[index]) && !leaving.has(index) && !interruptible.has(index)) continue
      leaving.delete(index)
      interruptible.delete(index)
      let seat = 0
      while (seats.has(seat)) seat++
      groups[kind].push(walk(s, index, time, kind, layout[kind + 'Bowl'], seat))
      seats.add(seat)
      available[kind]--
    }
    // 从落地点直接去盆边，没分到座位就在原地停顿后继续自由漫步。
    for (const index of leaving) clearJourney(s, index, time, 600)
    // 同批出发的鼠鼠一起开饭，避免近处的鼠鼠在同伴到达前就离开。
    for (const routes of Object.values(groups)) {
      if (routes.length < 2) continue
      const arrival = Math.max(...routes.map(route => route.arrival))
      for (const route of routes) route.arrival = arrival
    }
  }

  function advanceRat(s, pet, index, time, online, periodDef) {
    pet.age++
    pet.petTimer = Math.max(0, pet.petTimer - 1)
    pet.giftTimer = Math.max(0, pet.giftTimer - 1)
    pet.foodTimer = Math.max(0, pet.foodTimer - 1)
    pet.waterTimer = Math.max(0, pet.waterTimer - 1)
    const route = journeys.get(pet)
    const sleeping = online && behaviorEngine.isSleepingRoute(route)
    const energy = Number.isFinite(pet.energy) ? pet.energy : data.sim.defaultEnergy
    const mod = behaviorEngine.getModifiers(pet)
    const metabolism = ratMetabolismFactor(pet)
    const gameMinutes = data.sim.gameMinutesPerRealSecond || 1
    const periodDrainScale = (periodDef && periodDef.energyDrainScale) || 1
    const traitDrainScale = mod.energyDrainScale || 1

    if (online) {
      offlineSleepState.delete(pet)
      if (sleeping) {
        const behaviorDef = route && route.behavior ? data.behaviors[route.behavior] : null
        const recoverRate = (behaviorDef && behaviorDef.energyRate > 0)
          ? behaviorDef.energyRate
          : (route && route.rest ? data.sim.energyRecoverFurniture : data.sim.energyRecoverFloor)
        pet.energy = clamp(energy + recoverRate * gameMinutes)
      } else {
        const behaviorDef = route && route.behavior ? data.behaviors[route.behavior] : null
        const baseDrain = behaviorDef && behaviorDef.energyRate < 0
          ? Math.abs(behaviorDef.energyRate)
          : data.sim.energyDrainBase
        pet.energy = clamp(energy - baseDrain * periodDrainScale * traitDrainScale * metabolism * gameMinutes)
      }
    } else {
      // 离线滞回模拟：达到困意阈值后进入一轮完整离线小睡，睡饱到 85~92 再继续活动。
      const sleepThreshold = (periodDef && periodDef.sleepThreshold) || 35
      const isRestPeriod = periodDef && (periodDef.id === 'day' || periodDef.id === 'lateNight')
      let offSleep = Boolean(offlineSleepState.get(pet))
      if (!offSleep && (energy <= sleepThreshold || (isRestPeriod && energy < 55))) {
        offSleep = true
      } else if (offSleep && energy >= (isRestPeriod ? 92 : 85)) {
        offSleep = false
      }
      offlineSleepState.set(pet, offSleep)
      if (offSleep) {
        pet.energy = clamp(energy + (isRestPeriod ? 2.2 : 1.8) * gameMinutes)
      } else {
        const offlineDrain = data.sim.energyDrainBase * 0.55 * periodDrainScale * traitDrainScale * metabolism
        pet.energy = clamp(energy - offlineDrain * gameMinutes)
      }
    }

    const sleepingNow = online ? sleeping : Boolean(offlineSleepState.get(pet))
    const decayUnit = sleepingNow ? (data.sim.sleepDecayScale || 0.6) : 1
    const nextDecay = (needDecayProgress.get(pet) || 0) + decayUnit
    if (nextDecay >= needDecaySeconds) {
      needDecayProgress.set(pet, nextDecay - needDecaySeconds)
      pet.food = clamp(pet.food - data.sim.foodDecay)
      pet.water = clamp(pet.water - data.sim.waterDecay)
    } else {
      needDecayProgress.set(pet, nextDecay)
    }
    if (pet.age % data.sim.healthTickSeconds === 0) {
      if (pet.food < 20 || pet.water < 20 || s.floors[s.room].dirt >= data.sim.maxRoomDirt) {
        pet.health = Math.max(1, pet.health - 1)
        pet.love = clamp(pet.love - 0.4)
      } else if (pet.food >= 40 && pet.water >= 40) {
        pet.health = clamp(pet.health + 1)
      }
    }
  }

  function ratStatusInfo(s, index, time = s.time) {
    const pet = s.rats[index]
    if (!pet) return { label: '自由活动', sleeping: false, sleepMinutes: 0, energy: 80 }
    const energy = Number.isFinite(pet.energy) ? Math.round(pet.energy) : data.sim.defaultEnergy
    const route = journeys.get(pet)
    const periodId = timeInfo(s).period
    const sleepThreshold = (data.timePeriods && data.timePeriods[periodId] && data.timePeriods[periodId].sleepThreshold) || 35
    if (route && behaviorEngine.isSleepingRoute(route)) {
      const startAt = route.rest ? route.arrival + 1000 : route.arrival
      const sleptMs = Math.max(0, time - startAt)
      const sleepMinutes = Math.floor((sleptMs / 1000) * (data.sim.gameMinutesPerRealSecond || 1))
      let place = '地板上'
      if (route.rest) place = pieceName(route.rest.id) + '上'
      else if (route.behavior === 'cuddle_pile') place = '贴贴鼠球里'
      else if (route.behavior === 'belly_sleep') place = '安逸深睡中'
      const suffix = sleepMinutes > 0 ? '（已睡 ' + sleepMinutes + ' 分钟）' : ''
      const labelText = route.behavior === 'belly_sleep'
        ? '正在安逸深睡' + suffix
        : '正在' + place + '小睡' + suffix
      return { label: labelText, shortLabel: '小睡中', sleeping: true, sleepMinutes, energy }
    }
    if (energy <= sleepThreshold) {
      return { label: '有点犯困', shortLabel: '有点犯困', sleeping: false, sleepMinutes: 0, energy }
    }
    if (energy >= 75) {
      return { label: '精力充沛', shortLabel: '精力充沛', sleeping: false, sleepMinutes: 0, energy }
    }
    return { label: '自由活动', shortLabel: '自由活动', sleeping: false, sleepMinutes: 0, energy }
  }

  // 每只鼠鼠独立成长，房间按有鼠鼠放风的总时长结算脏污和磨牙玩具互动。
  function advance(s, now, random = Math.random) {
    const elapsed = Math.floor((now - s.time) / 1000)
    if (elapsed < 0) {
      s.time = now
      s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet) })
    }
    if (elapsed <= 0) return
    const seconds = Math.min(elapsed, data.sim.maxOfflineSeconds)
    const start = s.time
    s.time += elapsed * 1000
    const floor = s.floors[s.room]
    const layout = layoutFor(s)
    const online = seconds <= 5
    let depletedProps = 0
    let event
    for (let i = 0; i < seconds; i++) {
      const time = start + (i + 1) * 1000
      advanceClock(s, data.sim.gameMinutesPerRealSecond || 1)
      const periodDef = data.timePeriods && data.timePeriods[timeInfo(s).period]
      advanceMeals(s, time, layout)
      const behaviorEvent = behaviorEngine.advanceBehaviors(s, time, layout, random, online)
      if (behaviorEvent) event = behaviorEvent
      s.rats.forEach((pet, idx) => advanceRat(s, pet, idx, time, online, periodDef))
      s.outside++
      const canUseLitter = hasAvailableLitter(s, layout)
      const litterFullInRoom = sharedRoom(s, 'litterBox') === s.room && Boolean(layout.litterBox) && !canUseLitter
      if (s.outside % data.sim.dirtInterval === 0 && (canUseLitter || floor.dirt < data.sim.maxRoomDirt)) {
        const awakeRats = []
        const awakeFloorRats = []
        s.rats.forEach((_, idx) => {
          if (isRatAsleep(s, idx, time, online)) return
          awakeRats.push(idx)
          if (!ratMotion(s, idx, time).furniture) awakeFloorRats.push(idx)
        })
        const pool = awakeFloorRats.length ? awakeFloorRats : awakeRats
        if (pool.length) {
          if (canUseLitter) {
            const freePool = pool.filter(idx => !journeys.has(s.rats[idx]))
            const pooper = (freePool.length ? freePool : pool)[Math.floor(random() * (freePool.length ? freePool.length : pool.length))]
            if (online && freePool.length) {
              behaviorEngine.startLitterUse(s, pooper, time, layout, 'dirt')
            } else {
              const ev = depositLitter(s, pooper, 'dirt', time, random)
              if (ev) event = ev
            }
          } else {
            const pooper = pool[Math.floor(random() * pool.length)]
            addDrop(s, 'dirt', pooper, time, random)
            event = litterFullInRoom ? { kind: 'litter_full' } : { kind: 'dirt' }
          }
        }
      }
      if (s.outside % data.sim.chewInterval === 0) {
        if (online) {
          const started = behaviorEngine.triggerChew(s, time, layout, random)
          if (started) event = started
        } else {
          const fallback = offlineChew(s, random)
          if (fallback) {
            if (fallback.kind === 'prop_used') depletedProps++
            event = fallback
          }
        }
      }
      const giftInterval = Math.max(10, data.sim.giftInterval - roomComfort(s).giftReduce)
      s.rats.forEach((pet, idx) => {
        if (pet.age % giftInterval !== 0) return
        const prevFloorRewards = floor.rewards
        const prevLitterTotal = litterCount(s)
        if (gift(s, pet, time, idx, random, online)) {
          if (floor.rewards > prevFloorRewards) {
            event = litterFullInRoom ? { kind: 'litter_full' } : { kind: 'gift' }
          } else if (litterCount(s) > prevLitterTotal && litterCount(s) >= litterCapacity(s)) {
            event = { kind: 'litter_full' }
          }
        }
      })
    }
    if (elapsed > seconds) s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet) })
    return seconds > 30 ? { kind: 'return', seconds, depletedProps } : event
  }

  function interactRat(s, index, now = s.time, random = Math.random) {
    if (!s.rats[index]) return null
    s.active = index
    const pet = s.rats[index]
    const layout = layoutFor(s)
    const effect = behaviorEngine.onPetInteract(s, index, now, layout, random)
    effect.gift = effect.sleepPet ? false : gift(s, pet, now, index, random, true)
    return effect
  }

  function tapFloor(s, x, depth, now = s.time, random = Math.random) {
    return behaviorEngine.onFloorTap(s, x, depth, now, layoutFor(s), random)
  }

  function care(s, action, spotIndex = null, now = s.time) {
    const floor = s.floors[s.room]
    const pet = s.rats[s.active]
    if (action === 'collect') {
      if (!floor.rewards) return
      floor.rewards--
      if (Array.isArray(floor.rewardSpots) && floor.rewardSpots.length) {
        const removeAt = Number.isInteger(spotIndex) && spotIndex >= 0 && spotIndex < floor.rewardSpots.length
          ? spotIndex : floor.rewardSpots.length - 1
        floor.rewardSpots.splice(removeAt, 1)
      }
      s.coins += data.sim.rewardCoins
      return { text: '开心便便 +' + data.sim.rewardCoins, icon: 6 }
    }
    if (action === 'collectLitter') {
      if (!s.litter || sharedRoom(s, 'litterBox') !== s.room) return { text: '请先在房间里摆放鼠鼠厕所' }
      const dirt = s.litter.dirt || 0
      const rewards = s.litter.rewards || 0
      const total = dirt + rewards
      if (!total) return { text: '厕所干干净净啦！' }
      s.litter.dirt = 0
      s.litter.rewards = 0
      const coins = rewards * data.sim.rewardCoins
      if (coins) s.coins += coins
      if (dirt > 0) {
        for (const rat of s.rats) rat.health = clamp(rat.health + 5)
      }
      const text = coins
        ? '已清空厕所！收获开心便便 +' + coins
        : '已收集清空 ' + total + ' 颗便便！'
      return { text, icon: coins ? 6 : 3, collected: total, coins }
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
      return interactRat(s, s.active, s.time)
    } else if (action === 'clean') {
      if (!floor.dirt) return { text: '地板亮晶晶！' }
      floor.dirt = 0
      floor.dirtSpots = []
      for (const rat of s.rats) rat.health = clamp(rat.health + 5)
      effect = { text: '打扫干净啦！', icon: 3 }
    } else return
    if (pet.food >= 40 && pet.water >= 40) pet.health = clamp(pet.health + 2)
    effect.gift = gift(s, pet, now, s.active)
    return effect
  }


  function enter(s, index, now = s.time, random = Math.random) {
    const room = rooms[index]
    if (!room || index > s.unlocked) return false
    if (index === s.unlocked) {
      if (s.coins < room.price) return false
      s.coins -= room.price
      s.unlocked++
      const base = room.furniture[0]
      s.owned[base] = 1
    }
    if (s.room !== index) {
      s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet) })
    }
    s.room = index
    behaviorEngine.onRoomSwitch(s, now, layoutFor(s), random)
    return true
  }

  function price(s, id) {
    const item = itemDef(id)
    if (!item) return 0
    if (item.repeatable) return item.price
    if (!(id in s.owned)) return item.price
    return 0
  }

  function buy(s, id) {
    const def = items[id]
    if (!def) return false
    if (id !== 'ball' && !rooms[s.room].furniture.includes(id)) return false
    if (def.shared && !(id in s.owned)) return false
    return payForItem(s, id)
  }

  function payForItem(s, id) {
    const cost = price(s, id)
    if (!cost || cost > s.coins) return false
    s.coins -= cost
    s.owned[id] = 1
    return true
  }

  function buyFood(s, amount = 12) {
    const pack = data.economy.foodPacks.find(entry => entry.amount === amount)
    const cost = pack ? pack.price : Math.ceil(amount / 4)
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

  function upgradeLitter(s) {
    if (sharedRoom(s, 'litterBox') !== s.room) return false
    const litter = s.litter
    if (!litter || litter.level >= litterCaps.length - 1) return false
    const cost = litterCosts[litter.level]
    if (s.coins < cost) return false
    s.coins -= cost
    litter.level++
    return true
  }

  function stage(s) {
    const stages = data.sim.stages
    for (let i = stages.length - 1; i >= 0; i--) {
      if (s.age >= stages[i].minAge) return stages[i].name
    }
    return stages[0].name
  }

  function growth(pet) {
    const stages = data.sim.stages
    for (let i = stages.length - 1; i >= 0; i--) {
      if (pet.age >= stages[i].minAge) return stages[i].growth
    }
    return stages[0].growth
  }

  function bondStage(pet) {
    const stages = data.sim.bondStages
    const bond = pet.bond || 0
    for (let i = stages.length - 1; i >= 0; i--) {
      if (bond >= stages[i].minBond) return stages[i].name
    }
    return stages[0].name
  }

  function traitLabel(pet) {
    const primary = data.traits[pet.traits && pet.traits.primary]
    const secondary = pet.traits && pet.traits.secondary ? data.traits[pet.traits.secondary] : null
    if (!primary) return '温顺'
    return secondary ? primary.name + ' · ' + secondary.name : primary.name
  }

  function renameRat(s, index, nextName) {
    const pet = s.rats[index]
    if (!pet || typeof nextName !== 'string') return false
    const trimmed = nextName.trim().slice(0, 6)
    if (!trimmed) return false
    pet.name = trimmed
    return true
  }

  function breed(s, parentAId, parentBId, random = Math.random, babyName = null) {
    if (s.rats.length >= data.sim.maxRats) return null
    const parentA = s.rats.find(pet => pet.id === parentAId)
    const parentB = s.rats.find(pet => pet.id === parentBId)
    if (!parentA || !parentB || parentA === parentB) return null
    const inherited = behaviorEngine.inheritGenes(parentA, parentB, random)
    const id = 'rat_' + s.nextRatId++
    const defaultName = '小' + data.coats[inherited.coat].name[0] + s.nextRatId
    const baby = newRat(0, id, {
      coat: inherited.coat,
      starter: null,
      name: babyName ? String(babyName).trim().slice(0, 6) || defaultName : defaultName,
      gender: inherited.gender,
      generation: inherited.generation,
      parents: inherited.parents,
      traits: inherited.traits,
      behaviorGenes: inherited.behaviorGenes,
      energy: defaultEnergyForIndex(s.rats.length),
      discovered: [],
      bond: 5
    })
    s.rats.push(baby)
    return baby
  }

  return {
    data, rooms, items, stats, profiles, adoptionCost, adopt, needsCare, bowlCaps, bowlSeats, bowlCosts, buyFood, upgradeBowl,
    litterCaps, litterCosts, litterCount, litterCapacity, upgradeLitter,
    restore, happy, advance, ratMotion, care, enter, price, buy, stage, growth, bondStage, traitLabel,
    advanceClock, timeInfo, ratStatusInfo,
    interactRat, tapFloor, renameRat, breed, behaviorSummary: behaviorEngine.behaviorSummary,
    behaviorWeight: behaviorEngine.behaviorWeight, isSleepingRoute: behaviorEngine.isSleepingRoute,
    baseType, itemDef, pieceName, getDurability, consumeDurability, roomPropCount, nextPropInstanceId, roomComfort,
    pieces, pieceView, decorNames, boundPosition, fits, suggest, layoutFor, commitLayout, bowlRoom, sharedRoom
  }
}

if (typeof module !== 'undefined') module.exports = createModel

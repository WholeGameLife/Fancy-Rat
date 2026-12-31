'use strict'

function createModel(injectedData, injectedBehaviorFactory) {
  const data = injectedData || (typeof GAME_DATA !== 'undefined' ? GAME_DATA : require('./data.js'))
  const behaviorFactory = injectedBehaviorFactory ||
    (typeof createBehaviorEngine !== 'undefined' ? createBehaviorEngine : require('./behaviors.js'))
  const navigationFactory = typeof createNavigation !== 'undefined' ? createNavigation : require('./navigation.js')
  const navigation = navigationFactory(baseType, pieceView)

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
        currency: def.currency || 'coins',
        sale: def.sale,
        attraction: def.attraction,
        durability: def.durability,
        bowl: def.bowl,
        styles: def.styles,
        beds: def.beds,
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
        sheet: def.placement.sheet,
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
    if (!view) return { sheet: piece.sheet, crop: piece.crop, width: piece.width, turn, angle: turn * Math.PI / 2 }
    if (turn === 1 || turn === 3) {
      return { sheet: piece.sheet || 'side', crop: view.side, width: view.sideWidth, flip: turn === 3, turn, angle: turn === 1 ? -Math.PI / 2 : Math.PI / 2 }
    }
    if (turn === 2) return { sheet: piece.sheet || 'back', crop: view.back, width: view.backWidth || piece.width, turn, angle: Math.PI }
    return { sheet: piece.sheet || 'pieces', crop: piece.crop, width: piece.width, turn, angle: 0 }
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
        secrets.removePiece(state, roomIndex, id)
        delete floor.props[id]
        if (floor.layout) delete floor.layout[id]
        state.rats.forEach((pet, index) => {
          const route = journeys.get(pet)
          if (route && route.room === roomIndex && (route.targetId === id || (route.rest && route.rest.id === id))) {
            clearJourney(state, index, time, 600)
          }
        })
      }
      return remaining
    }
    if (id in state.owned) return 1
    return 0
  }

  function roomComfort(state, roomIndex = state.room) {
    const room = rooms[roomIndex]
    const stored = state.storedFurniture || {}
    let total = 0
    for (const id of room.furniture) {
      const def = items[id]
      if (def && def.comfort && id in state.owned && !stored[id] &&
          (!def.shared || sharedRoom(state, id) === roomIndex)) total += def.comfort
    }
    // 地板堆满后暂时失去温馨加速，清扫后马上恢复。
    const dirty = state.floors[roomIndex].dirt >= data.sim.maxRoomDirt
    const giftReduce = dirty ? 0 : Math.min(
      data.sim.maxComfortGiftReduce,
      Math.floor(total / data.sim.comfortGiftStep) * data.sim.comfortGiftReduce
    )
    return { total, giftReduce }
  }

  function giftInterval(s, pet) {
    const room = petRoom(s, pet)
    const delay = s.floors[room].dirt >= data.sim.maxRoomDirt ? 10 : 0
    return Math.max(data.sim.giftCooldown, data.sim.giftInterval + delay -
      roomComfort(s, room).giftReduce - bondBonus(pet).giftReduce)
  }

  const zoneRules = [
    { key: 'play', name: '游戏角', hint: '把球和纸箱窝摆在一起', effect: '更爱玩球、躲猫猫',
      anchor: 'cardboardBox', matches: item => item.tags.includes('toy') },
    { key: 'sleep', name: '安睡角', hint: '把小花夜灯放在睡处旁', effect: '更爱在灯下睡，容易贴贴',
      anchor: 'lamp', matches: item => item.tags.includes('rest') },
    { key: 'meal', name: '聚餐角', hint: '把食盆和水盆摆在一起', effect: '更爱理毛，同餐亲密度 +1',
      anchor: 'foodBowl', matches: item => item.bowl === 'water' }
  ]

  // 编辑预览和鼠鼠行为共用落脚点距离，按实例匹配可重复摆放的纸箱。
  function activityZones(layout) {
    const ids = Object.keys(layout).filter(id => itemDef(id))
    const zones = {}
    for (const rule of zoneRules) {
      const anchors = ids.filter(id => baseType(id) === rule.anchor)
      const members = new Set()
      for (const anchor of anchors) {
        const a = layout[anchor]
        for (const id of ids) {
          if (!rule.matches(itemDef(id))) continue
          const p = layout[id]
          if (Math.hypot(a.x - p.x, (a.depth - p.depth) * 390) > 135) continue
          members.add(anchor)
          members.add(id)
        }
      }
      if (members.size) zones[rule.key] = { ...rule, members }
    }
    return zones
  }

  function zoneHint(id) {
    const item = itemDef(id)
    const rule = item && zoneRules.find(r => baseType(id) === r.anchor || r.matches(item))
    return rule ? rule.hint + ' · ' + rule.name : ''
  }

  function roomPieces(state, index = state.room) {
    const room = rooms[index]
    const stored = state.storedFurniture || {}
    const list = room.decor.concat(room.furniture.filter(id =>
      items[id].shared ? sharedRoom(state, id) === index : (id in state.owned && !stored[id])))
    for (const id of data.economy.toyShopItems) {
      if (items[id] && items[id].shared && !stored[id] && !list.includes(id) && sharedRoom(state, id) === index) {
        list.push(id)
      }
    }
    const props = (state.floors[index] && state.floors[index].props) || {}
    for (const instanceId of Object.keys(props)) list.push(instanceId)
    return list
  }

  function furnitureRoom(id) {
    const type = baseType(id)
    const def = items[type]
    if (!def || def.shared || def.repeatable) return -1
    return rooms.findIndex(room => room.furniture.includes(type))
  }

  function isCoreFurniture(id) {
    const type = baseType(id)
    return rooms.some(room => room.furniture[0] === type)
  }

  function canStorePiece(state, id) {
    const type = baseType(id)
    const def = items[type]
    if (!def) return { ok: false, reason: '房间固定装饰不可收纳' }
    if (def.bowl || def.litter) return { ok: false, reason: def.name + '是必备容器，不可收纳' }
    if (isCoreFurniture(type)) return { ok: false, reason: def.name + '是房间初始核心家具，不可收纳' }
    if (def.repeatable) {
      const floor = state.floors[state.room]
      if (!floor || !floor.props || !(id in floor.props)) return { ok: false, reason: '当前房间未找到该道具' }
      return { ok: true, bucket: 'misc' }
    }
    if (!(type in state.owned)) return { ok: false, reason: '尚未拥有该家具' }
    if (state.storedFurniture && state.storedFurniture[type]) return { ok: false, reason: '已在仓库中' }
    return { ok: true, bucket: 'furniture' }
  }

  function storePiece(state, id, roomIndex = state.room, time = state.time) {
    const check = canStorePiece(state, id)
    if (!check.ok) return check
    const type = baseType(id)
    const floor = state.floors[roomIndex]
    if (!floor) return { ok: false, reason: '房间不存在' }
    secrets.removePiece(state, roomIndex, id)
    if (check.bucket === 'misc') {
      delete floor.props[id]
      if (floor.layout) delete floor.layout[id]
      if (!state.miscStock) state.miscStock = {}
      state.miscStock[type] = (state.miscStock[type] || 0) + 1
    } else {
      if (!state.storedFurniture) state.storedFurniture = {}
      state.storedFurniture[type] = 1
      if (floor.layout) delete floor.layout[type]
    }
    state.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (!route || route.room !== roomIndex) return
      if ((route.rest && route.rest.id === id) || route.targetId === id) {
        clearJourney(state, index, time, 600)
      }
    })
    return { ok: true, bucket: check.bucket, id, type, name: pieceName(id) }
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

  function layoutFor(state, roomIndex = state.room) {
    const stored = (state.floors[roomIndex] && state.floors[roomIndex].layout) || {}
    const layout = {}
    for (const id of roomPieces(state, roomIndex)) {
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

  function commitLayout(state, layout, purchase, time = state.time, options = null) {
    const ids = roomPieces(state)
    const fromStorage = options && options.fromStorage ? options.fromStorage : null
    if (purchase && fromStorage) return false
    const purchaseType = purchase ? baseType(purchase) : null
    const purchaseDef = purchaseType ? items[purchaseType] : null
    const storageType = fromStorage ? baseType(fromStorage) : null
    const storageDef = storageType ? items[storageType] : null
    if (purchase) {
      if (!purchaseDef || !onSale(state, purchaseType)) return false
      if (purchaseDef.repeatable) {
        const existingProps = (state.floors[state.room] && state.floors[state.room].props) || {}
        if (purchase in existingProps || roomPropCount(state) >= data.sim.maxRoomProps) return false
      } else if (purchaseDef.shared) {
        if (purchase in state.owned) return false
      } else {
        if (purchase in state.owned || !rooms[state.room].furniture.includes(purchase)) return false
      }
      ids.push(purchase)
    }
    if (fromStorage) {
      if (!storageDef) return false
      if (storageDef.repeatable) {
        const existingProps = (state.floors[state.room] && state.floors[state.room].props) || {}
        const count = (state.miscStock && state.miscStock[storageType]) || 0
        if (count <= 0 || fromStorage in existingProps || roomPropCount(state) >= data.sim.maxRoomProps) return false
      } else {
        const storedCount = (state.storedFurniture && state.storedFurniture[fromStorage]) || 0
        if (storedCount <= 0 || !(fromStorage in state.owned)) return false
        if (!storageDef.shared && !rooms[state.room].furniture.includes(fromStorage)) return false
      }
      ids.push(fromStorage)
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
        if (!pay(state, purchaseDef)) return false
        const floor = state.floors[state.room]
        if (!floor.props) floor.props = {}
        floor.props[purchase] = purchaseDef.durability
        const seq = Number(purchase.split('#')[1])
        state.nextPropId = Math.max((state.nextPropId || 1) + 1, Number.isSafeInteger(seq) ? seq + 1 : 1)
      } else if (purchaseDef.styles) {
        if (!equipContainer(state, purchase, options && options.style)) return false
      } else if (!payForItem(state, purchase)) {
        return false
      }
    }
    if (fromStorage) {
      if (storageDef.repeatable) {
        state.miscStock[storageType] = Math.max(0, (state.miscStock[storageType] || 0) - 1)
        if (!state.miscStock[storageType]) delete state.miscStock[storageType]
        const floor = state.floors[state.room]
        if (!floor.props) floor.props = {}
        floor.props[fromStorage] = storageDef.durability
        const seq = Number(fromStorage.split('#')[1])
        state.nextPropId = Math.max((state.nextPropId || 1) + 1, Number.isSafeInteger(seq) ? seq + 1 : 1)
      } else {
        delete state.storedFurniture[fromStorage]
      }
    }
    state.floors[state.room].layout = checked
    if (purchase || fromStorage) secrets.newPiece(state, purchase || fromStorage)
    refreshPaths(state, time)
    state.rats.forEach((pet, index) => {
      const route = journeys.get(pet)
      if (route && route.room !== state.room) return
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
        if (route.behavior === 'use_litter') {
          const next = checked.litterBox
          if (!next) {
            clearJourney(state, index, time, 600)
          } else if (!route.targetPos || next.x !== route.targetPos.x || next.depth !== route.targetPos.depth || next.turn !== route.targetPos.turn) {
            behaviorEngine.startLitterUse(state, index, time, checked, route.dropKind || 'dirt')
          }
          return
        }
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
  const containerIds = Object.keys(items).filter(id => items[id].styles)
  const basePortions = items.foodBowl.styles[0].capacity
  const clamp = value => Math.max(0, Math.min(100, value))
  const snackIds = Object.keys(data.snacks || {})
  const ingredientIds = Object.keys(data.ingredients || {})
  const dishIds = Object.keys(data.dishes || {})
  const signatureDishIds = dishIds.filter(id => !data.dishes[id].fallback)
  const validRecipeCount = count => Number.isInteger(count) && count > 0 && count <= signatureDishIds.length
  const tasteKeys = ['favorite', 'like', 'neutral', 'dislike']
  const recipeLookup = {}
  for (const id of signatureDishIds) {
    const key = data.dishes[id].recipe.slice().sort().join('+')
    recipeLookup[key] = id
  }

  function rollFromWeights(weightMap, random = Math.random) {
    const entries = Object.entries(weightMap)
    const total = entries.reduce((sum, [, w]) => sum + w, 0)
    let roll = random() * total
    for (const [key, w] of entries) {
      roll -= w
      if (roll <= 0) return key
    }
    return entries[entries.length - 1][0]
  }

  function pickAppetiteArchetype(primaryTrait, random = Math.random) {
    const probs = {}
    for (const [id, def] of Object.entries(data.appetiteArchetypes)) probs[id] = def.prob
    if (primaryTrait === 'affectionate' || primaryTrait === 'brave') {
      probs.foodie += 0.06
      probs.picky = Math.max(0.05, probs.picky - 0.04)
      probs.gourmet = Math.max(0.04, probs.gourmet - 0.02)
    } else if (primaryTrait === 'timid' || primaryTrait === 'smart') {
      probs.foodie = Math.max(0.08, probs.foodie - 0.06)
      probs.picky += 0.04
      probs.gourmet += 0.02
    }
    return rollFromWeights(probs, random)
  }

  function enforceTasteGuarantees(snackTastes, dishTastes, random = Math.random) {
    if (snackTastes.cheesePlatter === 'dislike') snackTastes.cheesePlatter = 'neutral'
    if (snackIds.length && !snackIds.some(id => snackTastes[id] === 'favorite')) {
      const pick = snackIds[Math.floor(random() * snackIds.length)]
      snackTastes[pick] = 'favorite'
    }
    if (signatureDishIds.length && !signatureDishIds.some(id => dishTastes[id] === 'favorite')) {
      const pick = signatureDishIds[Math.floor(random() * signatureDishIds.length)]
      dishTastes[pick] = 'favorite'
    }
  }

  function generateTastes(primaryTrait, random = Math.random) {
    const appetite = pickAppetiteArchetype(primaryTrait, random)
    const weights = data.appetiteArchetypes[appetite].weights
    const snackTastes = {}
    const dishTastes = {}
    for (const id of snackIds) {
      let taste = rollFromWeights(weights, random)
      if (data.snacks[id].noDislike && taste === 'dislike') taste = 'neutral'
      snackTastes[id] = taste
    }
    for (const id of dishIds) {
      dishTastes[id] = rollFromWeights(weights, random)
    }
    enforceTasteGuarantees(snackTastes, dishTastes, random)
    return { appetite, snackTastes, dishTastes }
  }

  function inheritTastes(parentA, parentB, primaryTrait, random = Math.random) {
    const rollArch = random()
    const appetite = rollArch < 0.4 && parentA && data.appetiteArchetypes[parentA.appetite]
      ? parentA.appetite
      : rollArch < 0.8 && parentB && data.appetiteArchetypes[parentB.appetite]
        ? parentB.appetite
        : pickAppetiteArchetype(primaryTrait, random)
    const weights = data.appetiteArchetypes[appetite].weights
    const snackTastes = {}
    const dishTastes = {}
    for (const id of snackIds) {
      const r = random()
      let taste = r < 0.35 && parentA && parentA.snackTastes && parentA.snackTastes[id]
        ? parentA.snackTastes[id]
        : r < 0.7 && parentB && parentB.snackTastes && parentB.snackTastes[id]
          ? parentB.snackTastes[id]
          : rollFromWeights(weights, random)
      if (data.snacks[id].noDislike && taste === 'dislike') taste = 'neutral'
      snackTastes[id] = taste
    }
    for (const id of dishIds) {
      const r = random()
      dishTastes[id] = r < 0.35 && parentA && parentA.dishTastes && parentA.dishTastes[id]
        ? parentA.dishTastes[id]
        : r < 0.7 && parentB && parentB.dishTastes && parentB.dishTastes[id]
          ? parentB.dishTastes[id]
          : rollFromWeights(weights, random)
    }
    enforceTasteGuarantees(snackTastes, dishTastes, random)
    return { appetite, snackTastes, dishTastes }
  }

  function defaultTasteRewarded() {
    return { firstFav: false, halfSnack: false, allSnack: false, halfDish: false, allDish: false }
  }

  function computeTotalLove(s) {
    if (!s || !Array.isArray(s.rats)) return 0
    return Math.round(s.rats.reduce((sum, pet) => sum + (pet.love || 0), 0))
  }

  function tierForLove(loveValue) {
    let highest = 1
    for (const entry of data.snackTiers) {
      if (loveValue >= entry.loveRequired) highest = Math.max(highest, entry.tier)
    }
    return highest
  }

  function totalLoveInfo(s) {
    const current = computeTotalLove(s)
    const count = (s && Array.isArray(s.rats) && s.rats.length) || 1
    const avg = current / count
    const peak = Math.max(s && Number.isFinite(s.peakTotalLove) ? s.peakTotalLove : 0, current)
    const tier = Math.max(1, Math.min(5, (s && s.unlockedSnackTier) || 1))
    const nextTier = data.snackTiers.find(entry => entry.tier === tier + 1) || null
    const warmBonus = avg >= data.sim.warmHomeAvgLove
    return { current, avg, peak, tier, nextTier, warmBonus }
  }

  function syncLoveProgress(s) {
    if (!s) return null
    const current = computeTotalLove(s)
    if (!Number.isFinite(s.peakTotalLove) || current > s.peakTotalLove) {
      s.peakTotalLove = current
    }
    const prevTier = Number.isInteger(s.unlockedSnackTier) && s.unlockedSnackTier >= 1 ? s.unlockedSnackTier : 1
    const reached = tierForLove(s.peakTotalLove)
    if (reached > prevTier) {
      s.unlockedSnackTier = reached
      const tierDef = data.snackTiers.find(entry => entry.tier === reached)
      return {
        kind: 'snack_tier_unlock',
        tier: reached,
        tierName: tierDef ? tierDef.name : 'Lv.' + reached,
        loveRequired: tierDef ? tierDef.loveRequired : 0
      }
    }
    s.unlockedSnackTier = prevTier
    return null
  }

  function litterCount(s) {
    if (!s || !s.litter) return 0
    return (s.litter.dirt || 0) + (s.litter.rewards || 0)
  }

  function litterCapacity(s) {
    return containerStyle(s, 'litterBox').capacity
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

  function emptyJournal() {
    return { entries: [], last: {}, nextId: 1, unread: false }
  }

  // 同一件事只存一份快照，相册与日记各自轮换。收藏的照片优先保留。
  function trimJournal(book) {
    let photos = 0
    let notes = 0
    for (const entry of book.entries) {
      if (entry.photo && entry.starred) photos++
      if (entry.diary && ++notes > data.sim.diaryLimit) entry.diary = false
    }
    for (const entry of book.entries) {
      if (entry.photo && !entry.starred && ++photos > data.sim.albumLimit) entry.photo = false
    }
    book.entries = book.entries.filter(entry => entry.photo || entry.diary)
  }

  function restoreJournal(s) {
    const saved = s.journal
    const book = emptyJournal()
    s.journal = book
    if (!saved || !Array.isArray(saved.entries)) {
      remember(s, 'resume', [s.rats[s.active]])
      return
    }
    const ids = new Set()
    const rats = new Set(s.rats.map(pet => pet.id))
    for (const entry of saved.entries) {
      if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id) ||
          typeof entry.kind !== 'string' || !Object.prototype.hasOwnProperty.call(data.memories, entry.kind) ||
          !Number.isSafeInteger(entry.day) || entry.day < 1 || !Number.isInteger(entry.minute) ||
          entry.minute < 0 || entry.minute >= 1440 || !Number.isInteger(entry.room) || !rooms[entry.room] ||
          typeof entry.title !== 'string' || typeof entry.text !== 'string' ||
          !Array.isArray(entry.subjects) || entry.subjects.length > s.rats.length) continue
      const subjects = entry.subjects.filter(p => p && rats.has(p.id) && typeof p.name === 'string' &&
        Number.isInteger(p.coat) && data.coats[p.coat] && Number.isFinite(p.growth) && p.growth > 0 &&
        typeof p.pose === 'string' && Object.prototype.hasOwnProperty.call(data.art.clips, p.pose))
      if (subjects.length !== entry.subjects.length) continue
      ids.add(entry.id)
      book.nextId = Math.max(book.nextId, entry.id + 1)
      book.entries.push({ ...entry, subjects, photo: entry.photo === true, diary: entry.diary === true,
        starred: entry.photo === true && entry.starred === true })
    }
    book.entries.sort((a, b) => b.id - a.id)
    trimJournal(book)
    book.unread = saved.unread === true
    for (const [key, stamp] of Object.entries(saved.last || {})) {
      if (key.startsWith('[') && Number.isSafeInteger(stamp) && stamp >= 0) book.last[key] = stamp
    }
  }

  const memoryLabels = {
    anniversary: '纪念日', welcome: '纪念日', birth: '纪念日', growth: '成长',
    habit: '小秘密', hoard: '小秘密', midnight: '小秘密', mischief: '小秘密', rare: '难得一见',
    favorite: '最爱', friend: '友谊', recipe: '新发现', room: '新发现', nest: '筑巢'
  }

  function memoryLabel(entry) {
    if (memoryLabels[entry.kind]) return memoryLabels[entry.kind]
    if (entry.first) return '第一次'
    if (entry.subjects.length > 2) return '全家时光'
    if (entry.subjects.length === 2) return '双鼠时光'
    return '日常'
  }

  function isHighlight(entry) {
    return entry.first === true || ['welcome', 'birth', 'growth', 'anniversary', 'rare', 'friend', 'favorite', 'habit'].includes(entry.kind) ||
      (entry.kind === 'nest' && entry.subjects.length > 1) || (entry.kind === 'manual' && entry.wholeFamily === true)
  }

  function remember(s, kind, pets, options = {}) {
    const rule = data.memories[kind]
    const book = s.journal
    const { day, minute } = s.clock
    const stamp = day * 1440 + minute
    const keyParts = [kind, ...pets.map(p => p.id).sort()]
    if (options.habit) keyParts.push(options.habit)
    const key = JSON.stringify(keyParts)
    const previous = book.last[key]
    if (previous !== undefined && stamp - previous < rule.interval) return null
    const photo = rule.album === '每次' || (rule.album === '首次' && previous === undefined)
    if (kind === 'manual' && !photo) return null
    if (!photo && !rule.diary) return null
    const room = options.room === undefined ? (pets.length ? petRoom(s, pets[0]) : s.room) : options.room
    const values = { 鼠鼠: pets.length ? pets[0].name : '大家', 伙伴: pets[1] ? pets[1].name : '伙伴们',
      房间: rooms[room].name, 详情: options.detail || '' }
    const subjects = pets.map((pet, i) => ({
      id: pet.id, name: pet.name, coat: pet.coat, growth: growth(pet), accessory: pet.accessory,
      pose: options.poses && Object.prototype.hasOwnProperty.call(data.art.clips, options.poses[i])
        ? options.poses[i] : rule.pose
    }))
    const format = template => template.replace(/[{](鼠鼠|伙伴|房间|详情)[}]/g, (_, name) => values[name])
    const first = rule.album === '首次' && previous === undefined
    let title = format(rule.title)
    if (options.habit === 'feed') title = '它记得我在哪儿喂它'
    if (kind === 'cuddle_pile' && first) title = '第一次挤在一起睡'
    if (kind === 'nest' && pets.length > 1) title = '一起搭的窝'
    const wholeFamily = kind === 'manual' && pets.length === s.rats.length && pets.length > 1
    if (wholeFamily) title = '今天全家都在'
    const entry = {
      id: book.nextId++, kind, day, minute, room, subjects, theme: s.floors[room].theme,
      recordedAt: options.recordedAt === undefined ? s.time : options.recordedAt, first, wholeFamily, title, text: format(rule.text),
      photo, diary: rule.diary, starred: false, dish: options.dish || null
    }
    book.entries.unshift(entry)
    trimJournal(book)
    if (!entry.photo && !entry.diary) return null
    if (rule.interval || rule.album === '首次') book.last[key] = stamp
    book.unread = true
    return entry
  }

  function takePhoto(s, poses) {
    const pets = ratsInRoom(s).map(entry => entry.pet)
    if (!pets.length) return { text: '这个房间里还没有鼠鼠哦' }
    if (data.memories.manual.album === '关闭') return { text: '随手拍已关闭' }
    if (s.journal.entries.filter(entry => entry.starred).length >= data.sim.albumLimit) {
      return { text: '相册已被收藏占满，先取消一张收藏吧' }
    }
    const entry = remember(s, 'manual', pets, { poses })
    if (!entry) return { text: data.memories.manual.album === '首次' ? '已经收录过这组鼠鼠啦' : '刚拍过啦，稍后再试吧' }
    recordTask(s, 'photo')
    return { entry, text: '已收入回忆相册' }
  }

  const friendStages = data.sim.friendStages
  const maxFriendPoints = friendStages[friendStages.length - 1].minPoints
  const friendGains = {
    social_groom: data.sim.friendGroom,
    cuddle_pile: data.sim.friendCuddle,
    meal: data.sim.friendMeal,
    party: data.sim.friendParty
  }

  function pairKey(a, b) {
    return JSON.stringify([a.id, b.id].sort())
  }

  function restoreFriends(s) {
    const saved = s.friendships || {}
    s.friendships = {}
    for (let i = 0; i < s.rats.length; i++) {
      for (let j = 0; j < i; j++) {
        const key = pairKey(s.rats[i], s.rats[j])
        const record = saved[key]
        if (!record || !Number.isSafeInteger(record.points) || record.points < 0) continue
        const restored = { points: Math.min(record.points, maxFriendPoints) }
        for (const kind of Object.keys(friendGains)) {
          const count = record[kind]
          if (Number.isSafeInteger(count) && count > 0) restored[kind] = count
        }
        s.friendships[key] = restored
      }
    }
  }

  function friendship(s, a, b) {
    const record = s.friendships[pairKey(a, b)] || { points: 0 }
    let level = 0
    while (friendStages[level + 1] && record.points >= friendStages[level + 1].minPoints) level++
    return { ...record, stage: friendStages[level], next: friendStages[level + 1], level }
  }

  function friendList(s, pet) {
    return s.rats.filter(other => other !== pet)
      .map(other => ({ pet: other, ...friendship(s, pet, other) }))
      .sort((a, b) => b.points - a.points)
  }

  function recordFriendship(s, a, b, activity, bonus = 0) {
    const key = pairKey(a, b)
    const record = s.friendships[key] || { points: 0 }
    const before = friendship(s, a, b)
    record.points = Math.min(maxFriendPoints, record.points + friendGains[activity] + bonus)
    record[activity] = (record[activity] || 0) + 1
    s.friendships[key] = record
    if (activity === 'social_groom' || activity === 'cuddle_pile') remember(s, activity, [a, b])
    const gained = record.points - before.points
    if (!gained) return null
    const after = friendship(s, a, b)
    if (after.level > before.level) remember(s, 'friend', [a, b], { detail: after.stage.name })
    if (petRoom(s, a) !== s.room) return null
    return {
      kind: 'friendship', names: a.name + '和' + b.name, gained,
      stage: after.level > before.level ? after.stage.name : null
    }
  }

  function recordGroup(s, pets, activity, bonus = 0) {
    if (pets.length > 1) remember(s, activity, pets)
    let event = null
    for (let i = 1; i < pets.length; i++) {
      for (let j = 0; j < i; j++) {
        const change = recordFriendship(s, pets[j], pets[i], activity, bonus)
        if (change && (!event || change.stage)) event = change
      }
    }
    return event
  }

  function firstWish(trait, completed = 0) {
    const kind = Object.keys(data.wishes).find(key => (data.wishes[key].initial || []).includes(trait))
    return { kind, completed, remaining: 0 }
  }

  function restoreWish(s, pet) {
    const wish = pet.wish
    const count = wish && Number.isSafeInteger(wish.completed) && wish.completed >= 0 ? wish.completed : 0
    const fallback = firstWish(pet.traits.primary, count)
    if (!wish || !Number.isSafeInteger(wish.remaining) || wish.remaining < 0) return fallback
    const { kind, room, itemId } = wish
    const rerollCooldown = Number.isSafeInteger(wish.rerollCooldown) && wish.rerollCooldown > 0
      ? Math.min(wish.rerollCooldown, 45) : 0
    const restored = {
      kind,
      completed: count,
      remaining: Math.min(wish.remaining, data.sim.wishCooldown),
      rerolled: Boolean(wish.rerolled),
      rerollCooldown
    }
    if (kind === 'pet' || kind === 'follow') return restored
    if (kind === 'snack' && snackIds.includes(itemId) && !data.snacks[itemId].party &&
        data.snacks[itemId].tier <= s.unlockedSnackTier) return { ...restored, itemId }
    if (kind === 'dish' && dishIds.includes(itemId) && isKitchenUnlocked(s)) return { ...restored, itemId }
    if (['clean', 'addFood', 'addWater'].includes(kind) && Number.isInteger(room) && room >= 0 && room < s.unlocked) {
      return { ...restored, room }
    }
    return fallback
  }

  // 与今日小目标共用北京时间日期。每只鼠鼠分别累计，自动行为只使用生活发现额度。
  const bondLimits = {
    pet: data.sim.bondPetLimit,
    feed: data.sim.bondFeedLimit,
    wish: data.sim.bondWishLimit,
    life: data.sim.bondLifeLimit
  }
  const bondSources = Object.keys(bondLimits)

  function bondRoom(pet, source) {
    const used = pet.bondToday && pet.bondToday[source]
    return Math.max(0, bondLimits[source] - (used || 0))
  }

  function gainBond(pet, source, amount) {
    const gain = Math.min(amount, bondRoom(pet, source))
    if (!(gain > 0)) return 0
    const today = pet.bondToday
    today[source] = (today[source] || 0) + gain
    pet.bond += gain
    return gain
  }

  function bondProgress(pet) {
    const next = data.sim.bondStages.find(stage => stage.minBond > pet.bond)
    const rows = bondSources.map(source => ({
      source, limit: bondLimits[source], earned: pet.bondToday[source] || 0
    }))
    return { next, rows, earned: rows.reduce((sum, row) => sum + row.earned, 0),
      limit: rows.reduce((sum, row) => sum + row.limit, 0) }
  }

  function bondBonus(pet) {
    const bond = (pet && pet.bond) || 0
    if (bond >= 140) return { giftReduce: 6, wishBonus: 1, label: '产便-6s · 圆梦+1枚' }
    if (bond >= 70) return { giftReduce: 3, wishBonus: 0, label: '产便-3s · 摸摸心情+2' }
    if (bond >= 25) return { giftReduce: 0, wishBonus: 0, label: '解锁深睡与风味线索' }
    return { giftReduce: 0, wishBonus: 0, label: '多互动可解锁羁绊加成' }
  }

  function wishReward(pet) {
    const wish = pet && pet.wish
    let coins = data.sim.wishCoins + bondBonus(pet).wishBonus
    let bond = data.sim.wishBond
    if (!wish) return { coins, bond }
    if (wish.kind === 'snack' && data.snacks[wish.itemId]) {
      coins += Math.max(4, Math.ceil(data.snacks[wish.itemId].price * 0.7))
      bond += 3
    } else if (wish.kind === 'dish' && data.dishes[wish.itemId]) {
      const dish = data.dishes[wish.itemId]
      const ingCost = Array.isArray(dish.recipe)
        ? dish.recipe.reduce((sum, id) => sum + ((data.ingredients[id] && data.ingredients[id].price) || 2), 0)
        : 5
      coins += Math.max(4, Math.ceil(ingCost * 0.8))
      bond += 3
    }
    return { coins, bond: Math.min(bond, bondRoom(pet, 'wish')) }
  }

  // 只在许愿时查看库存和房间。走动、切房和读档都保留原来的心愿。
  function nextWish(s, pet, random, rerollMeta = null) {
    const previous = pet.wish
    const room = petRoom(s, pet)
    const trait = pet.traits.primary
    const weights = {}
    const targets = {}
    function add(kind, target = {}, favorite = false) {
      if (kind === previous.kind) return
      const rule = data.wishes[kind]
      weights[kind] = favorite || (rule.traits || []).includes(trait) ? rule.bonusWeight : rule.weight
      targets[kind] = target
    }
    add('pet')
    add('follow')
    if (s.floors[room].dirt || (sharedRoom(s, 'litterBox') === room && litterCount(s))) {
      add('clean', { room })
    }
    for (const kind of ['food', 'water']) {
      const bowl = s.bowls[kind]
      if (sharedRoom(s, kind + 'Bowl') !== room || bowl.amount >= bowlCapacity(s, kind)) continue
      if (kind === 'water' || s.foodStock) add(kind === 'water' ? 'addWater' : 'addFood', { room })
    }
    function foodWish(kind, ids, stock, tastes, discovered) {
      const known = Array.isArray(discovered) ? discovered : []
      const available = ids.filter(id => stock[id] > 0 && !(known.includes(id) && tastes[id] === 'dislike'))
      if (!available.length) return
      const favorites = available.filter(id => known.includes(id) && tastes[id] === 'favorite')
      const pool = favorites.length ? favorites : available
      add(kind, { itemId: pool[Math.floor(random() * pool.length)] }, favorites.length > 0)
    }
    if (!pet.snackTimer) {
      const snacks = snackIds.filter(id => !data.snacks[id].party && data.snacks[id].tier <= s.unlockedSnackTier)
      foodWish('snack', snacks, s.snacks, pet.snackTastes, pet.snackDiscovered)
    }
    if (isKitchenUnlocked(s) && pet.food < data.sim.dishMaxFood) {
      foodWish('dish', dishIds, s.dishes, pet.dishTastes, pet.dishDiscovered)
    }
    const kind = rollFromWeights(weights, random)
    pet.wish = {
      kind,
      ...targets[kind],
      completed: previous.completed,
      remaining: 0,
      rerolled: rerollMeta ? Boolean(rerollMeta.rerolled) : false,
      rerollCooldown: rerollMeta ? (rerollMeta.rerollCooldown || 0) : 0
    }
  }

  function changeWish(s, index, random = Math.random) {
    const pet = s.rats[index]
    if (!pet || pet.wish.remaining || (pet.wish.rerollCooldown || 0) > 0) return false
    const nextCooldown = pet.wish.rerolled ? 45 : 0
    nextWish(s, pet, random, { rerolled: true, rerollCooldown: nextCooldown })
    return true
  }

  function fulfillWish(s, pet, kind, itemId) {
    const wish = pet.wish
    if (wish.remaining || wish.kind !== kind || wish.itemId !== itemId) return
    if ((wish.room === undefined ? petRoom(s, pet) : wish.room) !== s.room) return
    const reward = wishReward(pet)
    wish.completed++
    wish.remaining = data.sim.wishCooldown
    wish.rerolled = false
    wish.rerollCooldown = 0
    wish.lastReward = reward
    s.coins += reward.coins
    reward.bond = gainBond(pet, 'wish', reward.bond)
    remember(s, 'wish', [pet], { detail: data.wishes[kind].name, room: wish.room })
  }

  function fulfillRoomWishes(s, kind) {
    for (const pet of s.rats) fulfillWish(s, pet, kind)
  }

  function newRat(starterIndex, id = 'rat_1', overrides = null, random = Math.random) {
    const starter = data.starters[starterIndex] || data.starters[0]
    const genes = cloneGenes(starter)
    const primaryTrait = (overrides && overrides.traits && overrides.traits.primary) || genes.traits.primary
    const tasteProfile = (overrides && overrides.snackTastes && overrides.dishTastes && overrides.appetite)
      ? null
      : generateTastes(primaryTrait, random)
    const base = {
      id,
      kind: starter.coat,
      coat: starter.coat,
      starter: starter.starterId,
      name: starter.name,
      accessory: 'none',
      gender: starter.gender,
      room: 0,
      generation: 0,
      parents: null,
      traits: genes.traits,
      behaviorGenes: genes.behaviorGenes,
      secret: secrets.newPet(),
      discovered: [],
      appetite: tasteProfile ? tasteProfile.appetite : 'balanced',
      snackTastes: tasteProfile ? tasteProfile.snackTastes : {},
      dishTastes: tasteProfile ? tasteProfile.dishTastes : {},
      snackDiscovered: [],
      dishDiscovered: [],
      snackTimer: 0,
      tasteRewarded: defaultTasteRewarded(),
      wish: firstWish(primaryTrait),
      bond: 0,
      bondToday: {},
      age: 0,
      simSeconds: 0,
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
    const base = data.sim.defaultEnergy
    const offsets = [0, -14, 12, -26, -8, 8]
    return clamp(base + offsets[index % offsets.length])
  }

  function normalizeClock(clock) {
    const startMin = data.sim.startMinute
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

  const periods = Object.values(data.timePeriods)
  function periodForMinute(minute) {
    const m = ((Math.floor(minute) % 1440) + 1440) % 1440
    return periods.find(({ start, end }) => start < end
      ? m >= start && m < end
      : m >= start || m < end).id
  }

  // 行为在整点换挡，光照在相邻时段之间渐变。夜色在夜晚开始时就已落定。
  const lightKeys = periods.map(({ id, start, end, lighting }) => {
    const span = (end - start + 1440) % 1440
    const tint = lighting.ambientTint || '#00000000'
    return {
      id,
      from: start + (id === 'night' ? 0 : Math.min(60, span / 3)),
      until: start + span - Math.min(105, span / 2),
      rgba: [1, 3, 5, 7].map(i => parseInt(tint.slice(i, i + 2), 16)),
      daylight: { dawn: 0.65, day: 1, dusk: 0.45, night: 0.08, lateNight: 0 }[id],
      ...lighting
    }
  }).sort((a, b) => a.from - b.from)

  function lightingAt(minute) {
    const m = minute < lightKeys[0].from ? minute + 1440 : minute
    let index = lightKeys.length - 1
    while (index > 0 && m < lightKeys[index].from) index--
    const a = lightKeys[index]
    const b = lightKeys[(index + 1) % lightKeys.length]
    const next = b.from + (b.from <= a.from ? 1440 : 0)
    const t = Math.max(0, (m - a.until) / (next - a.until))
    const fade = t * t * (3 - 2 * t)
    const mix = (x, y) => x * (1 - fade) + y * fade
    const weight = id => mix(Number(a.id === id), Number(b.id === id))
    // 先乘透明度再混色，过渡到白天的透明色时不会发灰。
    const alpha = mix(a.rgba[3], b.rgba[3])
    const channel = i => Math.round(mix(a.rgba[i] * a.rgba[3], b.rgba[i] * b.rgba[3]) / alpha)
    return {
      daylight: mix(a.daylight, b.daylight),
      ambientTint: alpha > 0 ? 'rgba(' + [channel(0), channel(1), channel(2), alpha / 255].join(',') + ')' : null,
      sunbeamAlpha: mix(a.sunbeamAlpha, b.sunbeamAlpha),
      lampGlow: mix(a.lampGlow, b.lampGlow),
      dawn: weight('dawn'),
      dusk: weight('dusk'),
      moonlight: weight('night') + weight('lateNight')
    }
  }

  function timeInfo(s) {
    const clock = normalizeClock(s && s.clock)
    const minute = clock.minute
    const hour = Math.floor(minute / 60)
    const mm = minute % 60
    const formatted = String(hour).padStart(2, '0') + ':' + String(mm).padStart(2, '0')
    const period = periodForMinute(minute)
    const periodDef = data.timePeriods[period]
    return {
      day: clock.day,
      minute,
      hour,
      mm,
      formatted,
      period,
      periodName: periodDef.name,
      periodTag: periodDef.tag || periodDef.name,
      ...lightingAt(minute)
    }
  }

  // 清单按实际完成的动作独立打勾，允许先捡金便或先喂零食。
  const starterPack = data.economy.foodPacks[0]
  const trialFood = 4
  function starterOrder(s, extraFood = 0) {
    const guide = s.guide
    if (!guide || (guide.food && guide.water)) return null
    const missing = ['foodBowl', 'waterBowl'].filter(id => !s.owned[id])
    const trial = missing.includes('foodBowl') ? trialFood : 0
    const need = guide.food ? 0 : bowlCapacity(s, 'food') - s.bowls.food.amount
    const packs = Math.max(0, Math.ceil((need - s.foodStock - trial - extraFood) / starterPack.amount))
    const cost = missing.reduce((sum, id) => sum + price(s, id), packs * starterPack.price)
    return { cost, missing, packs, trial }
  }

  function starterReserve(s, extraFood) {
    const order = starterOrder(s, extraFood)
    return order ? order.cost : 0
  }

  function canSpend(s, cost, id, currency = 'coins') {
    if (!Number.isSafeInteger(cost) || cost < 0) return false
    if (currency === 'happyPoop') return s.happyPoop >= cost
    if (currency !== 'coins') return false
    return s.coins - cost >= starterReserve(s, id === 'pack' ? starterPack.amount : 0)
  }

  function pay(s, item, qty = 1) {
    const currency = item.currency || 'coins'
    const cost = item.price * qty
    if (!canSpend(s, cost, null, currency)) return false
    s[currency] -= cost
    return true
  }

  const goldPerHappyPoop = 10
  function collectGold(s, count) {
    const coins = count * data.sim.rewardCoins
    const progress = s.goldProgress + count
    const happyPoop = Math.floor(progress / goldPerHappyPoop)
    s.goldProgress = progress % goldPerHappyPoop
    s.coins += coins
    s.happyPoop += happyPoop
    recordTask(s, 'collect', count)
    const text = '硬币 +' + coins + (happyPoop ? ' · 开心便便 +' + happyPoop : '')
    return { coins, happyPoop, text, icon: happyPoop ? 6 : 'coins' }
  }

  // 北京时间自然日与游戏内昼夜分开。调慢时钟时保留已领记录。
  const calendarDay = time => Math.floor((time + 8 * 3600000) / 86400000)
  const tasks = {
    pet: { title: '轻轻摸摸鼠鼠', count: 2 },
    collect: { title: '收集硬币', count: 1 },
    snack: { title: '分享一口零食', count: 1 },
    pack: { title: '买一袋主粮', count: 1 },
    photo: { title: '随手拍张合照', count: 1 },
    cook: { title: '在厨房做道菜', count: 1 }
  }

  function refreshDay(s, time) {
    const day = calendarDay(time)
    const last = s.daily
    if (last && last.day >= day) return
    for (const pet of s.rats) pet.bondToday = {}
    const treats = isKitchenUnlocked(s) ? ['snack', 'pack', 'cook'] : ['snack', 'pack']
    const photo = day % 2 && data.memories.manual.album !== '关闭' &&
      s.journal.entries.filter(e => e.starred).length < data.sim.albumLimit
    s.daily = {
      day, streak: last && last.day === day - 1 ? last.streak + 1 : 1,
      ids: ['pet', photo ? 'photo' : 'collect', treats[Math.abs(day) % treats.length]], progress: {}, claimed: false
    }
  }

  function recordTask(s, action, count = 1) {
    const guide = s.guide
    if (guide) {
      if (action === 'collect' && !guide.collect) s.snacks.sunflower = (s.snacks.sunflower || 0) + 1
      if (['pet', 'food', 'water', 'collect', 'snack'].includes(action)) guide[action] = true
      if (guide.pet && guide.food && guide.water && guide.collect && guide.snack) s.guide = null
    }
    const { ids, progress } = s.daily
    if (ids.includes(action)) progress[action] = Math.min(tasks[action].count, (progress[action] || 0) + count)
  }

  function dailyReady({ daily }) {
    return !daily.claimed && daily.ids.every(id => daily.progress[id] >= tasks[id].count)
  }

  function dailyReward(s) {
    const treats = snackIds.filter(id => data.snacks[id].tier >= 4 && !data.snacks[id].party)
    return { coins: 12, happyPoop: 1, snack: treats[Math.abs(s.daily.day) % treats.length] || 'oats' }
  }

  function claimDaily(s) {
    if (!dailyReady(s)) return false
    s.daily.claimed = true
    const reward = dailyReward(s)
    s.coins += reward.coins
    s.happyPoop += reward.happyPoop
    s.snacks[reward.snack] = (s.snacks[reward.snack] || 0) + 1
    return true
  }

  const clues = {
    egg: '带壳的金黄小太阳', lettuce: '脆生生的绿叶', sweetPotato: '烤出蜜的薯块',
    broccoli: '翠绿的小树', corn: '一粒粒甜金豆', chicken: '白嫩的禽肉',
    cheese: '会拉丝的奶香方块', oatFlour: '磨成粉的麦子'
  }

  function recipeHint(s) {
    const locked = signatureDishIds.filter(id => !s.recipesUnlocked.includes(id))
    if (!locked.length) return null
    const dish = data.dishes[locked[Math.abs(s.daily.day) % locked.length]]
    return dish.recipe.map((id, i) => i === dish.recipe.length - 1 && clues[id]
      ? clues[id] : data.ingredients[id].shortName).join(' + ')
  }

  function fresh(now) {
    const firstRat = newRat(0, 'rat_1')
    // 即使先吃掉首礼或当天的燕麦片，也留出主动吃第一餐的胃口。
    const snackRoom = Math.max(data.snacks.sunflower.food, data.snacks.oats.food)
    firstRat.food = Math.min(firstRat.food, clamp(petMealThreshold(firstRat) - snackRoom))
    const state = {
      version: 4,
      time: now,
      clock: { day: 1, minute: data.sim.startMinute },
      room: 0,
      unlocked: 1,
      coins: data.economy.initialCoins,
      happyPoop: 0,
      goldProgress: 0,
      guide: {},
      themes: [],
      furnitureTimers: {},
      outside: 0,
      nextRatId: 2,
      nextPropId: 1,
      rats: [firstRat],
      friendships: {},
      journal: emptyJournal(),
      active: 0,
      floors: rooms.map(() => ({ dirt: 0, rewards: 0, dirtSpots: [], rewardSpots: [], props: {}, secrets: secrets.newRoom() })),
      owned: { sofa: 1 },
      foodStock: 0,
      familyBowls: true,
      bowls: { food: { style: 'plain', purchased: [], amount: 0 }, water: { style: 'plain', purchased: [], amount: 0 } },
      litter: { style: 'plain', purchased: [], dirt: 0, rewards: 0 },
      snacks: {},
      ingredients: {},
      dishes: {},
      storedFurniture: {},
      miscStock: {},
      recipesUnlocked: [],
      recipeMilestones: [],
      peakTotalLove: firstRat.love,
      unlockedSnackTier: tierForLove(firstRat.love)
    }
    giveStarterNest(state)
    refreshDay(state, now)
    remember(state, 'welcome', [firstRat])
    return state
  }

  function giveStarterNest(s) {
    if (s.owned.cottonNest) return
    const layout = layoutFor(s, 0)
    const spot = suggest(layout, 'cottonNest')
    s.owned.cottonNest = 1
    if (fits(layout, 'cottonNest', spot)) s.floors[0].layout = { ...layout, cottonNest: spot }
    else s.storedFurniture.cottonNest = 1
  }

  function adoptionPrice(state) {
    const owned = state && Array.isArray(state.rats) ? state.rats.length : 1
    return adoptionCost + Math.max(0, owned - 1) * 15
  }

  // 容量随家庭扩展，座位只控制同一批能有几只进食。
  function bowlCapacity(s, kind, spec = containerStyle(s, kind + 'Bowl')) {
    const capacity = spec.capacity + Math.max(0, s.rats.length - 1) * basePortions
    return Math.min(capacity, spec.familyLimit * basePortions)
  }

  function welcomeRat(s, pet) {
    const previous = supplies.map(kind => bowlCapacity(s, kind))
    s.rats.push(pet)
    supplies.forEach((kind, index) => {
      const increase = bowlCapacity(s, kind) - previous[index]
      const bowl = s.bowls[kind]
      if (sharedRoom(s, kind + 'Bowl') >= 0) {
        bowl.amount = Math.min(bowlCapacity(s, kind), bowl.amount + increase)
      } else if (kind === 'food') {
        s.foodStock += increase
      }
    })
  }

  function restoreBowlCapacity(s) {
    if (s.familyBowls === true) return
    for (const kind of supplies) {
      const bowl = s.bowls[kind]
      const capacity = bowlCapacity(s, kind)
      const oldCapacity = containerStyle(s, kind + 'Bowl').capacity
      if (bowl.amount <= oldCapacity) {
        bowl.amount = Math.round(bowl.amount * capacity / oldCapacity)
      }
    }
    s.familyBowls = true
  }

  function adopt(state, starterIndex) {
    const cost = adoptionPrice(state)
    if (!Number.isInteger(starterIndex) || !data.starters[starterIndex] ||
        !canSpend(state, cost) || state.rats.length >= data.sim.maxRats ||
        state.rats.some(pet => pet.starter === starterIndex)) return false
    state.coins -= cost
    const id = 'rat_' + state.nextRatId++
    const nextIndex = state.rats.length
    welcomeRat(state, newRat(starterIndex, id, { room: state.room, energy: defaultEnergyForIndex(nextIndex) }))
    state.active = state.rats.length - 1
    remember(state, 'welcome', [state.rats[state.active]])
    syncLoveProgress(state)
    return true
  }

  function validTraitId(id) {
    return typeof id === 'string' && Boolean(data.traits[id])
  }

  function validStockMap(obj, allowedKeys) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false
    return Object.keys(obj).every(key =>
      allowedKeys.includes(key) && Number.isSafeInteger(obj[key]) && obj[key] >= 0)
  }

  function validRat(pet) {
    return pet &&
      typeof pet.id === 'string' && pet.id.length > 0 &&
      typeof pet.name === 'string' && pet.name.length > 0 &&
      Number.isInteger(pet.coat) && Boolean(data.coats[pet.coat]) &&
      pet.kind === pet.coat &&
      (pet.starter === null || (Number.isInteger(pet.starter) && Boolean(data.starters[pet.starter]))) &&
      (pet.gender === 'F' || pet.gender === 'M') &&
      Number.isInteger(pet.room) && pet.room >= 0 && pet.room < rooms.length &&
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
      typeof pet.appetite === 'string' && Boolean(data.appetiteArchetypes[pet.appetite]) &&
      pet.snackTastes && typeof pet.snackTastes === 'object' &&
      snackIds.every(id => tasteKeys.includes(pet.snackTastes[id])) &&
      pet.dishTastes && typeof pet.dishTastes === 'object' &&
      dishIds.every(id => tasteKeys.includes(pet.dishTastes[id])) &&
      Array.isArray(pet.snackDiscovered) && pet.snackDiscovered.every(id => Boolean(data.snacks[id])) &&
      Array.isArray(pet.dishDiscovered) && pet.dishDiscovered.every(id => Boolean(data.dishes[id])) &&
      pet.tasteRewarded && typeof pet.tasteRewarded === 'object' &&
      ['firstFav', 'halfSnack', 'allSnack', 'halfDish', 'allDish'].every(key => typeof pet.tasteRewarded[key] === 'boolean') &&
      ['age', 'simSeconds', 'bond', 'petTimer', 'giftTimer', 'foodTimer', 'waterTimer', 'snackTimer'].every(
        key => Number.isSafeInteger(pet[key]) && pet[key] >= 0) &&
      Number.isFinite(pet.energy) && clamp(pet.energy) === pet.energy &&
      data.stats.every(stat => Number.isFinite(pet[stat.key]) && clamp(pet[stat.key]) === pet[stat.key]) &&
      !('caged' in pet) && !('play' in pet)
  }

  function ensureRatTasteFields(pet) {
    if (!pet) return
    const primaryTrait = pet.traits && pet.traits.primary
    const generated = generateTastes(primaryTrait)
    if (!pet.appetite || !data.appetiteArchetypes[pet.appetite]) {
      pet.appetite = generated.appetite
    }
    const weights = data.appetiteArchetypes[pet.appetite].weights
    if (!pet.snackTastes || typeof pet.snackTastes !== 'object') {
      pet.snackTastes = generated.snackTastes
    } else {
      for (const id of snackIds) {
        if (!tasteKeys.includes(pet.snackTastes[id])) {
          pet.snackTastes[id] = rollFromWeights(weights)
        }
      }
    }
    if (!pet.dishTastes || typeof pet.dishTastes !== 'object') {
      pet.dishTastes = generated.dishTastes
    } else {
      for (const id of dishIds) {
        if (!tasteKeys.includes(pet.dishTastes[id])) {
          pet.dishTastes[id] = rollFromWeights(weights)
        }
      }
    }
    enforceTasteGuarantees(pet.snackTastes, pet.dishTastes)
    pet.snackDiscovered = Array.isArray(pet.snackDiscovered)
      ? Array.from(new Set(pet.snackDiscovered.filter(id => Boolean(data.snacks[id]))))
      : []
    pet.dishDiscovered = Array.isArray(pet.dishDiscovered)
      ? Array.from(new Set(pet.dishDiscovered.filter(id => Boolean(data.dishes[id]))))
      : []
    if (!Number.isSafeInteger(pet.snackTimer) || pet.snackTimer < 0) pet.snackTimer = 0
    const tr = pet.tasteRewarded && typeof pet.tasteRewarded === 'object' ? pet.tasteRewarded : {}
    pet.tasteRewarded = {
      firstFav: Boolean(tr.firstFav),
      halfSnack: Boolean(tr.halfSnack),
      allSnack: Boolean(tr.allSnack),
      halfDish: Boolean(tr.halfDish),
      allDish: Boolean(tr.allDish)
    }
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
    if (!Number.isInteger(pet.room) || pet.room < 0 || pet.room >= rooms.length) pet.room = 0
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
    ensureRatTasteFields(pet)
  }

  function cleanStockMap(raw, allowedKeys) {
    const result = {}
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result
    for (const key of Object.keys(raw)) {
      if (allowedKeys.includes(key) && Number.isSafeInteger(raw[key]) && raw[key] > 0) {
        result[key] = raw[key]
      }
    }
    return result
  }

  function validSpot(spot) {
    return spot && Number.isFinite(spot.x) && spot.x >= 10 && spot.x <= 380 &&
      Number.isFinite(spot.depth) && spot.depth >= 0.02 && spot.depth <= 0.99
  }

  function normalizeFloorDrops(floor) {
    if (!Number.isSafeInteger(floor.dirtySeconds) || floor.dirtySeconds < 0 || floor.dirt < data.sim.maxRoomDirt) {
      floor.dirtySeconds = 0
    }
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

  // 旧档的 age 同时控制成长和日常节奏。只在首次读档时换算已到达的阶段。
  function restoreGrowth(pet) {
    if (pet.simSeconds !== undefined || !Number.isSafeInteger(pet.age)) return
    pet.simSeconds = pet.age
    const stages = data.sim.stages
    if (pet.age >= 5400) pet.age = Math.max(pet.age, stages[stages.length - 1].minAge)
    else if (pet.age >= 900) pet.age = Math.max(pet.age, stages[1].minAge)
  }

  function restoreProgress(s, now) {
    // 旧家庭无清单，避免重发首礼或突然冻结余额。
    const guide = s.guide
    s.guide = null
    if (guide && typeof guide === 'object' && !Array.isArray(guide)) {
      const flags = ['pet', 'collect', 'snack', 'food', 'water']
      if (flags.some(key => guide[key] !== true)) {
        s.guide = {}
        for (const key of flags) if (guide[key] === true) s.guide[key] = true
      }
    }
    const d = s.daily
    if (d && Number.isSafeInteger(d.day) && Number.isSafeInteger(d.streak) && d.streak > 0 &&
        Array.isArray(d.ids) && d.ids.length === 3 && new Set(d.ids).size === 3 &&
        d.ids.every(id => Object.keys(tasks).includes(id))) {
      d.progress = cleanStockMap(d.progress, d.ids)
      for (const id of d.ids) d.progress[id] = Math.min(d.progress[id] || 0, tasks[id].count)
      d.claimed = d.claimed === true
    } else s.daily = null
    refreshDay(s, now)
    for (const pet of s.rats) {
      pet.bondToday = cleanStockMap(pet.bondToday, bondSources)
      for (const key of Object.keys(pet.bondToday)) {
        pet.bondToday[key] = Math.min(pet.bondToday[key], bondLimits[key])
      }
      if (!canDress(pet) || !Object.keys(accessories).includes(pet.accessory)) pet.accessory = 'none'
    }
    s.themes = Object.keys(themes).filter(id => Array.isArray(s.themes) && s.themes.includes(id))
    for (const floor of s.floors) if (!s.themes.includes(floor.theme)) delete floor.theme
    s.furnitureTimers = cleanStockMap(s.furnitureTimers, Object.keys(interactions))
  }

  function restore(raw, now, strict = false) {
    if (!raw) return strict ? null : fresh(now)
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
        saved.bowls = { food: { style: 'plain', purchased: [], amount: 0 }, water: { style: 'plain', purchased: [], amount: 0 } }
      }
      if (saved.version === 3 && Array.isArray(saved.rats)) {
        saved.rats.forEach((pet, index) => upgradeRatToV4(pet, index))
        saved.nextRatId = saved.rats.length + 1
        saved.nextPropId = 1
        saved.version = 4
      }
      if (saved.version === 4) {
        // 原余额按 1:1 作为硬币，稀有货币和累计收集进度独立保存。
        if (saved.happyPoop === undefined) saved.happyPoop = 0
        if (saved.goldProgress === undefined) saved.goldProgress = 0
        if (saved.nextPropId === undefined) saved.nextPropId = 1
        saved.clock = normalizeClock(saved.clock)
        if (!saved.litter || typeof saved.litter !== 'object') {
          saved.litter = { style: 'plain', purchased: [], dirt: 0, rewards: 0 }
        }
        for (const id of containerIds) restoreContainer(saved, id)
        if (Array.isArray(saved.rats)) {
          const fallbackRoom = Number.isInteger(saved.room) && saved.room >= 0 && saved.room < (saved.unlocked || 1)
            ? saved.room : 0
          saved.rats.forEach((pet, index) => {
            if (pet) restoreGrowth(pet)
            if (pet && (!Number.isInteger(pet.room) || pet.room < 0 || pet.room >= (saved.unlocked || 1))) {
              pet.room = fallbackRoom
            }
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
            ensureRatTasteFields(pet)
          })
        }
        if (saved.owned && typeof saved.owned === 'object' && !Array.isArray(saved.owned)) {
          for (const id of Object.keys(saved.owned)) {
            if (items[id] && Number.isInteger(saved.owned[id]) && saved.owned[id] >= 0) {
              saved.owned[id] = 1
            }
          }
        }
        saved.snacks = cleanStockMap(saved.snacks, snackIds)
        saved.ingredients = cleanStockMap(saved.ingredients, ingredientIds)
        saved.dishes = cleanStockMap(saved.dishes, dishIds)
        const stowableFurnitureIds = Object.keys(items).filter(id =>
          !items[id].bowl && !items[id].litter && !items[id].repeatable && !isCoreFurniture(id))
        const repeatableIds = Object.keys(items).filter(id => items[id].repeatable)
        const hadStoredField = saved.storedFurniture !== undefined
        saved.storedFurniture = cleanStockMap(saved.storedFurniture, stowableFurnitureIds)
        saved.miscStock = cleanStockMap(saved.miscStock, repeatableIds)
        saved.recipesUnlocked = Array.isArray(saved.recipesUnlocked)
          ? Array.from(new Set(saved.recipesUnlocked.filter(id => signatureDishIds.includes(id))))
          : []
        saved.recipeMilestones = Array.isArray(saved.recipeMilestones)
          ? Array.from(new Set(saved.recipeMilestones.filter(validRecipeCount)))
          : []
        const currentTotalLove = Array.isArray(saved.rats) ? computeTotalLove(saved) : 55
        saved.peakTotalLove = Number.isSafeInteger(saved.peakTotalLove) && saved.peakTotalLove >= 0
          ? Math.max(saved.peakTotalLove, currentTotalLove)
          : currentTotalLove
        const reachedTier = tierForLove(saved.peakTotalLove)
        saved.unlockedSnackTier = Number.isInteger(saved.unlockedSnackTier) && saved.unlockedSnackTier >= 1 && saved.unlockedSnackTier <= 5
          ? Math.max(saved.unlockedSnackTier, reachedTier)
          : reachedTier
        if (Array.isArray(saved.floors)) {
          let maxPropSeq = 0
          saved.floors.forEach((floor, roomIdx) => {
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
            if (floor && floor.layout && typeof floor.layout === 'object') {
              for (const storedId of Object.keys(saved.storedFurniture)) {
                delete floor.layout[storedId]
              }
              if (!hadStoredField && saved.owned && rooms[roomIdx]) {
                for (const id of rooms[roomIdx].furniture) {
                  if (id in saved.owned && stowableFurnitureIds.includes(id) && !(id in floor.layout)) {
                    saved.storedFurniture[id] = 1
                  }
                }
              }
            }
          })
          if (!hadStoredField && saved.owned && 'ball' in saved.owned) {
            const ballPlaced = saved.floors.some(f => f && f.layout && f.layout.ball)
            const anyLayout = saved.floors.some(f => f && f.layout)
            if (anyLayout && !ballPlaced) saved.storedFurniture.ball = 1
          }
          for (const id of Object.keys(saved.storedFurniture)) {
            if (!saved.owned || !(id in saved.owned)) delete saved.storedFurniture[id]
          }
          if (Number.isSafeInteger(saved.nextPropId) && saved.nextPropId <= maxPropSeq) {
            saved.nextPropId = maxPropSeq + 1
          }
        }
      }
      // 调低上限后，旧档中已获得的鼠鼠、库存和地面物品仍可使用，新产出遵守新上限。
      const current = saved.version === 4 && Number.isFinite(saved.time) &&
        saved.clock && Number.isSafeInteger(saved.clock.day) && saved.clock.day >= 1 &&
        Number.isSafeInteger(saved.clock.minute) && saved.clock.minute >= 0 && saved.clock.minute < 1440 &&
        saved.goldProgress < goldPerHappyPoop &&
        ['coins', 'happyPoop', 'goldProgress', 'room', 'unlocked', 'outside', 'active', 'foodStock', 'nextRatId', 'nextPropId'].every(
          key => Number.isSafeInteger(saved[key]) && saved[key] >= 0) &&
        Array.isArray(saved.rats) && saved.rats.length > 0 && saved.rats.length <= Math.max(12, data.sim.maxRats) &&
        saved.active < saved.rats.length && saved.rats.every(validRat) &&
        saved.rats.every(pet => pet.room < saved.unlocked) &&
        saved.rats.every(pet => !('caged' in pet) && !('play' in pet)) &&
        saved.bowls && ['food', 'water'].every(key => saved.bowls[key] &&
          Number.isSafeInteger(saved.bowls[key].amount) && saved.bowls[key].amount >= 0 &&
          saved.bowls[key].amount <= Math.max(40, bowlCapacity(saved, key))) &&
        saved.litter &&
          Number.isSafeInteger(saved.litter.dirt) && saved.litter.dirt >= 0 &&
          Number.isSafeInteger(saved.litter.rewards) && saved.litter.rewards >= 0 &&
          saved.litter.dirt + saved.litter.rewards <= Math.max(20, ...items.litterBox.styles.map(spec => spec.capacity)) &&
        new Set(saved.rats.map(pet => pet.id)).size === saved.rats.length &&
        saved.room < saved.unlocked && saved.unlocked <= rooms.length &&
        Array.isArray(saved.floors) && saved.floors.length === rooms.length && saved.floors.every(f =>
          Number.isInteger(f.dirt) && f.dirt >= 0 && f.dirt <= Math.max(3, data.sim.maxRoomDirt) &&
          Number.isInteger(f.rewards) && f.rewards >= 0 && f.rewards <= Math.max(3, rewardLimit(saved.rats.length)) &&
          Array.isArray(f.dirtSpots) && f.dirtSpots.length === f.dirt && f.dirtSpots.every(validSpot) &&
          Array.isArray(f.rewardSpots) && f.rewardSpots.length === f.rewards && f.rewardSpots.every(validSpot) &&
          f.props && typeof f.props === 'object' && !Array.isArray(f.props) &&
          Object.keys(f.props).length <= Math.max(6, data.sim.maxRoomProps) &&
          Object.keys(f.props).every(propId => {
            const def = itemDef(propId)
            return propId.includes('#') && def && def.repeatable && Number.isSafeInteger(f.props[propId]) &&
              f.props[propId] > 0 && f.props[propId] <= Math.max(10, def.durability)
          })) &&
        Object.keys(saved.owned).every(id => items[id] && saved.owned[id] === 1) &&
        rooms.slice(0, saved.unlocked).every(room => room.furniture[0] in saved.owned) &&
        validStockMap(saved.snacks, snackIds) &&
        validStockMap(saved.ingredients, ingredientIds) &&
        validStockMap(saved.dishes, dishIds) &&
        validStockMap(saved.storedFurniture, Object.keys(items)) &&
        validStockMap(saved.miscStock, Object.keys(items).filter(id => items[id].repeatable)) &&
        Array.isArray(saved.recipesUnlocked) && saved.recipesUnlocked.every(id => signatureDishIds.includes(id)) &&
        Array.isArray(saved.recipeMilestones) && saved.recipeMilestones.every(validRecipeCount) &&
        Number.isSafeInteger(saved.peakTotalLove) && saved.peakTotalLove >= 0 &&
        Number.isInteger(saved.unlockedSnackTier) && saved.unlockedSnackTier >= 1 && saved.unlockedSnackTier <= 5
      if (current) {
        for (let index = 0; index < saved.unlocked; index++) restoreLayout(saved, index)
        giveStarterNest(saved)
        for (const pet of saved.rats) pet.wish = restoreWish(saved, pet)
        restoreFriends(saved)
        restoreJournal(saved)
        restoreBowlCapacity(saved)
        restoreProgress(saved, now)
        secrets.restore(saved)
        return saved
      }
    } catch (e) {
      console.warn('无法读取旧存档', e)
    }
    return strict ? null : fresh(now)
  }

  function needsCare(pet, key) {
    const stat = statMap[key]
    return pet[key] < (stat ? stat.careThreshold : 40)
  }

  function petRoom(s, pet) {
    if (pet && Number.isInteger(pet.room) && pet.room >= 0 && pet.room < (s ? s.unlocked : rooms.length)) {
      return pet.room
    }
    return 0
  }

  function ratsInRoom(s, roomIndex = s.room) {
    const list = []
    s.rats.forEach((pet, index) => {
      if (petRoom(s, pet) === roomIndex) list.push({ pet, index })
    })
    return list
  }

  function happy(s, pet = s.rats[s.active]) {
    return !data.stats.some(stat => needsCare(pet, stat.key))
  }

  function dropSpotForRat(s, index, time, random = Math.random) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    const floor = s.floors[roomIndex]
    const layout = layoutFor(s, roomIndex)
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

  // 单间地面奖励最多翻倍，房间里的鼠鼠离开后已掉落的奖励仍可领取。
  function rewardLimit(count) {
    const base = data.sim.maxRoomRewards
    return base + Math.min(base, Math.max(0, count - 1))
  }

  function addDrop(s, kind, index, time = s.time, random = Math.random) {
    const ratIndex = Number.isInteger(index) && s.rats[index] ? index : s.active
    const roomIndex = petRoom(s, s.rats[ratIndex])
    const floor = s.floors[roomIndex]
    const isReward = kind === 'reward'
    const limit = isReward ? rewardLimit(ratsInRoom(s, roomIndex).length) : data.sim.maxRoomDirt
    if ((isReward ? floor.rewards : floor.dirt) >= limit) return false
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

  const litterQueues = new WeakMap()

  function getLitterQueue(pet) {
    let queue = litterQueues.get(pet)
    if (!queue) {
      queue = []
      litterQueues.set(pet, queue)
    }
    return queue
  }

  function isLitterOccupied(s, roomIndex = sharedRoom(s, 'litterBox')) {
    if (roomIndex < 0) return false
    return s.rats.some(pet => {
      const route = journeys.get(pet)
      return route && route.room === roomIndex && route.behavior === 'use_litter' && !route.deposited
    })
  }

  function reservedLitter(s) {
    let pending = 0
    for (const pet of s.rats) {
      const route = journeys.get(pet)
      if (route && route.behavior === 'use_litter' && !route.deposited) pending++
      const queue = litterQueues.get(pet)
      if (queue && queue.length) pending += queue.length
    }
    return pending
  }

  function hasAvailableLitter(s, layout, roomIndex = s.room) {
    if (!s.litter || sharedRoom(s, 'litterBox') !== roomIndex) return false
    if (!layout || !layout.litterBox) return false
    return litterCount(s) + reservedLitter(s) < litterCapacity(s)
  }

  function canStartLitterNow(s, index, time) {
    const pet = s.rats[index]
    if (!pet || behaviorEngine.isWaking(pet, time) || isRatAsleep(s, index, time, true)) return false
    const route = journeys.get(pet)
    if (!route) return true
    if (route.kind || route.rest || route.partner || route.layer === 'rare' || route.behavior === 'use_litter' ||
        route.behavior === 'change_room' || route.behavior === 'hand_feed_snack' ||
        route.behavior === 'hand_feed_dish' || route.behavior === 'party_feast') return false
    if (behaviorEngine.isSleepingRoute(route)) return false
    return true
  }

  function dispatchLitterQueue(s, time, layouts, random = Math.random) {
    const litterRoom = sharedRoom(s, 'litterBox')
    const layout = litterRoom >= 0 ? (Array.isArray(layouts) ? layouts[litterRoom] : layouts) : null
    if (!s.litter || litterRoom < 0 || !layout || !layout.litterBox) {
      s.rats.forEach(pet => litterQueues.delete(pet))
      return null
    }
    if (isLitterOccupied(s, litterRoom)) return null
    for (let index = 0; index < s.rats.length; index++) {
      const pet = s.rats[index]
      const queue = litterQueues.get(pet)
      if (!queue || !queue.length) continue
      if (petRoom(s, pet) !== litterRoom) {
        const route = journeys.get(pet)
        const headingToLitter = route && route.behavior === 'change_room' && route.extra && route.extra.targetRoom === litterRoom
        if (!headingToLitter) litterQueues.delete(pet)
        continue
      }
      if (!canStartLitterNow(s, index, time)) continue
      const kind = queue.shift()
      if (litterCount(s) < litterCapacity(s)) {
        if (journeys.has(pet)) clearJourney(s, index, time, 0)
        behaviorEngine.startLitterUse(s, index, time, layout, kind)
        return null
      }
      if (addDrop(s, kind, index, time, random)) {
        return litterRoom === s.room ? { kind: 'litter_full' } : null
      }
      return null
    }
    return null
  }

  function enqueueLitter(s, index, kind, time, layout, random = Math.random) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    if (!pet) return false
    if (hasAvailableLitter(s, layout, roomIndex)) {
      const queue = getLitterQueue(pet)
      if (queue.length >= 2) return false
      queue.push(kind)
      const layouts = []
      layouts[roomIndex] = layout
      dispatchLitterQueue(s, time, layouts, random)
      return true
    }
    const litterRoom = sharedRoom(s, 'litterBox')
    if (litterRoom >= 0 && litterRoom < s.unlocked && litterRoom !== roomIndex) {
      const litterLayout = layoutFor(s, litterRoom)
      if (hasAvailableLitter(s, litterLayout, litterRoom) && canStartLitterNow(s, index, time)) {
        const queue = getLitterQueue(pet)
        if (queue.length >= 2) return false
        queue.push(kind)
        behaviorEngine.startRoomChange(s, index, litterRoom, time, {
          bubbleText: '去' + rooms[litterRoom].name + '上厕所～',
          arrivalBubble: '找到厕所啦！'
        })
        return true
      }
    }
    return false
  }

  function depositLitter(s, index, kind, time = s.time, random = Math.random) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    if (s.litter && sharedRoom(s, 'litterBox') === roomIndex && litterCount(s) < litterCapacity(s)) {
      if (kind === 'reward') s.litter.rewards++
      else s.litter.dirt++
      return (litterCount(s) >= litterCapacity(s) && roomIndex === s.room) ? { kind: 'litter_full' } : null
    }
    if (addDrop(s, kind, index, time, random)) {
      return roomIndex === s.room ? (kind === 'reward' ? { kind: 'gift' } : { kind: 'dirt' }) : null
    }
    return null
  }

  function gift(s, pet, time = s.time, index = null, random = Math.random, online = true) {
    const roomIndex = petRoom(s, pet)
    if (!happy(s, pet) || pet.giftTimer) return false
    const ratIndex = Number.isInteger(index) ? index : s.rats.indexOf(pet)
    if (ratIndex >= 0 && isRatAsleep(s, ratIndex, time, online)) return false
    const layout = layoutFor(s, roomIndex)
    if (hasAvailableLitter(s, layout, roomIndex)) {
      pet.giftTimer = data.sim.giftCooldown
      if (online && ratIndex >= 0) {
        enqueueLitter(s, ratIndex, 'reward', time, layout, random)
      } else if (!online) {
        s.litter.rewards++
      }
      return true
    }
    const litterRoom = sharedRoom(s, 'litterBox')
    if (online && ratIndex >= 0 && litterRoom >= 0 && litterRoom < s.unlocked && litterRoom !== roomIndex) {
      const litterLayout = layoutFor(s, litterRoom)
      if (hasAvailableLitter(s, litterLayout, litterRoom) && canStartLitterNow(s, ratIndex, time)) {
        pet.giftTimer = data.sim.giftCooldown
        enqueueLitter(s, ratIndex, 'reward', time, layout, random)
        return true
      }
    }
    if (!addDrop(s, 'reward', ratIndex >= 0 ? ratIndex : s.active, time, random)) return false
    pet.giftTimer = data.sim.giftCooldown
    return true
  }


  function offlineChew(s, random, roomIndex = s.room) {
    const floor = s.floors[roomIndex]
    const props = (floor && floor.props) || {}
    const decoys = Object.keys(props).filter(id => props[id] > 0 && itemDef(id) && itemDef(id).attraction > 0 && !floor.secrets.nests[id])
    const peers = ratsInRoom(s, roomIndex)
    if (!decoys.length || !peers.length) return null
    let roll = random() * decoys.reduce((sum, id) => sum + itemDef(id).attraction, 0)
    for (const id of decoys) {
      roll -= itemDef(id).attraction
      if (roll < 0) {
        const def = data.furniture[baseType(id)]
        const remaining = consumeDurability(s, id, roomIndex)
        if (def && def.chewBonus) {
          const pet = peers[Math.floor(random() * peers.length)].pet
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
  let simClockNow = 0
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
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    const peers = ratsInRoom(s, roomIndex)
    const count = Math.max(1, peers.length)
    const rank = Math.max(0, peers.findIndex(entry => entry.index === index))
    const mod = behaviorEngine.getModifiers(pet)
    const spread = count === 2 ? 148 : count === 3 ? 106 : Math.min(80, 290 / Math.max(1, count - 1))
    let center = 195 + (rank - (count - 1) / 2) * spread
    if (mod.edgeBias > 0) {
      const edgeTarget = rank % 2 === 0 ? 72 : 318
      center = center + (edgeTarget - center) * mod.edgeBias
    }
    const baseDepths = [0.69, 0.49, 0.75, 0.55]
    const baseDepth = count === 1 ? 0.58 : baseDepths[rank % baseDepths.length]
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

  function planPath(s, room, from, target, enterId) {
    return navigation.plan(navigation.obstacles(layoutFor(s, room)), from, target, enterId)
  }

  // 在确认布置的瞬间从当前落脚点重新规划，保留已排好的用餐和双鼠互动时间。
  function refreshPaths(s, time) {
    const room = s.room
    const boxes = navigation.obstacles(layoutFor(s, room))
    for (const { pet, index } of ratsInRoom(s, room)) {
      const route = journeys.get(pet)
      if (route && route.room !== room) continue
      if (!route && !roams.has(pet)) continue
      const pos = ratMotion(s, index, time)
      if (!route) {
        anchorRoam(s, index, time, pos, 400)
      } else if (time < route.arrival) {
        Object.assign(route, navigation.plan(boxes, pos, route.to, route.enterId), { start: time })
      } else if (!route.enterId) {
        route.to = navigation.nearest(boxes, route.to)
      }
    }
  }

  function roamWalk(s, room, from, target, start, step) {
    const path = planPath(s, room, from, target)
    const walkMs = Math.max(1400, Math.round(path.distance / 68 * 1000))
    return { room, mode: 'walk', path, to: path.to, start, end: start + walkMs, step }
  }

  function initRoam(s, index, time) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    const spot = roamTarget(s, index, 0)
    const stagger = (index * 1300) % 3200
    if (stagger > 0) {
      anchorRoam(s, index, time, spot, stagger)
      const roam = roams.get(pet)
      roam.idleAction = idleActions[(index * 2) % idleActions.length]
      roam.step = 0
      return roam
    }
    const roam = roamWalk(s, roomIndex, spot, roamTarget(s, index, 1), time, 1)
    roams.set(pet, roam)
    return roam
  }

  function anchorRoam(s, index, time, pos, pauseMs = 800) {
    const pet = s.rats[index]
    if (!pet) return
    const roomIndex = petRoom(s, pet)
    const prev = roams.get(pet)
    const to = navigation.nearest(navigation.obstacles(layoutFor(s, roomIndex)), pos)
    roams.set(pet, {
      room: roomIndex,
      mode: 'idle',
      to,
      start: time,
      end: time + Math.max(200, pauseMs),
      idleAction: 'stand',
      step: prev ? prev.step : 0
    })
  }

  function clearJourney(s, index, time, pauseMs = 800) {
    const pet = s.rats[index]
    if (!pet) return
    const roomIndex = petRoom(s, pet)
    const route = journeys.get(pet)
    if (route && route.room === roomIndex) {
      if (behaviorEngine.isSleepingRoute(route) && time >= route.arrival + 1000) behaviorEngine.getRuntime(pet).justWoke = true
      const pos = ratMotion(s, index, time)
      anchorRoam(s, index, time, pos, pauseMs)
    }
    journeys.delete(pet)
  }

  function home(s, index, time) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    let roam = roams.get(pet)
    if (!roam || roam.room !== roomIndex || time < roam.start - 5000 || time - roam.end > 30000) {
      roam = initRoam(s, index, time)
    }
    while (time >= roam.end) {
      const cursor = roam.end
      if (roam.mode === 'walk') {
        const runtime = behaviorEngine.getRuntime(pet)
        const awake = (runtime && runtime.awakeGuardUntil > cursor) || (s.guide && pet.simSeconds < 90)
        const pool = awake ? awakeIdleActions : idleActions
        roam = {
          room: roomIndex,
          mode: 'idle',
          to: roam.to,
          start: cursor,
          end: cursor + 4000,
          idleAction: pool[(roam.step + index * 2) % pool.length],
          step: roam.step
        }
      } else {
        const nextStep = roam.step + 1
        const target = roamTarget(s, index, nextStep)
        roam = roamWalk(s, roomIndex, roam.to, target, cursor, nextStep)
      }
      roams.set(pet, roam)
    }
    if (roam.mode === 'walk') {
      const rawT = Math.max(0, Math.min(1, (time - roam.start) / Math.max(1, roam.end - roam.start)))
      const progress = 0.5 - 0.5 * Math.cos(Math.PI * rawT)
      return {
        ...navigation.sample(roam.path, progress),
        walking: rawT < 1,
        walkMs: time - roam.start,
        idle: null,
        idleMs: 0
      }
    }
    return {
      ...roam.to,
      walking: false,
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
      idle: jumping || isPerch || rest.waking ? null : 'nap',
      jumpMs: goingUp ? elapsed : 1000 - remaining,
      behaviorMs: Math.max(0, elapsed - 1000),
      idleMs: isPerch ? 0 : Math.max(0, elapsed - 1000),
      sleepElapsedMs: isPerch || jumping ? 0 : Math.max(0, elapsed - 1000)
    }
  }

  function ratMotion(s, index, time) {
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    const route = journeys.get(pet)
    if (!route || route.room !== roomIndex) return home(s, index, time)
    const { start, arrival, kind, rest } = route
    if (rest && time >= arrival) return restMotion(route, time)
    if (route.behavior && !kind && !rest) return behaviorEngine.behaviorMotion(route, time)
    const t = Math.max(0, Math.min(1, (time - start) / Math.max(1, arrival - start)))
    return {
      ...navigation.sample(route, t),
      walkMs: time - start,
      walking: t < 1,
      serving: t === 1 ? kind : null,
      behaviorMs: Math.max(0, time - arrival),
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
    const pet = s.rats[index]
    const roomIndex = petRoom(s, pet)
    const from = ratMotion(s, index, time)
    const path = planPath(s, roomIndex, from, to)
    const arrival = time + Math.max(1, Math.ceil(path.distance / 115)) * 1000
    const route = { room: roomIndex, ...path, start: time, arrival }
    journeys.set(pet, route)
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

  const secretFactory = typeof createSecretSystem !== 'undefined' ? createSecretSystem : require('./secrets.js')
  const secrets = secretFactory(data, {
    journeys, ratMotion, baseType, layoutFor, pieceName, friendship, remember, clamp, petMealThreshold, timeInfo, calendarDay,
    engine: () => behaviorEngine
  })

  const behaviorEngine = behaviorFactory(data, {
    secrets,
    activityZones,
    gainBond,
    clamp,
    happy,
    homeMotion: home,
    ratMotion,
    planPath,
    samplePath: navigation.sample,
    clearance: navigation.clearance,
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
    consumeDurability,
    flavorHint,
    isJuvenile: pet => pet.age < data.sim.stages[1].minAge,
    friendship,
    recordFriendship,
    remember,
    now: () => simClockNow || Date.now()
  })

  function advanceMeals(s, time, layouts, online = true) {
    // 在途鼠鼠预留一份，到达并取用后仍占座到动画结束。
    const occupied = { food: new Set(), water: new Set() }
    const available = { food: s.bowls.food.amount, water: s.bowls.water.amount }
    const bowlRooms = { food: sharedRoom(s, 'foodBowl'), water: sharedRoom(s, 'waterBowl') }
    const leaving = new Set()
    const interruptible = new Set()
    const diners = []
    s.rats.forEach((pet, index) => {
      const roomIndex = petRoom(s, pet)
      const layout = layouts[roomIndex] || {}
      const route = journeys.get(pet)
      if (!route) return
      const { kind, arrival, bowl, seat } = route
      const sleeping = behaviorEngine.isSleepingRoute(route)
      if (route.rest) {
        const rest = route.rest
        const interrupted = !layout[rest.id] || (!rest.waking && wantsMeal(s, pet, layout, sleeping))
        if (sleeping && time >= arrival + 1800 && !rest.observed && layout[rest.id]) {
          rest.observed = true
          secrets.observeSleep(s, pet, rest.id)
        }
        if (interrupted && time >= arrival) {
          rest.end = Math.min(rest.end, Math.max(time, arrival + 1000) + 1000)
        }
        if (time >= rest.end || (interrupted && time < arrival)) leaving.add(index)
        return
      }
      if (route.behavior && !kind) {
        if (route.extra && (route.extra.supper || route.extra.waiting) && pet.food > 35 && pet.water > 35) return
        if (route.behavior === 'use_litter' || route.behavior === 'hand_feed_snack' ||
            route.behavior === 'hand_feed_dish' || route.behavior === 'party_feast' ||
            route.behavior === 'change_room') return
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
      const duration = data.behaviors[kind === 'food' ? 'eat' : 'drink'].duration
      if (route.room !== roomIndex || !pos || (!route.used && !available[kind]) || (route.used && time >= arrival + duration)) {
        clearJourney(s, index, time, 600)
        return
      }
      occupied[kind].add(seat)
      if (route.used) return
      available[kind]--
      if (pos.x !== bowl.x || pos.depth !== bowl.depth) {
        walk(s, index, time, kind, pos, seat)
      } else if (time >= arrival + duration / 2) {
        s.bowls[kind].amount--
        pet[kind] = clamp(pet[kind] + portionRestore)
        pet[kind + 'Timer'] = mealCooldown
        route.used = true
        if (kind === 'food') diners.push(pet)
      }
    })

    // 两个盆独立分配座位，同一只鼠鼠优先满足数值最低的需求。
    if (online) secrets.beforeMeals(s, time, layouts)
    const requests = []
    for (const kind of supplies) {
      const bRoom = bowlRooms[kind]
      if (bRoom < 0 || !layouts[bRoom] || !layouts[bRoom][kind + 'Bowl'] || !available[kind]) continue
      s.rats.forEach((pet, index) => {
        if (behaviorEngine.isWaking(pet, time)) return
        const route = journeys.get(pet)
        const sleeping = route && behaviorEngine.isSleepingRoute(route)
        const threshold = sleeping ? data.sim.sleepMealThreshold : petMealThreshold(pet)
        if (petRoom(s, pet) === bRoom) {
          if ((!journeys.has(pet) || leaving.has(index) || interruptible.has(index)) && !pet[kind + 'Timer'] && pet[kind] <= threshold) {
            requests.push({ index, kind, value: pet[kind], bowlRoom: bRoom })
          }
        } else if (online && !journeys.has(pet) && !pet[kind + 'Timer'] && pet[kind] <= threshold && bRoom < s.unlocked) {
          // 饿了/渴了但盆在隔壁房间时，鼠鼠自己走去放盆的房间！
          behaviorEngine.startRoomChange(s, index, bRoom, time, {
            bubbleText: '去' + rooms[bRoom].name + (kind === 'food' ? '干饭啦～' : '喝点水～'),
            arrivalBubble: kind === 'food' ? '闻到食盆啦～' : '来喝清水啦～'
          })
        }
      })
    }
    requests.sort((a, b) => a.value - b.value)
    const groups = { food: [], water: [] }
    for (const { index, kind, bowlRoom: bRoom } of requests) {
      const seats = occupied[kind]
      if (!available[kind] || seats.size >= containerStyle(s, kind + 'Bowl').seats) continue
      if (journeys.has(s.rats[index]) && !leaving.has(index) && !interruptible.has(index)) continue
      leaving.delete(index)
      interruptible.delete(index)
      let seat = 0
      while (seats.has(seat)) seat++
      groups[kind].push(walk(s, index, time, kind, layouts[bRoom][kind + 'Bowl'], seat))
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
    // 只有实际扣粮的同批食客参与，每对只记一次。
    if (diners.length > 1) {
      const together = activityZones(layouts[bowlRooms.food]).meal
      return recordGroup(s, diners, 'meal', together ? 1 : 0)
    }
  }

  const anniversaries = [7, 30, 100]
  function advanceGrowth(s, pet, seconds, grew) {
    const previousAge = pet.age
    const end = pet.age + seconds
    for (const entry of data.sim.stages) {
      if (entry.minAge <= pet.age || entry.minAge > end) continue
      pet.age = entry.minAge
      remember(s, 'growth', [pet], { detail: entry.name, recordedAt: s.time - (end - entry.minAge) * 1000 })
      grew.push({ name: pet.name, stage: entry.name })
    }
    pet.age = end
    if (Math.floor(previousAge / 86400) !== Math.floor(end / 86400)) {
      for (const days of anniversaries) {
        const threshold = days * 86400
        if (previousAge < threshold && end >= threshold) {
          remember(s, 'anniversary', [pet], { detail: days, recordedAt: s.time - (end - threshold) * 1000 })
        }
      }
    }
  }

  function advanceRat(s, pet, index, time, online, periodDef, grew) {
    pet.simSeconds++
    advanceGrowth(s, pet, 1, grew)
    pet.petTimer = Math.max(0, pet.petTimer - 1)
    pet.giftTimer = Math.max(0, pet.giftTimer - 1)
    pet.foodTimer = Math.max(0, pet.foodTimer - 1)
    pet.waterTimer = Math.max(0, pet.waterTimer - 1)
    pet.snackTimer = Math.max(0, (pet.snackTimer || 0) - 1)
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
    const decayUnit = sleepingNow ? data.sim.sleepDecayScale : 1
    const nextDecay = (needDecayProgress.get(pet) || 0) + decayUnit
    if (nextDecay >= needDecaySeconds) {
      needDecayProgress.set(pet, nextDecay - needDecaySeconds)
      pet.food = clamp(pet.food - data.sim.foodDecay)
      pet.water = clamp(pet.water - data.sim.waterDecay)
      if (pet.love > 60) {
        pet.love = Math.max(60, pet.love - (online ? 0.25 : 0.1))
      }
    } else {
      needDecayProgress.set(pet, nextDecay)
    }
    if (pet.simSeconds % data.sim.healthTickSeconds === 0) {
      const dirtySeconds = s.floors[petRoom(s, pet)].dirtySeconds || 0
      if (pet.food < 20 || pet.water < 20) {
        pet.health = Math.max(1, pet.health - 1)
        pet.love = clamp(pet.love - 0.4)
      } else if (dirtySeconds > 600) {
        if (pet.health < 80 && pet.food >= 40 && pet.water >= 40) {
          pet.health = Math.min(80, pet.health + 1)
        } else if (pet.health > 80 && dirtySeconds % 60 < data.sim.healthTickSeconds) {
          pet.health = Math.max(80, pet.health - 1)
        }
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
      if (route.rest) place = pieceName(route.rest.id) + (itemDef(route.rest.id).beds ? '里' : '上')
      else if (route.behavior === 'cuddle_pile') place = '贴贴鼠球里'
      else if (route.behavior === 'belly_sleep') place = '安逸深睡中'
      const suffix = sleepMinutes > 0 ? '（已睡 ' + sleepMinutes + ' 游戏分钟）' : ''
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

  function serveOffline(bowl, kind, waiting) {
    const count = Math.min(bowl.amount, waiting.length)
    if (count && count < waiting.length) waiting.sort((a, b) => a[kind] - b[kind])
    for (let i = 0; i < count; i++) {
      const pet = waiting[i]
      pet[kind] = clamp(pet[kind] + portionRestore)
      pet[kind + 'Timer'] = mealCooldown
    }
    bowl.amount -= count
    waiting.length = 0
    return count
  }

  // 离线快速结算：按 10 秒步长模拟最多 4 小时，提供低代谢保护、离线不脏满房间与厕所金便保底空间。
  function advanceOffline(s, seconds, elapsed, start, layouts, random) {
    const step = 10
    const litterRoom = sharedRoom(s, 'litterBox')
    const hasLitter = Boolean(s.litter && litterRoom >= 0 && litterRoom < s.unlocked && layouts[litterRoom] && layouts[litterRoom].litterBox)
    const litterCap = hasLitter ? litterCapacity(s) : 0
    const offlineDirtLitterCap = Math.floor(litterCap / 2)
    const offlineGoldLitterCap = litterCap - offlineDirtLitterCap
    const offlineFloorDirtCap = Math.min(2, data.sim.maxRoomDirt - 1)
    const foodBowlRoom = sharedRoom(s, 'foodBowl')
    const waterBowlRoom = sharedRoom(s, 'waterBowl')
    const canUseFoodBowl = foodBowlRoom >= 0 && foodBowlRoom < s.unlocked && layouts[foodBowlRoom] && layouts[foodBowlRoom].foodBowl
    const canUseWaterBowl = waterBowlRoom >= 0 && waterBowlRoom < s.unlocked && layouts[waterBowlRoom] && layouts[waterBowlRoom].waterBowl
    let dirtAcc = s.outside % data.sim.dirtInterval
    let chewAcc = s.outside % data.sim.chewInterval
    const giftAcc = s.rats.map(pet => pet.simSeconds % giftInterval(s, pet))
    // 每小时基础 10 枚，家庭规模按平方根增长。各鼠按实际状态逐步贡献。
    const hourlyShare = 10 / Math.sqrt(s.rats.length)
    const rates = s.rats.map(pet => {
      const comfort = roomComfort(s, petRoom(s, pet)).giftReduce
      const close = s.rats.some(other => other !== pet && friendship(s, pet, other).stage.close)
      return hourlyShare * (1 + comfort * 0.025 + (close ? 0.1 : 0))
    })
    let earnings = 0
    let mealsEaten = 0
    let newRewards = 0
    let dirtAdded = 0
    let depletedProps = 0
    const grew = []
    const offlineMetabolism = 0.35
    const hungry = []
    const thirsty = []

    for (let done = 0; done < seconds; done += step) {
      const dt = Math.min(step, seconds - done)
      const time = start + (done + dt) * 1000
      s.time = time
      simClockNow = time
      advanceClock(s, dt * (data.sim.gameMinutesPerRealSecond || 1))
      const periodDef = data.timePeriods && data.timePeriods[timeInfo(s).period]
      const periodDrainScale = (periodDef && periodDef.energyDrainScale) || 1
      const sleepThreshold = (periodDef && periodDef.sleepThreshold) || 35
      const isRestPeriod = periodDef && (periodDef.id === 'day' || periodDef.id === 'lateNight')

      s.rats.forEach((pet, idx) => {
        pet.simSeconds += dt
        advanceGrowth(s, pet, dt, grew)
        pet.petTimer = Math.max(0, pet.petTimer - dt)
        pet.giftTimer = Math.max(0, pet.giftTimer - dt)
        pet.foodTimer = Math.max(0, pet.foodTimer - dt)
        pet.waterTimer = Math.max(0, pet.waterTimer - dt)
        pet.snackTimer = Math.max(0, (pet.snackTimer || 0) - dt)
        if (pet.wish.rerollCooldown > 0) pet.wish.rerollCooldown = Math.max(0, pet.wish.rerollCooldown - dt)
        if (pet.wish.remaining > 0) {
          pet.wish.remaining = Math.max(0, pet.wish.remaining - dt)
          if (pet.wish.remaining === 0) nextWish(s, pet, random)
        }

        const energy = Number.isFinite(pet.energy) ? pet.energy : data.sim.defaultEnergy
        const mod = behaviorEngine.getModifiers(pet)
        const metabolism = ratMetabolismFactor(pet)
        const traitDrainScale = mod.energyDrainScale || 1
        const gameMinutes = dt * (data.sim.gameMinutesPerRealSecond || 1)
        let offSleep = Boolean(offlineSleepState.get(pet))
        if (!offSleep && (energy <= sleepThreshold || (isRestPeriod && energy < 50))) offSleep = true
        else if (offSleep && energy >= (isRestPeriod ? 90 : 85)) offSleep = false
        offlineSleepState.set(pet, offSleep)
        if (offSleep) {
          pet.energy = clamp(energy + (isRestPeriod ? 2.4 : 2.0) * gameMinutes)
        } else {
          pet.energy = clamp(energy - data.sim.energyDrainBase * 0.5 * periodDrainScale * traitDrainScale * metabolism * gameMinutes)
        }

        const decayUnit = (offSleep ? data.sim.sleepDecayScale : 1) * offlineMetabolism * dt
        const nextDecay = (needDecayProgress.get(pet) || 0) + decayUnit
        const ticks = Math.floor(nextDecay / needDecaySeconds)
        needDecayProgress.set(pet, nextDecay - ticks * needDecaySeconds)
        if (ticks > 0) {
          pet.food = clamp(pet.food - data.sim.foodDecay * ticks)
          pet.water = clamp(pet.water - data.sim.waterDecay * ticks)
          if (pet.love > 60) pet.love = Math.max(60, pet.love - 0.1 * ticks)
        }

        if (!offSleep) secrets.offline(s, pet, layouts[pet.room], periodDef && periodDef.id, done + dt)
        const threshold = offSleep ? data.sim.sleepMealThreshold : petMealThreshold(pet)
        if (canUseFoodBowl && !pet.foodTimer && pet.food <= threshold) hungry.push(pet)
        if (canUseWaterBowl && !pet.waterTimer && pet.water <= threshold) thirsty.push(pet)
      })

      // 同步计算所有需求后再分配，最后一份优先给数值最低的鼠鼠。
      mealsEaten += serveOffline(s.bowls.food, 'food', hungry)
      serveOffline(s.bowls.water, 'water', thirsty)
      s.rats.forEach((pet, idx) => {
        const offSleep = offlineSleepState.get(pet)
        if (pet.food < 20 || pet.water < 20) {
          pet.health = Math.max(25, pet.health - 0.5)
        } else if (pet.food >= 40 && pet.water >= 40) {
          pet.health = clamp(pet.health + 1)
        }

        const content = happy(s, pet)
        const rate = done < 7200 ? 1 : done < 10800 ? 0.6 : 0.3
        earnings += rates[idx] * (content ? 1 : 0.25) * rate * dt / 3600
        const interval = giftInterval(s, pet)
        giftAcc[idx] += dt
        if (giftAcc[idx] >= interval) {
          giftAcc[idx] -= interval
          if (!offSleep && content && !pet.giftTimer) {
            if (hasLitter && s.litter.rewards < offlineGoldLitterCap && litterCount(s) < litterCap) {
              s.litter.rewards++
              pet.giftTimer = data.sim.giftCooldown
              newRewards++
            } else if (addDrop(s, 'reward', idx, time, random)) {
              pet.giftTimer = data.sim.giftCooldown
              newRewards++
            }
          }
        }
      })

      s.outside += dt
      dirtAcc += dt
      if (dirtAcc >= data.sim.dirtInterval) {
        dirtAcc -= data.sim.dirtInterval
        const awake = []
        s.rats.forEach((pet, idx) => {
          if (!offlineSleepState.get(pet)) awake.push(idx)
        })
        if (awake.length) {
          const pooper = awake[Math.floor(random() * awake.length)]
          const rIdx = petRoom(s, s.rats[pooper])
          if (hasLitter && (s.litter.dirt || 0) < offlineDirtLitterCap && litterCount(s) < litterCap) {
            s.litter.dirt++
            dirtAdded++
          } else if (s.floors[rIdx].dirt < offlineFloorDirtCap) {
            if (addDrop(s, 'dirt', pooper, time, random)) dirtAdded++
          }
        }
      }

      chewAcc += dt
      if (chewAcc >= data.sim.chewInterval) {
        chewAcc -= data.sim.chewInterval
        for (let rIdx = 0; rIdx < s.unlocked; rIdx++) {
          const fallback = offlineChew(s, random, rIdx)
          if (fallback && fallback.kind === 'prop_used') {
            depletedProps++
            delete layouts[rIdx][fallback.id]
          }
        }
      }
    }
    // 超出日常结算上限的部分只推进成长。
    const extraGrowth = Math.min(elapsed, data.sim.maxOfflineGrowthSeconds) - seconds
    if (extraGrowth > 0) {
      s.time = start + (seconds + extraGrowth) * 1000
      for (const pet of s.rats) advanceGrowth(s, pet, extraGrowth, grew)
    }
    s.time = start + elapsed * 1000
    syncLoveProgress(s)
    s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet); litterQueues.delete(pet) })
    const floorRewards = s.floors.slice(0, s.unlocked).reduce((sum, fl) => sum + (fl.rewards || 0), 0)
    const litterRewards = hasLitter ? (s.litter.rewards || 0) : 0
    const lifeCoins = Math.floor(earnings + 1e-8)
    s.coins += lifeCoins
    return {
      kind: 'return',
      lifeCoins,
      seconds,
      awayMinutes: Math.max(1, Math.round(elapsed / 60)),
      newRewards,
      newCoins: newRewards * data.sim.rewardCoins,
      totalPendingRewards: floorRewards + litterRewards,
      totalPendingCoins: (floorRewards + litterRewards) * data.sim.rewardCoins,
      litterRewards,
      floorRewards,
      dirtAdded,
      mealsEaten,
      depletedProps,
      grew
    }
  }

  // 每只鼠鼠独立成长，房间按有鼠鼠放风的总时长结算脏污和磨牙玩具互动。
  function advance(s, now, random = Math.random) {
    refreshDay(s, now)
    const elapsed = Math.floor((now - s.time) / 1000)
    if (elapsed < 0) {
      s.time = now
      s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet); litterQueues.delete(pet) })
    }
    if (elapsed <= 0) return
    const seconds = Math.min(elapsed, data.sim.maxOfflineSeconds)
    const start = s.time
    const layouts = rooms.map((_, idx) => idx < s.unlocked ? layoutFor(s, idx) : null)
    if (elapsed > 60) {
      return advanceOffline(s, seconds, elapsed, start, layouts, random)
    }
    const grew = []
    const online = seconds <= 5
    if (!online) s.rats.forEach(pet => litterQueues.delete(pet))
    let depletedProps = 0
    let event
    for (let i = 0; i < seconds; i++) {
      const time = start + (i + 1) * 1000
      s.time = time
      simClockNow = time
      advanceClock(s, data.sim.gameMinutesPerRealSecond || 1)
      const periodDef = data.timePeriods && data.timePeriods[timeInfo(s).period]
      const mealEvent = advanceMeals(s, time, layouts, online)
      if (mealEvent) event = mealEvent
      if (online) {
        const litterEvent = dispatchLitterQueue(s, time, layouts, random)
        if (litterEvent) event = litterEvent
      }
      const behaviorEvent = behaviorEngine.advanceBehaviors(s, time, layouts, random, online)
      if (behaviorEvent) event = behaviorEvent
      for (const floor of s.floors) {
        floor.dirtySeconds = floor.dirt >= data.sim.maxRoomDirt ? (floor.dirtySeconds || 0) + 1 : 0
      }
      s.rats.forEach((pet, idx) => advanceRat(s, pet, idx, time, online, periodDef, grew))
      for (const pet of s.rats) {
        if (pet.wish.rerollCooldown > 0) pet.wish.rerollCooldown--
        if (pet.wish.remaining === 0) continue
        pet.wish.remaining--
        if (pet.wish.remaining === 0) nextWish(s, pet, random)
      }
      const tierEvent = syncLoveProgress(s)
      if (tierEvent) event = tierEvent
      s.outside++
      if (s.outside % data.sim.dirtInterval === 0) {
        const awakeRats = []
        const awakeFloorRats = []
        s.rats.forEach((pet, idx) => {
          if (isRatAsleep(s, idx, time, online)) return
          const rIdx = petRoom(s, pet)
          const canLitterHere = hasAvailableLitter(s, layouts[rIdx], rIdx)
          const litterRoom = sharedRoom(s, 'litterBox')
          const canCrossLitter = online && litterRoom >= 0 && litterRoom < s.unlocked && litterRoom !== rIdx &&
            hasAvailableLitter(s, layouts[litterRoom], litterRoom) && canStartLitterNow(s, idx, time)
          if (!canLitterHere && !canCrossLitter && s.floors[rIdx].dirt >= data.sim.maxRoomDirt) return
          awakeRats.push(idx)
          if (!ratMotion(s, idx, time).furniture) awakeFloorRats.push(idx)
        })
        const pool = awakeFloorRats.length ? awakeFloorRats : awakeRats
        if (pool.length) {
          const pooper = pool[Math.floor(random() * pool.length)]
          const rIdx = petRoom(s, s.rats[pooper])
          const rLayout = layouts[rIdx]
          const canLitterHere = hasAvailableLitter(s, rLayout, rIdx)
          const litterRoom = sharedRoom(s, 'litterBox')
          const canCrossLitter = online && litterRoom >= 0 && litterRoom < s.unlocked && litterRoom !== rIdx &&
            hasAvailableLitter(s, layouts[litterRoom], litterRoom) && canStartLitterNow(s, pooper, time)
          const litterFullHere = sharedRoom(s, 'litterBox') === rIdx && Boolean(rLayout && rLayout.litterBox) && !canLitterHere
          if (canLitterHere || canCrossLitter) {
            if (online) {
              enqueueLitter(s, pooper, 'dirt', time, rLayout, random)
            } else {
              const ev = depositLitter(s, pooper, 'dirt', time, random)
              if (ev) event = ev
            }
          } else {
            addDrop(s, 'dirt', pooper, time, random)
            if (rIdx === s.room) event = litterFullHere ? { kind: 'litter_full' } : { kind: 'dirt' }
          }
        }
      }
      if (s.outside % data.sim.chewInterval === 0) {
        for (let rIdx = 0; rIdx < s.unlocked; rIdx++) {
          if (online) {
            const started = behaviorEngine.triggerChew(s, time, layouts[rIdx], random, rIdx)
            if (started && rIdx === s.room) event = started
          } else {
            const fallback = offlineChew(s, random, rIdx)
            if (fallback) {
              if (fallback.kind === 'prop_used') {
                depletedProps++
                delete layouts[rIdx][fallback.id]
              }
              if (rIdx === s.room) event = fallback
            }
          }
        }
      }
      s.rats.forEach((pet, idx) => {
        const rIdx = petRoom(s, pet)
        if (pet.simSeconds % giftInterval(s, pet) !== 0) return
        const rFloor = s.floors[rIdx]
        const rLayout = layouts[rIdx]
        const prevFloorRewards = rFloor.rewards
        const prevLitterTotal = litterCount(s)
        const litterFullHere = sharedRoom(s, 'litterBox') === rIdx && Boolean(rLayout && rLayout.litterBox) && !hasAvailableLitter(s, rLayout, rIdx)
        if (gift(s, pet, time, idx, random, online)) {
          if (rIdx === s.room) {
            if (rFloor.rewards > prevFloorRewards) {
              event = litterFullHere ? { kind: 'litter_full' } : { kind: 'gift' }
            } else if (litterCount(s) > prevLitterTotal && litterCount(s) >= litterCapacity(s)) {
              event = { kind: 'litter_full' }
            }
          }
        }
      })
    }
    if (elapsed > seconds) s.rats.forEach(pet => { journeys.delete(pet); roams.delete(pet); litterQueues.delete(pet) })
    if (grew.length) return { kind: 'growth', grew }
    return seconds > 30 ? { kind: 'return', seconds, depletedProps } : event
  }

  function interactRat(s, index, now = s.time, random = Math.random) {
    simClockNow = now
    if (!s.rats[index]) return null
    s.active = index
    const pet = s.rats[index]
    const layout = layoutFor(s, petRoom(s, pet))
    const effect = behaviorEngine.onPetInteract(s, index, now, layout, random)
    if (!effect.wokeUp) {
      fulfillWish(s, pet, 'pet')
      recordTask(s, 'pet')
    }
    effect.gift = effect.sleepPet ? false : gift(s, pet, now, index, random, true)
    effect.tierUnlock = syncLoveProgress(s)
    return effect
  }

  function tapFloor(s, x, depth, now = s.time, random = Math.random) {
    const result = behaviorEngine.onFloorTap(s, x, depth, now, layoutFor(s), random)
    if (result && result.kind === 'follow') fulfillWish(s, s.rats[result.petIndex], 'follow')
    return result
  }

  function cleaningThanks(s) {
    for (const rat of s.rats) {
      rat.health = clamp(rat.health + 5)
      if (petRoom(s, rat) === s.room) rat.love = clamp(rat.love + 2)
    }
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
      return collectGold(s, 1)
    }
    if (action === 'collectLitter') {
      if (!s.litter || sharedRoom(s, 'litterBox') !== s.room) return { text: '请先在房间里摆放鼠鼠厕所' }
      const dirt = s.litter.dirt || 0
      const rewards = s.litter.rewards || 0
      const total = dirt + rewards
      if (!total) return { text: '厕所干干净净啦！' }
      s.litter.dirt = 0
      s.litter.rewards = 0
      fulfillRoomWishes(s, 'clean')
      if (dirt > 0) cleaningThanks(s)
      const reward = rewards ? collectGold(s, rewards) : { coins: 0, happyPoop: 0, icon: 3, text: '已清空 ' + total + ' 颗便便！' }
      return { ...reward, collected: total, cleaned: dirt > 0 }
    }
    let effect
    if (action === 'addFood' || action === 'addWater') {
      const food = action === 'addFood'
      const id = food ? 'foodBowl' : 'waterBowl'
      const item = items[id]
      if (bowlRoom(s, id) !== s.room) return { text: '请先在房间里摆放' + item.name }
      const bowl = s.bowls[item.bowl]
      const space = bowlCapacity(s, item.bowl) - bowl.amount
      if (space <= 0) return { text: item.name + '已经满啦' }
      const amount = food ? Math.min(space, s.foodStock) : space
      if (!amount) return { text: '先购买食物吧' }
      if (food) s.foodStock -= amount
      bowl.amount += amount
      if (amount === space) recordTask(s, item.bowl)
      effect = { text: food ? '添加了 ' + amount + ' 份食物' : '水盆已加满清水', icon: item.icon }
    } else if (action === 'pet') {
      return interactRat(s, s.active, s.time)
    } else if (action === 'clean') {
      if (!floor.dirt) return { text: '地板亮晶晶！' }
      floor.dirt = 0
      floor.dirtySeconds = 0
      floor.dirtSpots = []
      cleaningThanks(s)
      effect = { text: '打扫干净啦！', icon: 3, cleaned: true }
    } else return
    fulfillRoomWishes(s, action)
    if (pet.food >= 40 && pet.water >= 40) pet.health = clamp(pet.health + 2)
    effect.gift = gift(s, pet, now, s.active)
    return effect
  }


  function enter(s, index, now = s.time, random = Math.random) {
    const room = rooms[index]
    if (!room || index > s.unlocked) return false
    if (index === s.unlocked) {
      if (!canSpend(s, room.price)) return false
      s.coins -= room.price
      s.unlocked++
      const base = room.furniture[0]
      s.owned[base] = 1
      remember(s, 'room', [], { room: index })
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

  function onSale(s, id) {
    const item = items[id]
    if (!item) return false
    if (!item.sale) return true
    const { start, end } = item.sale
    const minute = s.clock.minute
    return start < end ? minute >= start && minute < end : minute >= start || minute < end
  }

  // 布局和在途行程使用固定容器 ID。款式独立购买，换用时原位保留内容物。
  function container(s, id) {
    return items[id].litter ? s.litter : s.bowls[items[id].bowl]
  }

  function containerStyle(s, id) {
    const styles = items[id].styles
    const slot = container(s, id)
    return styles.find(spec => spec.style === slot.style) || styles[0]
  }

  function restoreContainer(s, id) {
    const slot = container(s, id)
    const styles = items[id].styles
    if (slot.level !== undefined) {
      const legacy = styles[slot.level - 1]
      if (!Number.isInteger(slot.level) || !legacy) throw new Error('无效的旧容器等级')
      slot.style = legacy.style
      slot.purchased = styles.slice(0, slot.level).map(spec => spec.style)
      delete slot.level
    }
    const active = containerStyle(s, id)
    slot.style = active.style
    const purchased = Array.isArray(slot.purchased) ? slot.purchased : []
    slot.purchased = s.owned[id] ? styles.map(spec => spec.style).filter(key =>
      key === active.style || purchased.includes(key)) : []
  }

  function containerOffer(s, id, style) {
    const item = items[id]
    if (!item || !item.styles) return null
    const spec = item.styles.find(entry => entry.style === style)
    if (!spec) return null
    const slot = container(s, id)
    const placed = !!s.owned[id]
    const active = placed && slot.style === style
    const owned = slot.purchased.includes(style)
    const price = owned ? 0 : spec.price
    const capacity = item.bowl ? bowlCapacity(s, item.bowl, spec) : spec.capacity
    let blocked = ''
    if (active) blocked = '使用中'
    else if (item.litter && litterCount(s) + reservedLitter(s) > capacity) blocked = '请先清空厕所'
    else if (item.bowl && slot.amount > capacity) blocked = '盆中余量超过容量'
    else if (item.bowl && s.rats.some(pet => {
      const route = journeys.get(pet)
      return route && route.kind === item.bowl && route.seat >= spec.seats
    })) blocked = '请等鼠鼠用完餐'
    // 首购的试吃粮和新食盆容量都要计入清单预算。
    const trial = !placed && id === 'foodBowl' ? trialFood : 0
    let reserve = 0
    if (s.guide) {
      const preview = { ...s, owned: { ...s.owned, [id]: 1 } }
      if (item.bowl) preview.bowls = { ...s.bowls, [item.bowl]: { ...slot, style } }
      reserve = starterReserve(preview, trial)
    }
    return { ...spec, price, capacity, owned, active, placed, blocked, trial, reserve,
      affordable: s.coins >= price + reserve }
  }

  function equipContainer(s, id, style) {
    const slot = container(s, id)
    const offer = containerOffer(s, id, style || slot.style)
    if (!offer || offer.blocked || !offer.affordable) return false
    s.coins -= offer.price
    s.foodStock += offer.trial
    s.owned[id] = 1
    slot.style = offer.style
    if (!offer.owned) slot.purchased = slot.purchased.concat(offer.style)
    return true
  }

  function buyContainer(s, id, time = s.time, style) {
    if (!containerIds.includes(id) || !rooms[s.room].furniture.includes(id)) return false
    if (s.owned[id]) return sharedRoom(s, id) >= 0 && equipContainer(s, id, style)
    const layout = layoutFor(s)
    layout[id] = suggest(layout, id)
    return commitLayout(s, layout, id, time, { style })
  }

  // 在临时布局中预检两次购买，原档只提交已验证的完整订单。
  function starterSetup(s) {
    const orderDetails = starterOrder(s)
    if (!orderDetails) return { text: '食水已经备好啦' }
    const guide = s.guide
    const { cost, missing, packs, trial } = orderDetails
    if (s.coins < cost) return { text: '还差 ' + (cost - s.coins) + ' 枚，先摸摸鼠鼠收硬币吧' }
    const order = { ...s, owned: { ...s.owned },
      bowls: { food: { ...s.bowls.food }, water: { ...s.bowls.water } },
      floors: s.floors.map(f => ({ ...f })), rats: s.rats.map(pet => ({ ...pet })),
      daily: { ...s.daily, progress: { ...s.daily.progress } } }
    for (const id of missing) {
      if (!buyContainer(order, id, s.time)) return { text: '请长按家具，为食水盆腾出空位' }
    }
    for (let i = 0; i < packs; i++) {
      if (!buyFood(order)) return { text: '主粮不足，请先补充主粮' }
    }
    if (supplies.some(kind => bowlRoom(order, kind + 'Bowl') < 0)) return { text: '请先摆好食水盆' }
    Object.assign(s.owned, order.owned)
    s.bowls = order.bowls
    s.floors[s.room].layout = order.floors[s.room].layout
    refreshPaths(s, s.time)
    s.coins = order.coins
    s.foodStock = order.foodStock
    s.daily = order.daily
    const room = s.room
    // 旧档家具较多时可以稍后在商店免费取用，不阻塞第一餐。
    const needsLitter = !s.owned.litterBox
    const gifted = needsLitter && buyContainer(s, 'litterBox', s.time, 'plain')
    for (const kind of ['food', 'water']) {
      if (guide[kind]) continue
      s.room = bowlRoom(s, kind + 'Bowl')
      care(s, kind === 'food' ? 'addFood' : 'addWater')
    }
    s.room = room
    if (needsLitter) return { ok: true, text: gifted ? '食水已满，奶油厕所也摆好啦！' : '食水已满，可腾出空位后到商店免费领厕所' }
    return { ok: true, text: trial ? '食水已满，试吃主粮 +4 份已计入' : '食水已备好，开饭啦！' }
  }

  function buy(s, id) {
    const def = items[id]
    if (!def) return false
    if (def.styles) return buyContainer(s, id)
    if (def.category !== 'toy' && !rooms[s.room].furniture.includes(id)) return false
    if (def.shared && !(id in s.owned)) return false
    if (!payForItem(s, id)) return false
    refreshPaths(s, s.time)
    return true
  }

  function payForItem(s, id) {
    const cost = price(s, id)
    if (!cost || !onSale(s, id) || !pay(s, items[id])) return false
    s.owned[id] = 1
    return true
  }

  // 按商店整袋报价，先用库存，再选总价最低的组合；同价优先少囤粮。
  function foodRefillPlan(s) {
    const need = bowlCapacity(s, 'food') - s.bowls.food.amount - s.foodStock
    if (need <= 0) return null
    const [small, family] = data.economy.foodPacks
    let best = null
    for (let bags = 0; bags <= Math.ceil(need / family.amount); bags++) {
      const singles = Math.max(0, Math.ceil((need - bags * family.amount) / small.amount))
      const cost = bags * family.price + singles * small.price
      const amount = bags * family.amount + singles * small.amount
      if (!best || cost < best.cost || (cost === best.cost && amount < best.amount)) best = { cost, amount }
    }
    return best
  }

  function buyAndRefill(s, quotedCost, now = s.time) {
    const plan = foodRefillPlan(s)
    if (bowlRoom(s, 'foodBowl') !== s.room || !plan || plan.cost !== quotedCost) {
      return { text: '食盆余量已变化，请重新确认' }
    }
    if (s.coins - plan.cost < starterReserve(s, plan.amount)) return { text: '余额不足，先收集硬币吧' }
    s.coins -= plan.cost
    s.foodStock += plan.amount
    recordTask(s, 'pack')
    return care(s, 'addFood', null, now)
  }

  function buyFood(s, amount = data.economy.foodPacks[0].amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return false
    const pack = data.economy.foodPacks.find(entry => entry.amount === amount)
    const cost = pack ? pack.price : Math.ceil(amount / 4)
    if (s.coins - cost < starterReserve(s, amount)) return false
    s.coins -= cost
    s.foodStock += amount
    recordTask(s, 'pack')
    return true
  }

  function buyToStorage(s, id) {
    const def = items[id]
    if (!def || def.bowl || def.litter || isCoreFurniture(id)) return false
    if (!onSale(s, id)) return false
    if (def.repeatable) {
      if (!pay(s, def)) return false
      if (!s.miscStock) s.miscStock = {}
      s.miscStock[id] = (s.miscStock[id] || 0) + 1
      return true
    }
    if (id in s.owned) return false
    if (!def.shared) {
      const room = furnitureRoom(id)
      if (room < 0 || room >= s.unlocked) return false
    }
    if (!pay(s, def)) return false
    s.owned[id] = 1
    if (!s.storedFurniture) s.storedFurniture = {}
    s.storedFurniture[id] = 1
    return true
  }

  function isKitchenUnlocked(s) {
    return Boolean(s && s.unlocked >= 2)
  }

  function buySnack(s, snackId, qty = 1) {
    const snack = data.snacks[snackId]
    if (!snack || !Number.isInteger(qty) || qty <= 0) return false
    if ((s.unlockedSnackTier || 1) < snack.tier) return false
    if (!Number.isSafeInteger((s.snacks[snackId] || 0) + qty) || !pay(s, snack, qty)) return false
    s.snacks[snackId] = (s.snacks[snackId] || 0) + qty
    return true
  }

  function buyIngredient(s, ingredientId, qty = 1) {
    const ing = data.ingredients[ingredientId]
    if (!ing || !isKitchenUnlocked(s) || !Number.isInteger(qty) || qty <= 0) return false
    if (!Number.isSafeInteger((s.ingredients[ingredientId] || 0) + qty) || !pay(s, ing, qty)) return false
    s.ingredients[ingredientId] = (s.ingredients[ingredientId] || 0) + qty
    return true
  }

  function matchRecipe(list) {
    if (!Array.isArray(list) || list.length < 2 || list.length > 3) return null
    if (!list.every(id => Boolean(data.ingredients[id]))) return null
    const key = list.slice().sort().join('+')
    const dishId = recipeLookup[key] || 'homeMix'
    return data.dishes[dishId]
  }

  function cook(s, list, now = s.time) {
    if (!isKitchenUnlocked(s)) return { ok: false, text: '先解锁厨房才能开火烹饪哦' }
    const dish = matchRecipe(list)
    if (!dish) return { ok: false, text: '请先放入 2~3 种食材' }
    const need = {}
    for (const id of list) need[id] = (need[id] || 0) + 1
    for (const [id, count] of Object.entries(need)) {
      if (((s.ingredients && s.ingredients[id]) || 0) < count) {
        return { ok: false, text: data.ingredients[id].name + '库存不足' }
      }
    }
    for (const [id, count] of Object.entries(need)) {
      s.ingredients[id] -= count
      if (s.ingredients[id] <= 0) delete s.ingredients[id]
    }
    if (!s.dishes) s.dishes = {}
    s.dishes[dish.id] = (s.dishes[dish.id] || 0) + 1
    let newRecipe = false
    let recipeMilestone = null
    if (!dish.fallback) {
      if (!Array.isArray(s.recipesUnlocked)) s.recipesUnlocked = []
      if (!s.recipesUnlocked.includes(dish.id)) {
        s.recipesUnlocked.push(dish.id)
        remember(s, 'recipe', [], { room: 1, detail: dish.name, dish: dish.id })
        newRecipe = true
        if (!Array.isArray(s.recipeMilestones)) s.recipeMilestones = []
        for (const ms of data.sim.recipeMilestones) {
          if (s.recipesUnlocked.length >= ms.count && !s.recipeMilestones.includes(ms.count)) {
            s.recipeMilestones.push(ms.count)
            s.coins += ms.coins
            recipeMilestone = ms
          }
        }
      }
    }
    recordTask(s, 'cook')
    behaviorEngine.notifyKitchenCook(s, now)
    return { ok: true, dish, newRecipe, recipeMilestone }
  }

  function maxCraftable(s, dishId) {
    const dish = data.dishes[dishId]
    if (!dish || dish.fallback || !Array.isArray(dish.recipe)) return 0
    if (!Array.isArray(s.recipesUnlocked) || !s.recipesUnlocked.includes(dishId)) return 0
    let maxCount = Infinity
    for (const ingId of dish.recipe) {
      const stock = (s.ingredients && s.ingredients[ingId]) || 0
      if (stock < maxCount) maxCount = stock
    }
    return Number.isFinite(maxCount) ? maxCount : 0
  }

  function batchCook(s, dishId, count, now = s.time) {
    if (!isKitchenUnlocked(s)) return { ok: false, text: '先解锁厨房才能批量制作哦' }
    const dish = data.dishes[dishId]
    if (!dish || dish.fallback || !Array.isArray(dish.recipe)) return { ok: false, text: '无法批量制作该料理' }
    if (!Array.isArray(s.recipesUnlocked) || !s.recipesUnlocked.includes(dishId)) {
      return { ok: false, text: '需先在自由研发做出一次解锁食谱' }
    }
    const limit = maxCraftable(s, dishId)
    if (!Number.isInteger(count) || count <= 0 || count > limit) {
      return { ok: false, text: limit > 0 ? '食材最多可做 ' + limit + ' 份' : '食材不足，先去商店买菜吧' }
    }
    for (const ingId of dish.recipe) {
      s.ingredients[ingId] -= count
      if (s.ingredients[ingId] <= 0) delete s.ingredients[ingId]
    }
    if (!s.dishes) s.dishes = {}
    s.dishes[dishId] = (s.dishes[dishId] || 0) + count
    recordTask(s, 'cook', count)
    behaviorEngine.notifyKitchenCook(s, now)
    return { ok: true, dish, count }
  }

  function tasteTitle(pet) {
    if (!pet) return null
    const snackDone = Array.isArray(pet.snackDiscovered) && pet.snackDiscovered.length >= snackIds.length
    const sigDishCount = Array.isArray(pet.dishDiscovered)
      ? pet.dishDiscovered.filter(id => signatureDishIds.includes(id)).length : 0
    const dishDone = sigDishCount >= signatureDishIds.length
    if (!snackDone && !dishDone) return null
    const pool = []
    for (const id of snackIds) pool.push(pet.snackTastes && pet.snackTastes[id])
    for (const id of signatureDishIds) pool.push(pet.dishTastes && pet.dishTastes[id])
    const fav = pool.filter(v => v === 'favorite').length
    const like = pool.filter(v => v === 'like').length
    const dislike = pool.filter(v => v === 'dislike').length
    if (dislike === 0 || fav + like >= 14) return '干饭小黑洞'
    if (dislike >= 9 && fav >= 2) return '傲娇美食家'
    if (dislike >= 8) return '专情挑嘴鼠'
    if (fav + like >= 11) return '快乐小馋猫'
    return '随性小食客'
  }

  function flavorClue(pet, category = 'snack') {
    if (!pet || (pet.bond || 0) < 25) return null
    const isSnack = category === 'snack'
    const ids = isSnack ? snackIds : signatureDishIds
    const tastes = isSnack ? (pet.snackTastes || {}) : (pet.dishTastes || {})
    const discovered = isSnack ? (pet.snackDiscovered || []) : (pet.dishDiscovered || [])
    const hiddenFavs = ids.filter(id => tastes[id] === 'favorite' && !discovered.includes(id))
    if (!hiddenFavs.length) return '已探明该类别的全部最爱口味！'
    const item = isSnack ? data.snacks[hiddenFavs[0]] : data.dishes[hiddenFavs[0]]
    return '风味线索：似乎偏爱「' + item.tags.join(' · ') + '」'
  }

  function flavorHint(pet, random = Math.random) {
    if (!pet) return null
    const hiddenSnackFavs = snackIds.filter(id =>
      pet.snackTastes && pet.snackTastes[id] === 'favorite' &&
      !(pet.snackDiscovered || []).includes(id))
    const hiddenDishFavs = signatureDishIds.filter(id =>
      pet.dishTastes && pet.dishTastes[id] === 'favorite' &&
      !(pet.dishDiscovered || []).includes(id))
    const pool = []
    for (const id of hiddenSnackFavs) pool.push(data.snacks[id].tags[Math.floor(random() * data.snacks[id].tags.length)])
    for (const id of hiddenDishFavs) pool.push(data.dishes[id].tags[Math.floor(random() * data.dishes[id].tags.length)])
    if (!pool.length) return null
    const tag = pool[Math.floor(random() * pool.length)]
    return '好想吃点' + tag + '风味的呀…'
  }

  function tasteSummary(pet, category = 'snack') {
    const isSnack = category === 'snack'
    const ids = isSnack ? snackIds : signatureDishIds
    const tastes = isSnack ? (pet.snackTastes || {}) : (pet.dishTastes || {})
    const discovered = isSnack ? (pet.snackDiscovered || []) : (pet.dishDiscovered || [])
    const counts = { favorite: 0, like: 0, neutral: 0, dislike: 0 }
    let found = 0
    for (const id of ids) {
      if (discovered.includes(id)) {
        found++
        const t = tastes[id] || 'neutral'
        if (counts[t] !== undefined) counts[t]++
      }
    }
    return {
      found,
      total: ids.length,
      counts,
      title: tasteTitle(pet),
      clue: flavorClue(pet, category)
    }
  }

  function checkTasteMilestones(s, pet, taste) {
    if (!pet.tasteRewarded) pet.tasteRewarded = defaultTasteRewarded()
    const cfg = data.sim.tasteMilestones
    const milestones = []
    if (taste === 'favorite' && !pet.tasteRewarded.firstFav) {
      pet.tasteRewarded.firstFav = true
      s.coins += cfg.firstFav.coins
      const bond = gainBond(pet, 'feed', cfg.firstFav.bond)
      milestones.push({ kind: 'firstFav', petName: pet.name, coins: cfg.firstFav.coins, bond, text: '首次发现 ' + pet.name + ' 的最爱！+' + cfg.firstFav.coins })
    }
    const snackCount = (pet.snackDiscovered || []).length
    if (snackCount >= cfg.halfSnack.count && !pet.tasteRewarded.halfSnack) {
      pet.tasteRewarded.halfSnack = true
      s.coins += cfg.halfSnack.coins
      const bond = gainBond(pet, 'feed', cfg.halfSnack.bond)
      milestones.push({ kind: 'halfSnack', petName: pet.name, coins: cfg.halfSnack.coins, bond, text: pet.name + ' 零食探索过半！+' + cfg.halfSnack.coins })
    }
    if (snackCount >= cfg.allSnack.count && !pet.tasteRewarded.allSnack) {
      pet.tasteRewarded.allSnack = true
      s.coins += cfg.allSnack.coins
      const bond = gainBond(pet, 'feed', cfg.allSnack.bond)
      milestones.push({ kind: 'allSnack', petName: pet.name, coins: cfg.allSnack.coins, bond, title: tasteTitle(pet), text: pet.name + ' 零食图鉴全满！+' + cfg.allSnack.coins })
    }
    const sigDishCount = (pet.dishDiscovered || []).filter(id => signatureDishIds.includes(id)).length
    if (sigDishCount >= cfg.halfDish.count && !pet.tasteRewarded.halfDish) {
      pet.tasteRewarded.halfDish = true
      s.coins += cfg.halfDish.coins
      const bond = gainBond(pet, 'feed', cfg.halfDish.bond)
      milestones.push({ kind: 'halfDish', petName: pet.name, coins: cfg.halfDish.coins, bond, text: pet.name + ' 食物探索过半！+' + cfg.halfDish.coins })
    }
    if (sigDishCount >= cfg.allDish.count && !pet.tasteRewarded.allDish) {
      pet.tasteRewarded.allDish = true
      s.coins += cfg.allDish.coins
      const bond = gainBond(pet, 'feed', cfg.allDish.bond)
      milestones.push({ kind: 'allDish', petName: pet.name, coins: cfg.allDish.coins, bond, title: tasteTitle(pet), text: pet.name + ' 食物图鉴全满！+' + cfg.allDish.coins })
    }
    return milestones
  }

  function tasteBubble(taste, itemName, isDish) {
    if (taste === 'favorite') return isDish ? '太好吃啦！人间美味💖' : '天呐是最爱的' + itemName + '💖'
    if (taste === 'like') return isDish ? '真香呀，大口干饭💛' : '好好吃！嚼嚼嚼💛'
    if (taste === 'neutral') return isDish ? '嗯，味道还不错～' : '谢谢主人～嚼嚼'
    return '这个味道怪怪的，我不要吃啦…'
  }

  function tryTriggerFeedRare(s, index, now, random) {
    const pet = s.rats[index]
    if (!pet || pet.health < 70) return null
    const rarePool = ['boggle', 'tail_wag', 'popcorn']
    const shuffled = rarePool.slice().sort(() => random() - 0.5)
    for (const id of shuffled) {
      const started = behaviorEngine.triggerRare(s, index, now, id)
      if (started) return started.discovery || { kind: 'rare_play', behaviorId: id, behaviorName: data.behaviors[id].name }
    }
    return null
  }

  function applyFeedEffects(s, index, item, category, now, random) {
    const pet = s.rats[index]
    const isDish = category === 'dish'
    const taste = (isDish ? pet.dishTastes[item.id] : pet.snackTastes[item.id]) || 'neutral'
    const multCfg = data.sim.tasteMultipliers[taste]
    const discoveredArr = isDish ? pet.dishDiscovered : pet.snackDiscovered
    const newlyDiscovered = !discoveredArr.includes(item.id)
    if (newlyDiscovered) discoveredArr.push(item.id)

    let loveGain = 0
    let bondGain = 0
    let rareEvent = null
    if (taste === 'dislike') {
      loveGain = multCfg.fixedLove
      bondGain = multCfg.fixedBond
      pet.love = clamp(pet.love + loveGain)
    } else {
      const warm = !isDish && totalLoveInfo(s).warmBonus
      loveGain = Math.round(item.love * multCfg.loveMult) + (warm ? 1 : 0)
      bondGain = Math.round(item.bond * multCfg.bondMult) + (warm ? 1 : 0)
      pet.food = clamp(pet.food + (item.food || 0))
      pet.love = clamp(pet.love + loveGain)
      if (item.health) pet.health = clamp(pet.health + item.health)
      if (item.energy) pet.energy = clamp((Number.isFinite(pet.energy) ? pet.energy : data.sim.defaultEnergy) + item.energy)
      if (item.giftReduce) pet.giftTimer = Math.max(0, pet.giftTimer - item.giftReduce)
      if (taste === 'favorite') {
        pet.energy = clamp((Number.isFinite(pet.energy) ? pet.energy : data.sim.defaultEnergy) + multCfg.energyBonus)
        pet.giftTimer = Math.max(0, pet.giftTimer - multCfg.giftReduce)
      }
      if (item.rareBoost) {
        behaviorEngine.grantRareBoost(pet, item.rareBoost.mult, item.rareBoost.seconds, now)
      }
      if (!isDish) {
        pet.snackTimer = data.sim.snackCooldown
      }
    }
    bondGain = gainBond(pet, 'feed', bondGain)
    const bubbleText = tasteBubble(taste, item.shortName || item.name, isDish)
    if (newlyDiscovered && !item.party) {
      remember(s, taste === 'favorite' ? 'favorite' : 'taste', [pet], { detail: item.name })
    }
    const milestones = checkTasteMilestones(s, pet, taste)
    const tierUnlock = syncLoveProgress(s)
    const shouldTryRare = (item.triggerRareOnLike && (taste === 'favorite' || taste === 'like')) ||
      (taste === 'favorite' && pet.health >= 75 && random() < 0.45)
    if (shouldTryRare && !item.party) {
      const triggered = tryTriggerFeedRare(s, index, now, random)
      if (triggered && triggered.kind === 'rare') rareEvent = triggered
    }
    return {
      taste,
      tasteInfo: multCfg,
      newlyDiscovered,
      loveGain,
      bondGain,
      bubbleText,
      milestones,
      tierUnlock,
      rareEvent
    }
  }

  function feedSnack(s, index, snackId, now = s.time, random = Math.random) {
    simClockNow = now
    const pet = s.rats[index]
    const snack = data.snacks[snackId]
    if (!pet || !snack) return { ok: false, text: '未找到鼠鼠或零食' }
    if (snack.party) return { ok: false, reason: 'party', text: '星光拼盘请点空地板摆出，大家一起享用！' }
    if (!s.snacks || (s.snacks[snackId] || 0) <= 0) return { ok: false, reason: 'empty', text: '零食库存不足啦' }
    if (isRatAsleep(s, index, now, true)) {
      return { ok: false, reason: 'sleeping', text: pet.name + '正在呼呼大睡，等醒了再喂零食吧～' }
    }
    if ((pet.snackTimer || 0) > 0) {
      return { ok: false, reason: 'cooldown', remaining: pet.snackTimer, text: pet.name + '刚吃过零食，' + pet.snackTimer + '秒后再喂吧～' }
    }
    s.active = index
    secrets.observeFeed(s, index, now)
    s.snacks[snackId]--
    recordTask(s, 'snack')
    if (s.snacks[snackId] <= 0) delete s.snacks[snackId]
    const outcome = applyFeedEffects(s, index, snack, 'snack', now, random)
    fulfillWish(s, pet, 'snack', snackId)
    if (!outcome.rareEvent) {
      behaviorEngine.startFeedBehavior(s, index, now, 'hand_feed_snack', {
        bubbleText: outcome.bubbleText,
        extra: { itemId: snackId, taste: outcome.taste }
      })
    }
    const bonusGift = outcome.taste !== 'dislike' ? gift(s, pet, now, index, random, true) : false
    return Object.assign({ ok: true, category: 'snack', item: snack, petIndex: index, gift: bonusGift }, outcome)
  }

  function feedDish(s, index, dishId, now = s.time, random = Math.random) {
    simClockNow = now
    const pet = s.rats[index]
    const dish = data.dishes[dishId]
    if (!pet || !dish) return { ok: false, text: '未找到鼠鼠或食物' }
    if (!s.dishes || (s.dishes[dishId] || 0) <= 0) return { ok: false, reason: 'empty', text: '食物库存不足啦' }
    if (isRatAsleep(s, index, now, true)) {
      return { ok: false, reason: 'sleeping', text: pet.name + '正在睡觉，醒来再吃正餐吧～' }
    }
    if (pet.food >= data.sim.dishMaxFood) {
      return { ok: false, reason: 'full', text: '刚吃太饱啦，待会儿再吃正餐吧～' }
    }
    s.active = index
    secrets.observeFeed(s, index, now)
    s.dishes[dishId]--
    if (s.dishes[dishId] <= 0) delete s.dishes[dishId]
    const outcome = applyFeedEffects(s, index, dish, 'dish', now, random)
    fulfillWish(s, pet, 'dish', dishId)
    if (!outcome.rareEvent) {
      behaviorEngine.startFeedBehavior(s, index, now, 'hand_feed_dish', {
        bubbleText: outcome.bubbleText,
        extra: { itemId: dishId, taste: outcome.taste }
      })
    }
    const bonusGift = outcome.taste !== 'dislike' ? gift(s, pet, now, index, random, true) : false
    if (outcome.taste !== 'dislike' && pet.giftTimer) {
      pet.giftTimer = Math.max(0, pet.giftTimer - 6)
    }
    return Object.assign({ ok: true, category: 'dish', item: dish, petIndex: index, gift: bonusGift }, outcome)
  }

  function servePartyPlatter(s, x, depth, now = s.time, random = Math.random) {
    const snack = data.snacks.cheesePlatter
    if (!s.snacks || (s.snacks.cheesePlatter || 0) <= 0) return { ok: false, reason: 'empty', text: '星光拼盘库存不足啦' }
    const roomRats = ratsInRoom(s, s.room)
    if (!roomRats.length) {
      return { ok: false, reason: 'no_rats_in_room', text: '这个房间里现在没有鼠鼠哦，去鼠鼠所在的房间摆出吧～' }
    }
    const awakeIndices = []
    roomRats.forEach(({ index }) => {
      if (!isRatAsleep(s, index, now, true)) awakeIndices.push(index)
    })
    if (!awakeIndices.length) return { ok: false, reason: 'all_sleeping', text: '大家都在睡觉，等醒了再开零食派对吧～' }
    s.snacks.cheesePlatter--
    recordTask(s, 'snack')
    if (s.snacks.cheesePlatter <= 0) delete s.snacks.cheesePlatter
    const participants = []
    const milestones = []
    let tierUnlock = null
    for (const idx of awakeIndices) {
      const outcome = applyFeedEffects(s, idx, snack, 'snack', now, random)
      if (awakeIndices.length >= 2) {
        s.rats[idx].love = clamp(s.rats[idx].love + 2)
        gainBond(s.rats[idx], 'feed', 1)
      }
      participants.push({
        index: idx,
        petName: s.rats[idx].name,
        taste: outcome.taste,
        newlyDiscovered: outcome.newlyDiscovered,
        bubbleText: awakeIndices.length >= 2 && outcome.taste === 'favorite'
          ? '大家一起开派对太幸福啦💖'
          : outcome.bubbleText
      })
      for (const ms of outcome.milestones) milestones.push(ms)
      if (outcome.tierUnlock) tierUnlock = outcome.tierUnlock
    }
    const finalTier = syncLoveProgress(s)
    if (finalTier) tierUnlock = finalTier
    behaviorEngine.startPartyFeast(s, x, depth, now, participants)
    return {
      ok: true,
      friendEvent: recordGroup(s, awakeIndices.map(idx => s.rats[idx]), 'party'),
      x,
      depth,
      participants,
      partyCheer: participants.length >= 2,
      milestones,
      tierUnlock
    }
  }

  function lureWithFood(s, category, itemId, x, depth, now = s.time, random = Math.random) {
    return behaviorEngine.triggerFoodLure(s, category, itemId, x, depth, now, random)
  }

  function stageIndex(pet) {
    const stages = data.sim.stages
    for (let i = stages.length - 1; i > 0; i--) {
      if (pet.age >= stages[i].minAge) return i
    }
    return 0
  }

  function stage(pet) {
    return data.sim.stages[stageIndex(pet)].name
  }

  function growth(pet) {
    const index = stageIndex(pet)
    const current = data.sim.stages[index]
    const next = data.sim.stages[index + 1]
    if (!next) return current.growth
    const progress = (pet.age - current.minAge) / (next.minAge - current.minAge)
    return current.growth + (next.growth - current.growth) * progress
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

  const accessories = { none: '不佩戴', bow: '蝴蝶结', scarf: '小围巾', crown: '小皇冠' }
  function canDress(pet) {
    const { stages, bondStages } = data.sim
    return pet.age >= stages[stages.length - 1].minAge || pet.bond >= bondStages[bondStages.length - 1].minBond
  }

  function dressRat(pet, id) {
    if (!canDress(pet) || !Object.keys(accessories).includes(id)) return false
    pet.accessory = id
    return true
  }

  const themes = {
    blossom: { name: '春樱来信', price: 180, wall: '#f69cba44', rug: ['#f4c5c8', '#b57c8a', '#be7287'], accent: '#fff1e9' },
    maple: { name: '枫糖午后', price: 260, wall: '#eda24355', rug: ['#eeba80', '#af694a', '#a96244'], accent: '#b65333' },
    frost: { name: '初雪星夜', price: 360, wall: '#80a3e565', rug: ['#acccdc', '#6986ac', '#637a99'], accent: '#ffffff' }
  }

  function applyTheme(s, id) {
    if (id === 'original') {
      delete s.floors[s.room].theme
      return true
    }
    if (!Object.keys(themes).includes(id)) return false
    if (!s.themes.includes(id)) {
      if (!canSpend(s, themes[id].price)) return false
      s.coins -= themes[id].price
      s.themes.push(id)
    }
    s.floors[s.room].theme = id
    return true
  }

  const interactions = {
    recordConsole: { hint: '轻点转动黑胶，同房鼠鼠心情 +3', seconds: 300 },
    miniFridge: { hint: '轻点取出一份新鲜食材', seconds: 900 },
    teaTrolley: { hint: '轻点开茶会，领零食吸引鼠鼠', seconds: 600 },
    lamp: { hint: '轻点洒下星光，同房鼠鼠精力 +8', seconds: 300 }
  }

  function useFurniture(s, id, now = s.time, random = Math.random) {
    const spot = layoutFor(s)[id]
    if (!spot || !interactions[id] || !s.owned[id]) return null
    const left = Math.ceil(((s.furnitureTimers[id] || 0) - now) / 1000)
    if (left > 0) return { text: '现实时间还需 ' + Math.ceil(left / 60) + ' 分钟' }
    const guests = ratsInRoom(s)
    if (!guests.length && (id === 'lamp' || id === 'recordConsole')) return { text: '等鼠鼠回房再一起玩吧' }
    s.furnitureTimers[id] = now + interactions[id].seconds * 1000
    if (id === 'miniFridge') {
      const food = ingredientIds[Math.floor(random() * ingredientIds.length)]
      s.ingredients[food] = (s.ingredients[food] || 0) + 1
      return { ok: true, ingredient: food, text: '打开保鲜格 · ' + data.ingredients[food].name + ' +1' }
    }
    if (id === 'teaTrolley') {
      const food = random() < 0.5 ? 'sunflower' : 'oats'
      s.snacks[food] = (s.snacks[food] || 0) + 1
      lureWithFood(s, 'snack', food, spot.x, spot.depth, now, random)
      return { ok: true, snack: food, text: '下午茶时间 · ' + data.snacks[food].name + ' +1' }
    }
    const lamp = id === 'lamp'
    const key = lamp ? 'energy' : 'love'
    for (const { pet } of guests) pet[key] = clamp(pet[key] + (lamp ? 8 : 3))
    return { ok: true, text: lamp ? '星光小憩 · 精力 +8' : '跟着节拍摇一摇 · 心情 +3', tierUnlock: syncLoveProgress(s) }
  }

  function renameRat(s, index, nextName) {
    const pet = s.rats[index]
    if (!pet || typeof nextName !== 'string') return false
    const trimmed = Array.from(nextName.trim().replace(/[\r\n\t]/g, ' ')).slice(0, 6).join('')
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
      room: petRoom(s, parentA),
      generation: inherited.generation,
      parents: inherited.parents,
      traits: inherited.traits,
      behaviorGenes: inherited.behaviorGenes,
      ...inheritTastes(parentA, parentB, inherited.traits.primary, random),
      snackDiscovered: [],
      dishDiscovered: [],
      snackTimer: 0,
      tasteRewarded: defaultTasteRewarded(),
      energy: defaultEnergyForIndex(s.rats.length),
      discovered: [],
      bond: 5
    }, random)
    welcomeRat(s, baby)
    remember(s, 'birth', [baby])
    syncLoveProgress(s)
    return baby
  }

  function roomAlerts(s) {
    const litterRoom = sharedRoom(s, 'litterBox')
    const foodRoom = sharedRoom(s, 'foodBowl')
    const waterRoom = sharedRoom(s, 'waterBowl')
    const litterCap = litterCapacity(s)
    const litterTotal = litterCount(s)
    return rooms.map((_, idx) => {
      if (idx >= s.unlocked) return null
      const floor = s.floors[idx]
      const hasLitter = litterRoom === idx
      const litterRewards = hasLitter ? (s.litter && s.litter.rewards) || 0 : 0
      const litterFull = hasLitter && litterTotal >= litterCap
      const floorRewards = floor.rewards || 0
      const floorDirt = floor.dirt || 0
      const dirtyAlert = floorDirt >= data.sim.maxRoomDirt
      const emptyFood = foodRoom === idx && s.bowls.food.amount === 0
      const emptyWater = waterRoom === idx && s.bowls.water.amount === 0
      const needsAttention = dirtyAlert || litterFull || emptyFood || emptyWater
      const totalRewards = floorRewards + litterRewards
      return {
        room: idx,
        rats: ratsInRoom(s, idx).length,
        floorRewards,
        litterRewards,
        totalRewards,
        floorDirt,
        dirtyAlert,
        hasLitter,
        litterFull,
        emptyFood,
        emptyWater,
        needsAttention,
        hasNotice: needsAttention || totalRewards > 0
      }
    })
  }

  return {
    secrets,
    goldPerHappyPoop,
    starterOrder, starterReserve, starterSetup, canSpend, trialFood, tasks, dailyReady, dailyReward, claimDaily, recipeHint,
    accessories, canDress, dressRat, themes, applyTheme, interactions, useFurniture,
    data, rooms, items, stats, profiles, adoptionCost, adoptionPrice, adopt, needsCare,
    bowlCapacity, foodRefillPlan, buyAndRefill, buyFood, containerIds, containerStyle, containerOffer,
    litterCount, litterCapacity,
    restore, happy, advance, ratMotion, care, enter, price, buy, stage, growth, bondStage, bondBonus, bondProgress, wishReward, roomAlerts, traitLabel,
    advanceClock, timeInfo, ratStatusInfo, wakeElapsed: behaviorEngine.wakeElapsed,
    interactRat, tapFloor, changeWish, takePhoto, memoryLabel, isHighlight, renameRat, breed, behaviorSummary: behaviorEngine.behaviorSummary,
    friendship, friendList, socialStatus: behaviorEngine.socialStatus, inviteFriend: behaviorEngine.inviteFriend,
    restSlots: behaviorEngine.restSlots,
    behaviorWeight: behaviorEngine.behaviorWeight, isSleepingRoute: behaviorEngine.isSleepingRoute,
    baseType, itemDef, pieceName, getDurability, consumeDurability, roomPropCount, nextPropInstanceId, roomComfort,
    activityZones, zoneHint,
    pieces, pieceView, decorNames, boundPosition, fits, suggest, layoutFor, commitLayout, bowlRoom, sharedRoom,
    clearance: navigation.clearance,
    snackIds, ingredientIds, dishIds, signatureDishIds,
    totalLoveInfo, syncLoveProgress, isKitchenUnlocked,
    buySnack, buyIngredient, buyToStorage, buyContainer, onSale,
    furnitureRoom, isCoreFurniture, canStorePiece, storePiece,
    matchRecipe, cook, maxCraftable, batchCook,
    generateTastes, inheritTastes, tasteTitle, flavorClue, flavorHint, tasteSummary,
    feedSnack, feedDish, servePartyPlatter, lureWithFood,
    petRoom, ratsInRoom, startRoomChange: behaviorEngine.startRoomChange
  }
}

if (typeof module !== 'undefined') module.exports = createModel

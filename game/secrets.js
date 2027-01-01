'use strict'

// 食物只在投放、送达、取回、吃掉时转移。行程可随时被照顾、换房或读档打断。
function createSecretSystem(data, helpers) {
  const { journeys, baseType, layoutFor, remember, pieceName, friendship } = helpers
  const materials = ['棉花', '碎纸', '小毛毯', '旧衣服', '柔软垫材']
  const capacity = 6
  const layers = 4
  const basket = { x: 325, depth: 0.82 }
  const incidents = {
    cushion: '把抱枕推歪了', tissue: '把纸巾撕了一地', bag: '把零食袋拖到了角落',
    ball: '把球推进了沙发底下', squat: '偷偷占了伙伴的小窝'
  }
  const habits = {
    feed: '会回到老地方等你喂饭', sleep: '最爱在熟悉的小窝睡觉', ball: '睡醒就想找球玩',
    stash: '习惯存下几口夜宵', explore: '喜欢独自去探险', follow: '喜欢跟着你的指尖跑',
    shy: '见到陌生家具会先躲起来'
  }
  const allowedSnacks = Object.keys(data.snacks).filter(id => !data.snacks[id].party)
  const pick = (list, random) => list[Math.floor(random() * list.length)]
  const roomOf = (s, pet) => s.floors[pet.room].secrets
  const hasTag = (id, tag) => (data.furniture[baseType(id)].tags || []).includes(tag)
  const isToy = id => hasTag(id, 'toy')
  const canNest = id => baseType(id) === 'cardboardBox' || hasTag(id, 'rest')
  const canHide = id => canNest(id) || ['basket', 'stool', 'tea', 'bookcase', 'nightstand'].includes(id)
  const byId = (s, id) => s.rats.find(p => p.id === id)
  const foodName = id => id === 'food' ? '主粮' : data.snacks[id].shortName || data.snacks[id].name
  const timers = ['carryAfter', 'stashAfter', 'waitAfter', 'supperAfter']

  function newPet() {
    return { habitCalendar: 'beijing', notes: {}, feed: null, waitingSpot: null, bed: null, materials: [], snacks: [],
      carryAfter: 0, stashAfter: 0, waitAfter: 0, supperAfter: 0 }
  }

  function newRoom() {
    return { nests: {}, caches: [], incident: null, prankAfter: 60 }
  }

  function restore(s) {
    const layouts = s.floors.map((_, r) => r < s.unlocked ? layoutFor(s, r) : {})
    const today = s.calendarDay
    const validSpot = spot => spot && Number.isInteger(spot.room) && spot.room >= 0 && spot.room < s.unlocked &&
      Number.isFinite(spot.x) && spot.x >= 0 && spot.x <= 390 && Number.isFinite(spot.depth) && spot.depth >= 0 && spot.depth <= 1
    const list = (value, validate, max) => Array.isArray(value) ? value.filter(validate).slice(0, max) : []
    for (const pet of s.rats) {
      const raw = pet.secret || {}
      const mem = pet.secret = newPet()
      // 旧档只有游戏日。用最后存档的现实日期作锚，保留已经积累的观察次数。
      const legacy = raw.habitCalendar !== 'beijing'
      const validDay = day => Number.isSafeInteger(day) && (legacy ? day > 0 && day <= s.clock.day : day <= today)
      const restoredDay = day => legacy ? Math.min(today, helpers.calendarDay(s.time)) : day
      for (const field of timers) {
        if (Number.isSafeInteger(raw[field])) mem[field] = Math.max(0, Math.min(raw[field], pet.simSeconds + 600))
      }
      for (const key of Object.keys(habits)) {
        const row = raw.notes && raw.notes[key]
        if (row && validDay(row.day) && Number.isInteger(row.days) && row.days > 0) {
          mem.notes[key] = { days: Math.min(row.days, 3), day: restoredDay(row.day) }
        }
      }
      if (validSpot(raw.feed) && validDay(raw.feed.day) && [1, 2, 3].includes(raw.feed.days)) {
        mem.feed = { ...raw.feed, day: restoredDay(raw.feed.day) }
      }
      if (validSpot(raw.waitingSpot) && learned(pet, 'feed')) mem.waitingSpot = raw.waitingSpot
      if (raw.bed && Number.isInteger(raw.bed.room) && layouts[raw.bed.room] &&
          Object.keys(layouts[raw.bed.room]).includes(raw.bed.id) && canNest(raw.bed.id)) mem.bed = raw.bed
      mem.materials = list(raw.materials, m => materials.includes(m), layers)
      mem.snacks = list(raw.snacks, id => allowedSnacks.includes(id), capacity)
    }
    s.floors.forEach((floor, r) => {
      const raw = floor.secrets || {}
      const room = floor.secrets = newRoom()
      const ids = Object.keys(layouts[r])
      for (const id of ids.filter(canNest)) {
        const nest = raw.nests && raw.nests[id]
        if (!nest) continue
        const builders = [...new Set(list(nest.builders, owner => byId(s, owner), layers))]
        const pile = list(nest.layers, m => materials.includes(m), layers)
        if (builders.length && pile.length) room.nests[id] = { builders, layers: pile }
      }
      if (Array.isArray(raw.caches)) {
        for (const cache of raw.caches) {
          if (!cache || !byId(s, cache.petId) || !ids.includes(cache.id) || !canHide(cache.id) ||
              room.caches.some(c => c.petId === cache.petId)) continue
          const items = list(cache.items, id => id === 'food' || allowedSnacks.includes(id), capacity)
          if (items.length) room.caches.push({ id: cache.id, petId: cache.petId, items, seen: cache.seen === true })
        }
      }
      const event = raw.incident
      if (event && Object.keys(incidents).includes(event.kind) && byId(s, event.petId) && ids.includes(event.id) &&
          (event.kind !== 'ball' || (ids.includes(event.toy) && isToy(event.toy)))) {
        room.incident = { kind: event.kind, id: event.id, petId: event.petId }
        if (event.kind === 'ball') room.incident.toy = event.toy
      }
      if (Number.isSafeInteger(raw.prankAfter)) room.prankAfter = Math.max(0, Math.min(raw.prankAfter, s.outside + 600))
    })
  }

  function learned(pet, key) {
    const note = pet.secret.notes[key]
    return note && note.days >= 3
  }

  function observe(s, pet, key, streak) {
    const mem = pet.secret
    const day = s.calendarDay
    const old = mem.notes[key]
    if (learned(pet, key) || (old && old.day === day && !streak)) return
    const days = streak || (old ? old.days + 1 : 1)
    mem.notes[key] = { day, days }
    if (days === 3) remember(s, 'habit', [pet], { detail: habitText(pet, key), habit: key })
  }

  function habitText(pet, key) {
    const { bed, waitingSpot } = pet.secret
    if (key === 'feed' && waitingSpot) {
      const side = waitingSpot.x < 140 ? '左边' : waitingSpot.x > 250 ? '右边' : '中间'
      return '饿了会在' + data.rooms[waitingSpot.room].name + side + '等你'
    }
    if (key === 'sleep' && bed) return '喜欢睡在' + pieceName(bed.id) + (bed.id === 'sofa' ? (leftSide(pet) ? '左边' : '右边') : '里')
    return habits[key]
  }

  function observeFeed(s, index, time) {
    const pet = s.rats[index]
    const mem = pet.secret
    const { x, depth } = helpers.ratMotion(s, index, time)
    const point = { room: pet.room, x: Math.max(26, Math.min(364, x)), depth: Math.max(0.06, Math.min(0.95, depth)) }
    const last = mem.feed
    const day = s.calendarDay
    const nearby = last && last.room === point.room && Math.hypot(point.x - last.x, (point.depth - last.depth) * 390) <= 62
    if (last && last.day === day) return
    const repeats = nearby && last.day === day - 1
    const days = repeats ? Math.min(3, last.days + 1) : 1
    // 用第一天的位置作锚点，防止每天挪一点也被认成同一个地方。
    mem.feed = { ...(repeats ? last : point), day, days }
    if (days === 3) mem.waitingSpot = { room: mem.feed.room, x: mem.feed.x, depth: mem.feed.depth }
    observe(s, pet, 'feed', days)
  }

  function observeSleep(s, pet, id) {
    const bed = pet.secret.bed
    const nest = roomOf(s, pet).nests[id]
    if (!bed || id === bed.id || (nest && nest.builders.includes(pet.id))) {
      pet.secret.bed = { room: pet.room, id }
      observe(s, pet, 'sleep')
    }
  }

  const leftSide = pet => pet.traits.primary === 'timid' || pet.coat % 2 === 0
  function restSpot(room, id, pos) {
    if (baseType(id) === 'cardboardBox') return room.nests[id] ? [0, 6] : null
    const pads = data.furniture[baseType(id)].cushions
    return pads && pads[pos.turn]
  }

  function nestPad(s, room, id, pos) {
    const pad = restSpot(room, id, pos) || [0, 3]
    if (id !== 'sofa' || pos.turn !== 0) return pad
    const owner = byId(s, room.nests[id].builders[0])
    return [pad[0] + (leftSide(owner) ? -24 : 24), pad[1]]
  }

  function preferredBed(pet, ids) {
    const bed = pet.secret.bed
    return bed && bed.room === pet.room && ids.includes(bed.id) ? bed.id : null
  }

  function nestSite(s, pet, layout) {
    const { nests } = roomOf(s, pet)
    const sites = Object.keys(layout).filter(canNest)
    const own = sites.find(id => nests[id] && nests[id].layers.length < layers && nests[id].builders.includes(pet.id))
    const shared = sites.find(id => nests[id] && nests[id].layers.length < layers &&
      nests[id].builders.some(owner => friendship(s, pet, byId(s, owner)).stage.close))
    if (own) return own
    if (shared) return shared
    const free = sites.filter(id => !nests[id])
    return free.find(id => baseType(id) === 'cardboardBox') || preferredBed(pet, free) || free[0]
  }

  // 同房好友可以从主人的材料篮领活。每个篮子同时只有一趟在途，途中打断仍由原主保管。
  function buildingTask(s, pet, layout) {
    const owners = [pet, ...s.rats.filter(other => other !== pet && other.room === pet.room &&
      other.secret.materials.length && friendship(s, pet, other).stage.close)]
    for (const owner of owners) {
      const mem = owner.secret
      if (!mem.materials.length || owner.simSeconds < mem.carryAfter) continue
      const id = nestSite(s, owner, layout)
      const nest = roomOf(s, pet).nests[id]
      if (!id || (owner !== pet && (!nest || !nest.builders.includes(owner.id)))) continue
      if (s.rats.some(other => {
        const route = journeys.get(other)
        return route && route.extra && route.extra.owner === owner.id
      })) continue
      return { owner: owner.id, pickup: mem.materials[0], id }
    }
    return null
  }

  function provide(s, pet, item) {
    if (!s.rats.includes(pet)) return false
    const mem = pet.secret
    if (materials.includes(item)) {
      const id = nestSite(s, pet, layoutFor(s, pet.room))
      const nest = roomOf(s, pet).nests[id]
      if (!id || mem.materials.length + (nest ? nest.layers.length : 0) >= layers) return false
      mem.materials.push(item)
    } else {
      const cache = cacheFor(s, pet)
      if (!allowedSnacks.includes(item) || !s.snacks[item] || mem.snacks.length + (cache ? cache.items.length : 0) >= capacity) return false
      if (s.guide && !s.guide.snack && item === 'sunflower' && s.snacks[item] === 1) return false
      if (--s.snacks[item] === 0) delete s.snacks[item]
      mem.snacks.push(item)
    }
    return true
  }

  function refund(s, items) {
    for (const item of items) {
      if (item === 'food') s.foodStock++
      else s.snacks[item] = (s.snacks[item] || 0) + 1
    }
  }

  function recall(s, pet) {
    refund(s, pet.secret.snacks.splice(0))
  }

  function listFood(items) {
    return [...new Set(items)].map(item => foodName(item) + ' ×' + items.filter(id => id === item).length)
  }

  function reveal(s, id) {
    const found = s.floors[s.room].secrets.caches.filter(c => c.id === id)
    for (const cache of found) {
      if (!cache.seen) remember(s, 'hoard', [byId(s, cache.petId)], { room: s.room, detail: listFood(cache.items).join('、') })
      cache.seen = true
    }
    return found
  }

  function collect(s, cache) {
    const { caches } = s.floors[s.room].secrets
    const index = caches.indexOf(cache)
    if (index < 0 || !cache.seen) return false
    refund(s, cache.items)
    caches.splice(index, 1)
    return true
  }

  function removePiece(s, r, id) {
    const room = s.floors[r].secrets
    if (room.incident && (room.incident.id === id || room.incident.toy === id)) room.incident = null
    delete room.nests[id]
    for (const pet of s.rats) {
      const bed = pet.secret.bed
      if (bed && bed.room === r && bed.id === id) pet.secret.bed = null
    }
    for (const cache of room.caches) if (cache.id === id) refund(s, cache.items)
    room.caches = room.caches.filter(cache => cache.id !== id)
  }

  function newPiece(s, id) {
    if (!canNest(id) && !isToy(id) && data.furniture[baseType(id)].category !== 'furniture') return
    for (const pet of s.rats) {
      if (pet.room === s.room && pet.traits.primary === 'timid') helpers.engine().getRuntime(pet).stranger = id
    }
  }

  function canSpare(s) {
    // 每只留一餐，再扣掉已出发、尚未取粮的食客。
    const reserved = s.rats.filter(p => {
      const route = journeys.get(p)
      return route && route.kind === 'food' && !route.used
    }).length
    return !s.guide && s.bowls.food.amount > s.rats.length + reserved
  }

  function cacheFor(s, pet) {
    return roomOf(s, pet).caches.find(c => c.petId === pet.id)
  }

  function hidingPlace(s, pet, layout, random) {
    const cache = cacheFor(s, pet)
    if (cache) return cache.items.length < capacity ? cache.id : null
    const ids = Object.keys(layout).filter(canHide)
    const box = ids.find(id => baseType(id) === 'cardboardBox')
    if (box && (pet.traits.primary === 'smart' || random() < 0.6)) return box
    return pet.traits.primary === 'timid' && layout.sofa ? 'sofa' : pick(ids, random)
  }

  function start(s, index, time, action, target, options) {
    return helpers.engine().startBehaviorRoute(s, index, time, action, target, options).route
  }

  function visit(s, index, time, layout, id, action, options) {
    const pos = layout[id]
    const spot = helpers.engine().furnitureSideSpot(id, pos, null, 0.055)
    return start(s, index, time, action, spot, { ...options, targetId: id, targetPos: pos })
  }

  function prank(s, index, time, layout, random) {
    const pet = s.rats[index]
    const room = roomOf(s, pet)
    if (room.incident || s.outside < room.prankAfter || random() >= (pet.traits.primary === 'brave' ? 0.18 : 0.11)) return false
    const ids = Object.keys(layout)
    const home = data.rooms[pet.room].furniture[0]
    const options = [{ kind: 'tissue', id: home }, { kind: 'bag', id: home }]
    if (layout.pillow || layout.sofa) options.push({ kind: 'cushion', id: layout.pillow ? 'pillow' : 'sofa' })
    const toy = ids.find(id => isToy(id) && !s.rats.some(other => {
      const route = journeys.get(other)
      return route && route.targetId === id
    }))
    if (layout.sofa && toy) options.push({ kind: 'ball', id: 'sofa', toy })
    const id = Object.keys(room.nests).find(site => !room.nests[site].builders.includes(pet.id) && !s.rats.some(other => {
      const route = journeys.get(other)
      return route && route.room === pet.room && route.rest && route.rest.id === site
    }))
    if (id) options.push({ kind: 'squat', id })
    const incident = { ...pick(options, random), petId: pet.id }
    const optionsForRoute = { bubbleText: '没人看见吧…', duration: 1900, extra: { incident } }
    if (incident.kind === 'bag') start(s, index, time, 'sniff', { x: 43, depth: 0.9 }, optionsForRoute)
    else visit(s, index, time, layout, incident.id, 'sniff', optionsForRoute)
    room.prankAfter = s.outside + 30
    return true
  }

  function investigate(s, incident, time = s.time) {
    const room = s.floors[s.room].secrets
    if (!incident || room.incident !== incident) return null
    room.incident = null
    const pet = byId(s, incident.petId)
    const detail = incidents[incident.kind]
    const entry = remember(s, 'mischief', [pet], { detail, room: s.room })
    if (entry) entry.prank = incident.kind
    const route = journeys.get(pet)
    const engine = helpers.engine()
    const busy = route && (route.kind || route.rest || route.partner || route.layer === 'rare' ||
      engine.isSleepingRoute(route) || ['use_litter', 'change_room', 'party_feast', 'hand_feed_snack', 'hand_feed_dish'].includes(route.behavior))
    if (pet.room === s.room && !busy && !engine.isWaking(pet, time)) {
      const index = s.rats.indexOf(pet)
      const pos = helpers.ratMotion(s, index, time)
      start(s, index, time, 'flee_hide', { x: pos.x < 195 ? 330 : 60, depth: 0.65, right: pos.x < 195 }, {
        speed: 195, duration: 1800, bubbleText: '才、才不是我！'
      })
    } else engine.getRuntime(pet).guilty = true
    return pet.name + detail + '！' + (entry && entry.photo ? ' 已拍照' : '')
  }

  function decide(s, index, time, layout, random, period, toys) {
    const pet = s.rats[index]
    const engine = helpers.engine()
    const runtime = engine.getRuntime(pet)
    const mem = pet.secret
    if (runtime.guilty || (runtime.stranger && layout[runtime.stranger])) {
      const shy = !runtime.guilty && layout[runtime.stranger]
      runtime.guilty = runtime.stranger = null
      const flee = engine.triggerFlee(s, index, time, layout, random)
      if (flee) {
        flee.route.bubbleText = shy ? '那是什么新东西？' : '我什么都没做哦…'
        if (shy) observe(s, pet, 'shy')
        return true
      }
    }
    if (runtime.justWoke) {
      runtime.justWoke = false
      if (toys.length && engine.isReady(pet, 'play_ball', time) &&
          (learned(pet, 'ball') || random() < engine.behaviorWeight(pet, 'play_ball') * 0.33)) {
        const route = engine.playBall(s, index, time, layout, toys, random)
        route.afterWake = true
        return true
      }
    }
    if (pet.food < 40 || pet.water < 40) return false
    const task = buildingTask(s, pet, layout)
    if (task) {
      start(s, index, time, 'sniff', basket, { duration: 700, bubbleText: task.owner === pet.id ? '这个软乎乎！' : '我也来帮忙～', extra: task })
      return true
    }
    const snack = mem.snacks[0]
    if (pet.simSeconds >= mem.stashAfter && (snack || (layout.foodBowl && canSpare(s) && pet.food >= 65))) {
      const id = hidingPlace(s, pet, layout, random)
      const distracted = !s.rats.some(other => other !== pet && other.room === pet.room && !journeys.has(other))
      const weight = engine.behaviorWeight(pet, 'stash_food', distracted ? 1 : 0.35, period)
      if (id && (snack || random() < Math.min(0.6, weight * (learned(pet, 'stash') ? 0.26 : 0.17)))) {
        const options = { duration: 800, bubbleText: '留一口…', extra: { pickup: snack || 'food', id } }
        if (snack) start(s, index, time, 'sniff', basket, options)
        else visit(s, index, time, layout, 'foodBowl', 'sniff', options)
        return true
      }
    }
    return prank(s, index, time, layout, random)
  }

  function deliver(s, pet, id, item, layout, ownerId) {
    const room = roomOf(s, pet)
    const mem = pet.secret
    if (materials.includes(item)) {
      const owner = byId(s, ownerId)
      if (!owner || owner.room !== pet.room || owner.secret.materials[0] !== item || nestSite(s, owner, layout) !== id) return
      const nest = room.nests[id] || { builders: [], layers: [] }
      room.nests[id] = nest
      nest.layers.push(owner.secret.materials.shift())
      if (!nest.builders.includes(pet.id)) nest.builders.push(pet.id)
      mem.bed = { room: pet.room, id }
      owner.secret.carryAfter = owner.simSeconds + 10
      if (nest.layers.length === layers) {
        const builders = nest.builders.map(owner => byId(s, owner))
        const together = builders.length > 1 ? '和' + builders.slice(1).map(p => p.name).join('、') + '一起' : ''
        remember(s, 'nest', builders, { room: pet.room, detail: together + '在' + pieceName(id) + '搭好了窝' })
        return '暖乎乎的小窝搭好了！'
      }
      return
    }
    const cache = cacheFor(s, pet) || { id, petId: pet.id, items: [] }
    if (cache.id !== id || cache.items.length >= capacity) return
    if (item === 'food') {
      if (mem.snacks.length || !layout.foodBowl || !canSpare(s)) return
      s.bowls.food.amount--
    } else {
      if (mem.snacks[0] !== item) return
      mem.snacks.shift()
    }
    if (!cache.items.length) room.caches.push(cache)
    cache.items.push(item)
    cache.seen = false
    mem.stashAfter = pet.simSeconds + (item === 'food' ? data.behaviors.stash_food.cooldown * 3 : 12)
    observe(s, pet, 'stash')
    if (cache.items.length === 1) return '家具下有窸窣声，长按找找看'
  }

  function nightSnack(s, pet, cache) {
    const room = roomOf(s, pet)
    if (!cache || cache !== cacheFor(s, pet) || pet.food >= 100) return
    const choice = cache.items.findIndex(id => pet.snackTastes[id] === 'favorite')
    const item = cache.items.splice(Math.max(0, choice), 1)[0]
    if (!cache.items.length) room.caches.splice(room.caches.indexOf(cache), 1)
    pet.food = helpers.clamp(pet.food + (item === 'food' ? data.sim.portionRestore : data.snacks[item].food))
    if (item === 'food') pet.foodTimer = data.sim.mealCooldown
    pet.secret.supperAfter = pet.simSeconds + 180
    remember(s, 'midnight', [pet], { detail: foodName(item) })
  }

  // 离线只搬玩家已放好的材料，夜里只动用已被发现的藏粮。
  function offline(s, pet, layout, period, elapsed) {
    const mem = pet.secret
    if (mem.materials.length && elapsed >= 30 && pet.simSeconds >= mem.carryAfter) {
      const id = nestSite(s, pet, layout)
      if (id) {
        deliver(s, pet, id, mem.materials[0], layout, pet.id)
        mem.carryAfter = pet.simSeconds + 30
      }
    }
    if (period !== 'night' && period !== 'lateNight') return
    if (pet.foodTimer || pet.food > helpers.petMealThreshold(pet) || pet.simSeconds < mem.supperAfter) return
    const cache = cacheFor(s, pet)
    if (cache && cache.seen) nightSnack(s, pet, cache)
  }

  // 先留一小段等候时间，之后照常排队吃饭。紧急需求直接交给原进餐调度。
  function beforeMeals(s, time, layouts) {
    const engine = helpers.engine()
    const night = ['night', 'lateNight'].includes(helpers.timeInfo(s).period)
    s.rats.forEach((pet, index) => {
      if (pet.foodTimer || pet.food < 40 || pet.water < 40 || engine.isWaking(pet, time)) return
      if (pet.water <= helpers.petMealThreshold(pet) && !pet.waterTimer && s.bowls.water.amount) return
      const route = journeys.get(pet)
      if (route) return
      const mem = pet.secret
      const spot = mem.waitingSpot
      if (spot && pet.food <= helpers.petMealThreshold(pet) + 2 && pet.simSeconds >= mem.waitAfter) {
        if (pet.room !== spot.room) {
          engine.startRoomChange(s, index, spot.room, time, { bubbleText: '去老地方等你～' })
          return
        }
        start(s, index, time, 'snack_beg', spot, { duration: 6500, bubbleText: '老地方，等你呀～', extra: { waiting: true } })
        mem.waitAfter = pet.simSeconds + 180
        return
      }
      const cache = night && cacheFor(s, pet)
      if (cache && pet.food <= 94 && pet.simSeconds >= mem.supperAfter) {
        visit(s, index, time, layouts[pet.room], cache.id, 'eat', {
          duration: 2600, bubbleText: '嘘…我的夜宵～', extra: { supper: cache }
        })
      }
    })
  }

  function finish(s, index, route, time, layout) {
    const pet = s.rats[index]
    const extra = route.extra
    let text
    if (extra.pickup) {
      if (!layout[extra.id]) return
      const building = materials.includes(extra.pickup)
      visit(s, index, time, layout, extra.id, building ? 'sniff' : 'stash_food', {
        duration: building ? 2200 : 3000, bubbleText: building ? '铺平一点～' : '悄悄藏好～',
        extra: { carrying: extra.pickup, owner: extra.owner }
      })
      return
    }
    if (extra.carrying) text = deliver(s, pet, route.targetId, extra.carrying, layout, extra.owner)
    if (extra.supper) nightSnack(s, pet, extra.supper)
    if (extra.incident) {
      const room = roomOf(s, pet)
      if (extra.incident.toy && !layout[extra.incident.toy]) return
      if (extra.incident.kind === 'squat' && !room.nests[route.targetId]) return
      room.incident = extra.incident
      room.prankAfter = s.outside + 200
      if (extra.incident.kind === 'squat') {
        const pos = layout[route.targetId]
        const pad = nestPad(s, room, route.targetId, pos)
        start(s, index, time, 'sniff', { x: pos.x + pad[0], depth: pos.depth, right: pos.x < 195 }, {
          targetId: route.targetId, targetPos: pos, duration: 12000,
          bubbleText: '借我躺一下…', extra: { squatting: true, elevation: pad[1] }
        })
      }
      text = '咦？点问号看看谁在捣蛋'
    }
    if (text && pet.room === s.room) return { kind: 'secret', text }
  }

  return {
    newPet, newRoom, restore, removePiece, newPiece, observe, observeFeed, observeSleep, learned, habitText,
    beforeMeals, offline, decide, finish, restSpot, nestPad, preferredBed, leftSide, materials, layers, basket, capacity, nestSite,
    provide, recall, listFood, foodName, reveal, collect, investigate
  }
}

if (typeof module !== 'undefined') module.exports = createSecretSystem

'use strict'

function createBehaviorEngine(data, helpers) {
  const { sim, touch } = data
  const { secrets } = helpers
  const runtimeStore = new WeakMap()
  const roomTapMemory = new WeakMap()
  const sleepTipShown = new WeakSet()
  const SLEEP_BEHAVIORS = new Set(Object.values(data.behaviors).filter(def => def.sleep).map(def => def.id))
  const wakeClip = data.art.clips.sleep_wake
  const wakeMs = wakeClip.ms * wakeClip.frames.length

  function getRuntime(pet) {
    let runtime = runtimeStore.get(pet)
    if (!runtime) {
      runtime = {
        cooldowns: {},
        nextDecision: 0,
        recentPets: [],
        awakeGuardUntil: 0,
        wakeUntil: 0,
        sleepTap: null,
        rareBoost: null
      }
      runtimeStore.set(pet, runtime)
    }
    return runtime
  }

  function grantRareBoost(pet, mult, seconds, now) {
    if (!pet || !mult || !seconds) return
    const runtime = getRuntime(pet)
    const until = now + seconds * 1000
    if (!runtime.rareBoost || until > runtime.rareBoost.until || mult > runtime.rareBoost.mult) {
      runtime.rareBoost = {
        mult: Math.max(mult, runtime.rareBoost && runtime.rareBoost.until > now ? runtime.rareBoost.mult : 1),
        until: Math.max(until, runtime.rareBoost ? runtime.rareBoost.until : 0)
      }
    }
  }

  function isSleepingRoute(route) {
    if (!route || (route.rest && route.rest.waking)) return false
    if (route.behavior && SLEEP_BEHAVIORS.has(route.behavior)) return true
    if (route.rest && route.behavior !== 'high_perch') return true
    return false
  }

  function isWaking(pet, time) {
    const runtime = runtimeStore.get(pet)
    return Boolean(runtime && time < runtime.wakeUntil)
  }

  function wakeElapsed(pet, time) {
    return isWaking(pet, time) ? time + wakeMs - runtimeStore.get(pet).wakeUntil : null
  }

  function isSleeping(state, index, time) {
    const pet = state.rats[index]
    if (!pet) return false
    const route = helpers.journeys.get(pet)
    if (route) return isSleepingRoute(route)
    const motion = helpers.ratMotion(state, index, time)
    return Boolean(motion && motion.idle === 'nap')
  }

  function petRoom(state, pet) {
    if (pet && Number.isInteger(pet.room) && pet.room >= 0 && pet.room < state.floors.length) {
      return pet.room
    }
    return 0
  }

  function getModifiers(pet) {
    const primary = data.traits[pet.traits && pet.traits.primary] || data.traits.timid
    const secondary = pet.traits && pet.traits.secondary ? data.traits[pet.traits.secondary] : null
    const base = primary.modifiers
    if (!secondary) return { ...base }
    const sec = secondary.modifiers
    return {
      petCooldownScale: base.petCooldownScale * (1 + (sec.petCooldownScale - 1) * sim.secondaryScale),
      loveGainBonus: Math.round(base.loveGainBonus + sec.loveGainBonus * sim.secondaryScale),
      roamRadiusScale: base.roamRadiusScale * (1 + (sec.roamRadiusScale - 1) * sim.secondaryScale),
      edgeBias: Math.min(sim.edgeCap, base.edgeBias + sec.edgeBias * sim.secondaryScale),
      mealThresholdOffset: Math.round(base.mealThresholdOffset + sec.mealThresholdOffset * sim.secondaryScale),
      chewWeight: (base.chewWeight || 1) * (1 + ((sec.chewWeight || 1) - 1) * sim.secondaryScale),
      energyDrainScale: (base.energyDrainScale || 1) * (1 + ((sec.energyDrainScale || 1) - 1) * sim.secondaryScale),
      daySleepBonus: (base.daySleepBonus || 1) * (1 + ((sec.daySleepBonus || 1) - 1) * sim.secondaryScale),
      nightActiveBonus: (base.nightActiveBonus || 1) * (1 + ((sec.nightActiveBonus || 1) - 1) * sim.secondaryScale),
      twilightActiveBonus: (base.twilightActiveBonus || 1) * (1 + ((sec.twilightActiveBonus || 1) - 1) * sim.secondaryScale),
      cuddleSleepBonus: (base.cuddleSleepBonus || 1) * (1 + ((sec.cuddleSleepBonus || 1) - 1) * sim.secondaryScale)
    }
  }

  function periodBehaviorMultiplier(pet, behaviorId, periodId) {
    if (!periodId || !data.timePeriods || !data.timePeriods[periodId]) return 1
    const period = data.timePeriods[periodId]
    let scale = period.behaviorWeights && period.behaviorWeights[behaviorId] !== undefined
      ? period.behaviorWeights[behaviorId] : 1
    const mod = getModifiers(pet)
    const isSleep = SLEEP_BEHAVIORS.has(behaviorId)
    if (isSleep && (periodId === 'day' || periodId === 'lateNight') && mod.daySleepBonus) {
      scale *= mod.daySleepBonus
    }
    if (behaviorId === 'cuddle_pile' && (periodId === 'day' || periodId === 'lateNight') && mod.cuddleSleepBonus) {
      scale *= mod.cuddleSleepBonus
    }
    if (!isSleep && (periodId === 'dusk' || periodId === 'night') && mod.nightActiveBonus) {
      scale *= mod.nightActiveBonus
    }
    if (!isSleep && (periodId === 'dawn' || periodId === 'dusk') && mod.twilightActiveBonus) {
      scale *= mod.twilightActiveBonus
    }
    return scale
  }

  function traitMultiplier(pet, behaviorId) {
    const primary = data.traits[pet.traits && pet.traits.primary]
    const secondary = pet.traits && pet.traits.secondary ? data.traits[pet.traits.secondary] : null
    let multiplier = primary && primary.behaviorWeights[behaviorId] !== undefined
      ? primary.behaviorWeights[behaviorId] : 1
    if (secondary && secondary.behaviorWeights[behaviorId] !== undefined) {
      multiplier *= 1 + (secondary.behaviorWeights[behaviorId] - 1) * sim.secondaryScale
    }
    return multiplier
  }

  function behaviorWeight(pet, behaviorId, contextBonus = 1, periodId = null) {
    const def = data.behaviors[behaviorId]
    if (!def || def.baseWeight <= 0) return 0
    let weight = def.baseWeight * traitMultiplier(pet, behaviorId) * contextBonus *
      periodBehaviorMultiplier(pet, behaviorId, periodId)
    const genes = pet.behaviorGenes || { habits: [], rareAptitudes: [] }
    if (def.layer === 'trait' && genes.habits && genes.habits.includes(behaviorId)) {
      weight *= sim.habitScale
    }
    if (def.layer === 'rare' && genes.rareAptitudes && genes.rareAptitudes.includes(behaviorId)) {
      weight *= sim.rareScale
    }
    if (def.layer === 'rare') {
      const runtime = runtimeStore.get(pet)
      if (runtime && runtime.rareBoost && runtime.rareBoost.until > (helpers.now ? helpers.now() : Date.now())) {
        weight *= runtime.rareBoost.mult
      }
    }
    return weight
  }

  function pickDuration(behaviorId, pet, periodId, random) {
    const def = data.behaviors[behaviorId]
    if (!def) throw new Error('行为库缺少动作 ' + behaviorId)
    if (Array.isArray(def.durationRange) && def.durationRange.length === 2) {
      let [minMs, maxMs] = def.durationRange
      if (SLEEP_BEHAVIORS.has(behaviorId)) {
        if (periodId === 'dawn') {
          minMs = Math.min(minMs, sim.lightNapMin)
          maxMs = Math.min(maxMs, sim.dawnNapMax)
        } else if (periodId === 'night') {
          minMs = Math.min(minMs, sim.lightNapMin)
          maxMs = Math.min(maxMs, sim.nightNapMax)
        } else if (periodId === 'lateNight' && behaviorId !== 'belly_sleep') {
          minMs = Math.max(minMs, sim.lateNapMin)
          maxMs = Math.max(maxMs, sim.lateNapMax)
        }
        const energy = Number.isFinite(pet && pet.energy) ? pet.energy : sim.defaultEnergy
        const fatigue = Math.max(0, Math.min(1, (sim.fatigueStart - energy) / sim.fatigueSpan))
        const span = Math.max(0, maxMs - minMs)
        const roll = Math.min(1, Math.max(0, fatigue * sim.fatigueScale + random() * sim.napJitter))
        return Math.round(minMs + span * roll)
      }
      return Math.round(minMs + (maxMs - minMs) * random())
    }
    return def.duration
  }

  function isReady(pet, behaviorId, now) {
    const runtime = getRuntime(pet)
    return !runtime.cooldowns[behaviorId] || now >= runtime.cooldowns[behaviorId]
  }

  function markCooldown(pet, behaviorId, now) {
    const def = data.behaviors[behaviorId]
    if (!def || !def.cooldown) return
    getRuntime(pet).cooldowns[behaviorId] = now + def.cooldown * 1000
  }

  function recordDiscovery(state, pet, behaviorId) {
    const def = data.behaviors[behaviorId]
    if (!def || def.layer === 'common') return null
    if (!Array.isArray(pet.discovered)) pet.discovered = []
    if (pet.discovered.includes(behaviorId)) return null
    pet.discovered.push(behaviorId)
    if (def.layer === 'rare') {
      helpers.remember(state, 'rare', [pet], { detail: def.name, poses: [behaviorId] })
      state.coins += sim.rareDiscoveryCoins
      state.happyPoop += sim.rarePoop
      helpers.gainBond(pet, 'life', sim.rareBond)
      return {
        kind: 'rare',
        petId: pet.id,
        petName: pet.name,
        behaviorId,
        behaviorName: def.name,
        coins: sim.rareDiscoveryCoins, happyPoop: sim.rarePoop
      }
    }
    helpers.gainBond(pet, 'life', sim.discoverBond)
    return null
  }

  function isVeryHappy(state, pet) {
    const roomIndex = petRoom(state, pet)
    return helpers.happy(state, pet) &&
      pet.food >= sim.happyFood && pet.water >= sim.happyWater && pet.love >= sim.happyLove && pet.health >= sim.happyHealth &&
      state.floors[roomIndex].dirt === 0
  }

  function taggedPieces(layout, tag) {
    return Object.keys(layout).filter(id => {
      const item = data.furniture[helpers.baseType(id)]
      return item && Array.isArray(item.tags) && item.tags.includes(tag)
    })
  }

  function pickWeighted(candidates, random) {
    const total = candidates.reduce((sum, entry) => sum + entry.weight, 0)
    if (total <= 0) return null
    let roll = random() * total
    for (const entry of candidates) {
      roll -= entry.weight
      if (roll <= 0) return entry
    }
    return candidates[candidates.length - 1]
  }

  function clampSpot(x, depth) {
    return {
      x: Math.max(26, Math.min(364, x)),
      depth: Math.max(0.06, Math.min(0.95, depth))
    }
  }

  function furnitureSideSpot(id, pos, side, depthOffset) {
    const view = helpers.pieceView(id, pos.turn)
    const half = view.width / 2
    const dir = side || (pos.x > 195 ? -1 : 1)
    const spot = clampSpot(pos.x + dir * (half * 0.72 + 12), pos.depth + depthOffset)
    return { x: spot.x, depth: spot.depth, right: dir < 0 }
  }

  function hidingSpot(id, pos, behavior) {
    const faceOut = behavior !== 'peekaboo'
    const side = pos.x > 195 ? -1 : 1
    const gap = helpers.clearance(id, pos)
    if (gap && behavior === 'flee_hide') {
      // 趴在前腿之间，留一点爪子露在坐垫下方。
      return { x: pos.x + side * gap.half * 0.35, depth: gap.entrance, right: side > 0 }
    }
    const edge = gap ? gap.half : helpers.pieceView(id, pos.turn).width / 2
    const x = pos.x + side * (edge - 6)
    const depth = gap ? gap.middle : Math.max(0, pos.depth - 0.035)
    return { x, depth, right: faceOut ? side > 0 : side < 0 }
  }

  function startBehaviorRoute(state, index, time, behaviorId, target, options = {}) {
    const pet = state.rats[index]
    const def = data.behaviors[behaviorId]
    const roomIndex = petRoom(state, pet)
    const from = options.from || helpers.ratMotion(state, index, time)
    const speed = options.speed || sim.routeSpeed
    const enterId = behaviorId === 'use_litter' || (options.extra && options.extra.squatting) ? options.targetId : null
    const path = helpers.planPath(state, roomIndex, from, target, enterId)
    const travelMs = path.distance < 1 ? 0 : Math.max(sim.routeMinMs, Math.round((path.distance / speed) * 1000))
    const arrival = time + travelMs
    const periodId = helpers.timeInfo ? helpers.timeInfo(state).period : null
    const duration = options.duration !== undefined
      ? options.duration
      : pickDuration(behaviorId, pet, periodId, options.random || Math.random)
    const route = {
      room: roomIndex,
      ...path,
      enterId,
      start: time,
      arrival,
      end: arrival + duration,
      behavior: behaviorId,
      layer: def ? def.layer : 'common',
      targetId: options.targetId || null,
      targetPos: options.targetPos ? { ...options.targetPos } : null,
      partner: options.partner || null,
      partnerRole: options.partnerRole || null,
      bubbleText: options.bubbleText || null,
      chainTo: options.chainTo || null,
      extra: options.extra || null
    }
    helpers.journeys.set(pet, route)
    markCooldown(pet, behaviorId, time)
    const discovery = recordDiscovery(state, pet, behaviorId)
    return { route, discovery }
  }

  function pickChewCandidates(state, layout, roomIndex = state.room) {
    const weighted = []
    for (const id of Object.keys(layout)) {
      const def = data.furniture[helpers.baseType(id)]
      if (!def || !def.attraction || def.chewRole !== 'decoy') continue
      if (state.floors[roomIndex].secrets.nests[id]) continue
      if (helpers.getDurability(state, id, roomIndex) <= 0) continue
      weighted.push({ id, def, weight: def.attraction })
    }
    return weighted
  }

  function triggerChew(state, time, layout, random, roomIndex = state.room) {
    const candidates = pickChewCandidates(state, layout, roomIndex)
    if (!candidates.length) return null
    const free = []
    state.rats.forEach((pet, index) => {
      if (petRoom(state, pet) !== roomIndex) return
      if (helpers.journeys.has(pet) || isWaking(pet, time)) return
      if (!isReady(pet, 'chew_decoy', time)) return
      const mod = getModifiers(pet)
      free.push({ index, weight: Math.max(sim.chewFloor, mod.chewWeight || 1), pool: candidates })
    })
    if (!free.length) return null
    const chosen = pickWeighted(free, random)
    const picked = pickWeighted(chosen.pool, random)
    if (!picked) return null
    const pos = layout[picked.id]
    const spot = furnitureSideSpot(picked.id, pos, null, 0.012)
    startBehaviorRoute(state, chosen.index, time, 'chew_decoy', spot, {
      targetId: picked.id,
      targetPos: pos,
      bubbleText: '咔嚓咔嚓，好解压～'
    })
    return { kind: 'chew_start', id: picked.id, petIndex: chosen.index }
  }

  function triggerRare(state, index, time, behaviorId, options = {}) {
    const pet = state.rats[index]
    if (!isReady(pet, behaviorId, time)) return null
    const current = helpers.ratMotion(state, index, time)
    const spot = { x: current.x, depth: current.depth, right: current.right }
    const bubbles = {
      boggle: '咔哒咔哒♡',
      tail_wag: '开心摇尾巴♪',
      popcorn: '蹦蹦哒哒！',
      belly_sleep: '呼呼…好安心♡'
    }
    return startBehaviorRoute(state, index, time, behaviorId, spot, {
      bubbleText: bubbles[behaviorId] || '开心～',
      duration: options.duration
    })
  }

  function triggerFlee(state, index, time, layout, random) {
    const covers = taggedPieces(layout, 'cover')
    if (!covers.length) return null
    const current = helpers.ratMotion(state, index, time)
    covers.sort((firstId, secondId) => {
      const firstPos = layout[firstId]
      const secondPos = layout[secondId]
      const firstDist = Math.hypot(firstPos.x - current.x, (firstPos.depth - current.depth) * 390)
      const secondDist = Math.hypot(secondPos.x - current.x, (secondPos.depth - current.depth) * 390)
      return firstDist - secondDist
    })
    const targetId = covers[0]
    const pos = layout[targetId]
    const spot = hidingSpot(targetId, pos, 'flee_hide')
    return startBehaviorRoute(state, index, time, 'flee_hide', spot, {
      targetId,
      targetPos: pos,
      speed: sim.fleeSpeed,
      bubbleText: '呜哇！先躲一下…',
      chainTo: random() < sim.peekChance ? 'peek_out' : null
    })
  }

  // 路上就预留睡位，离开时随行程释放，避免同一秒出发的鼠鼠挤到一起。
  function restSlots(state, roomIndex, id) {
    const beds = data.furniture[helpers.baseType(id)].beds || 1
    const occupied = new Set()
    for (const pet of state.rats) {
      const route = helpers.journeys.get(pet)
      if (!route || route.room !== roomIndex) continue
      if (route.rest && route.rest.id === id) occupied.add(route.rest.slot)
      if (route.targetId === id && route.extra && (route.extra.squatting ||
          (route.extra.incident && route.extra.incident.kind === 'squat'))) occupied.add(0)
    }
    let next = 0
    while (occupied.has(next)) next++
    return { beds, next, used: occupied.size }
  }

  function availableRestFurniture(state, layout, roomIndex) {
    return Object.keys(layout).filter(id => {
      const pos = layout[id]
      if (!pos || !secrets.restSpot(state.floors[roomIndex].secrets, id, pos)) return false
      const { beds, next } = restSlots(state, roomIndex, id)
      return next < beds
    })
  }

  function canPerch(id) {
    const type = helpers.baseType(id)
    return type !== 'cardboardBox' && !data.furniture[type].beds
  }

  function startFurnitureRest(state, index, time, layout, behaviorId, random = Math.random, preferredId = null) {
    const pet = state.rats[index]
    const roomIndex = petRoom(state, pet)
    const freeIds = availableRestFurniture(state, layout, roomIndex)
      .filter(id => behaviorId !== 'high_perch' || canPerch(id))
    if (!freeIds.length) return null
    const restId = preferredId && freeIds.includes(preferredId)
      ? preferredId
      : freeIds[Math.floor(random() * freeIds.length)]
    const pos = layout[restId]
    const spot = secrets.restSpot(state.floors[roomIndex].secrets, restId, pos)
    const sideOffset = restId === 'sofa' && pos.turn === 0 ? (secrets.leftSide(pet) ? -24 : 24) : 0
    const { next: slot, beds } = restSlots(state, roomIndex, restId)
    const columns = beds > 4 ? 3 : Math.min(2, beds)
    const spacing = Math.min(54, helpers.pieceView(restId, pos.turn).width / columns)
    const targetX = pos.x + spot[0] + sideOffset + (slot % columns - (columns - 1) / 2) * spacing
    const height = spot[1] + Math.floor(slot / columns) * 24
    let side = targetX > 195 ? -1 : 1
    if (pos.turn === 1 && targetX >= 84) side = -1
    if (pos.turn === 3 && targetX <= 306) side = 1
    const base = { x: Math.max(26, Math.min(364, targetX + side * 48)), depth: Math.min(1, pos.depth + 0.09) }
    const route = helpers.walkTo(state, index, time, base)
    const periodId = helpers.timeInfo ? helpers.timeInfo(state).period : null
    const duration = pickDuration(behaviorId, pet, periodId, random)
    route.rest = { id: restId, slot, pos: { ...pos }, x: targetX, height, end: route.arrival + duration }
    route.behavior = behaviorId
    route.layer = data.behaviors[behaviorId].layer
    route.bubbleText = behaviorId === 'high_perch' ? '高处风景最好啦！' : null
    markCooldown(pet, behaviorId, time)
    const discovery = recordDiscovery(state, pet, behaviorId)
    return { route, discovery }
  }

  function startFloorSleep(state, index, time, random = Math.random) {
    const pet = state.rats[index]
    const current = helpers.ratMotion(state, index, time)
    const spot = clampSpot(current.x, Math.max(0.18, Math.min(0.86, current.depth)))
    const periodId = helpers.timeInfo ? helpers.timeInfo(state).period : null
    const duration = pickDuration('nap_floor', pet, periodId, random)
    return startBehaviorRoute(state, index, time, 'nap_floor', { ...spot, right: current.right }, {
      duration,
      random,
      bubbleText: null
    })
  }

  function startLitterUse(state, index, time, layout, dropKind) {
    const pos = layout && layout.litterBox
    if (!pos) return null
    const current = helpers.ratMotion(state, index, time)
    const spot = clampSpot(pos.x, Math.min(0.95, pos.depth + 0.008))
    const result = startBehaviorRoute(state, index, time, 'use_litter', { ...spot, right: pos.x >= current.x }, {
      targetId: 'litterBox',
      targetPos: pos,
      bubbleText: '上厕所中…',
      extra: { dropKind }
    })
    result.route.dropKind = dropKind
    result.route.deposited = false
    return result
  }

  function startFeedBehavior(state, index, time, behaviorId, options = {}) {
    const pet = state.rats[index]
    if (!pet) return null
    const current = helpers.ratMotion(state, index, time)
    const target = options.target
      ? clampSpot(options.target.x, options.target.depth)
      : { x: current.x, depth: current.depth }
    const right = options.right !== undefined ? options.right : (target.x !== current.x ? target.x >= current.x : current.right)
    return startBehaviorRoute(state, index, time, behaviorId, { ...target, right }, {
      duration: options.duration,
      speed: options.speed || sim.feedSpeed,
      bubbleText: options.bubbleText || null,
      extra: options.extra || null
    })
  }

  function triggerFoodLure(state, category, itemId, x, depth, time, random = Math.random) {
    const spot = clampSpot(x, depth)
    const attracted = []
    state.rats.forEach((pet, index) => {
      if (petRoom(state, pet) !== state.room) return
      if (isSleeping(state, index, time)) return
      const route = helpers.journeys.get(pet)
      if (route && (route.kind || route.rest || route.partner || route.layer === 'rare' ||
          route.behavior === 'use_litter' || route.behavior === 'hand_feed_snack' ||
          route.behavior === 'hand_feed_dish' || route.behavior === 'party_feast')) return
      const taste = category === 'snack'
        ? (pet.snackTastes && pet.snackTastes[itemId]) || 'neutral'
        : (pet.dishTastes && pet.dishTastes[itemId]) || 'neutral'
      const hungry = category === 'dish' && pet.food < sim.lureFood
      if (taste === 'favorite' || taste === 'like' || hungry) {
        const angle = (index * 1.9 + random() * 0.6)
        const radius = 26 + (index % 3) * 14
        const dest = clampSpot(spot.x + Math.cos(angle) * radius, spot.depth + Math.sin(angle) * 0.06)
        const bubbleText = taste === 'favorite'
          ? '好香好香！给我吃～'
          : (taste === 'like' || hungry ? '闻起来好馋呀…' : '凑近看看～')
        startFeedBehavior(state, index, time, 'snack_beg', {
          target: dest,
          right: spot.x >= dest.x,
          speed: taste === 'favorite' ? sim.favoriteSpeed : sim.feedSpeed,
          bubbleText,
          extra: { category, itemId, taste }
        })
        attracted.push({ index, taste })
      } else if (taste === 'neutral') {
        const current = helpers.ratMotion(state, index, time)
        const towardsX = current.x + (spot.x - current.x) * 0.35
        const towardsD = current.depth + (spot.depth - current.depth) * 0.35
        const dest = clampSpot(towardsX, towardsD)
        startFeedBehavior(state, index, time, 'snack_beg', {
          target: dest,
          right: spot.x >= dest.x,
          speed: sim.sniffSpeed,
          duration: sim.sniffMs,
          bubbleText: '嗯？什么味道呀',
          extra: { category, itemId, taste }
        })
        attracted.push({ index, taste })
      } else {
        const current = helpers.ratMotion(state, index, time)
        startFeedBehavior(state, index, time, 'snack_beg', {
          target: current,
          right: spot.x >= current.x,
          duration: sim.dislikeMs,
          bubbleText: '歪头嗅嗅…不太感兴趣',
          extra: { category, itemId, taste }
        })
      }
    })
    return attracted
  }

  function startPartyFeast(state, x, depth, time, participants) {
    const spot = clampSpot(x, depth)
    const count = participants.length
    const duration = sim.partyFeastDurationMs
    participants.forEach((entry, slot) => {
      const angle = (slot / Math.max(1, count)) * Math.PI * 2 + 0.3
      const rx = count === 1 ? 34 : 40
      const rd = count === 1 ? 0.04 : 0.075
      const dest = clampSpot(spot.x + Math.cos(angle) * rx, spot.depth + Math.sin(angle) * rd)
      startFeedBehavior(state, entry.index, time, 'party_feast', {
        target: dest,
        right: spot.x >= dest.x,
        speed: sim.partySpeed,
        duration,
        bubbleText: entry.bubbleText,
        extra: { itemId: 'cheesePlatter', taste: entry.taste }
      })
    })
  }

  function startRoomChange(state, index, targetRoom, time, options = {}) {
    const pet = state.rats[index]
    if (!pet) return null
    const fromRoom = petRoom(state, pet)
    if (!Number.isInteger(targetRoom) || targetRoom < 0 || targetRoom >= state.unlocked || targetRoom === fromRoom) {
      return null
    }
    const goingRight = targetRoom > fromRoom
    const exitX = goingRight ? 378 : 12
    const exitDepth = 0.54
    const targetName = data.rooms[targetRoom] ? data.rooms[targetRoom].name : '隔壁'
    return startBehaviorRoute(state, index, time, 'change_room', { x: exitX, depth: exitDepth, right: goingRight }, {
      speed: options.speed || sim.visitSpeed,
      bubbleText: options.bubbleText || ('去' + targetName + '逛逛～'),
      extra: {
        fromRoom,
        targetRoom,
        arrivalBubble: options.arrivalBubble || ('来到' + targetName + '啦～')
      }
    })
  }

  function notifyKitchenCook(state, time, random = Math.random) {
    if (state.unlocked < 2) return
    state.rats.forEach((pet, index) => {
      if (isSleeping(state, index, time)) return
      const route = helpers.journeys.get(pet)
      if (route && (route.kind || route.rest || route.partner || route.layer === 'rare' || route.behavior === 'use_litter' || route.behavior === 'change_room')) return
      if (petRoom(state, pet) === 1) {
        const current = helpers.ratMotion(state, index, time)
        startFeedBehavior(state, index, time, 'snack_beg', {
          target: current,
          right: 78 >= current.x,
          duration: sim.sniffMs,
          extra: { cookWatch: true },
          bubbleText: '灶台好香呀～'
        })
      } else if (!route && random() < (pet.appetite === 'foodie' ? sim.foodieVisitChance : sim.visitChance)) {
        startRoomChange(state, index, 1, time, {
          bubbleText: '闻到厨房好香，去看看！',
          arrivalBubble: '厨房好香呀～'
        })
      }
    })
  }

  function startSocialPair(state, index, partnerIndex, time, behaviorId, random = Math.random) {
    const petA = state.rats[index]
    const petB = state.rats[partnerIndex]
    const roomIndex = petRoom(state, petA)
    const posB = helpers.ratMotion(state, partnerIndex, time)
    const dir = posB.x > 195 ? -1 : 1
    const cuddling = behaviorId === 'cuddle_pile'
    const gap = cuddling ? 28 : 42
    const targetA = clampSpot(posB.x + dir * gap, posB.depth)
    const targetB = clampSpot(posB.x, posB.depth)
    const faceA = dir < 0
    const faceB = cuddling ? faceA : !faceA
    const close = helpers.friendship(state, petA, petB).stage.close
    const greeting = close ? petB.name + '，帮你理理毛～' : '帮你理理毛～'
    const periodId = helpers.timeInfo ? helpers.timeInfo(state).period : null
    const duration = pickDuration(behaviorId, petA, periodId, random)
    const lead = startBehaviorRoute(state, index, time, behaviorId, { ...targetA, right: faceA }, {
      partner: petB,
      partnerRole: 'initiator',
      duration,
      random,
      bubbleText: cuddling ? (close ? '靠着你睡最安心了♡' : '贴在一起好暖和♡') : greeting
    })
    const arrival = lead.route.arrival
    const waitPath = helpers.planPath(state, roomIndex, posB, { ...targetB, right: faceB })
    const waitRoute = {
      room: roomIndex,
      ...waitPath,
      start: time,
      arrival: waitPath.distance < 1 ? time : arrival,
      pairStart: arrival,
      end: arrival + duration,
      behavior: behaviorId,
      layer: 'trait',
      partner: petA,
      partnerRole: 'receiver',
      bubbleText: cuddling ? '呼呼♡' : '好舒服呀～'
    }
    helpers.journeys.set(petB, waitRoute)
    markCooldown(petB, behaviorId, time)
    recordDiscovery(state, petB, behaviorId)
    return lead
  }

  function socialStatus(state, index, partnerIndex, activity, time = state.time) {
    const pet = state.rats[index]
    const partner = state.rats[partnerIndex]
    if (!pet || !partner || pet === partner) return '请先选两只鼠鼠'
    const apart = petRoom(state, pet) !== petRoom(state, partner)
    if (activity === 'visit') {
      if (!apart) return '已经在同一个房间啦'
    } else if (activity !== 'social_groom' && activity !== 'cuddle_pile') {
      return '请选择互动方式'
    } else if (apart) return '先让它们到同一个房间吧'
    let readyAt = 0
    for (const i of activity === 'visit' ? [index] : [index, partnerIndex]) {
      const rat = state.rats[i]
      const route = helpers.journeys.get(rat)
      if (route && route.partner) {
        const action = route.behavior === 'social_groom' ? '理毛' : '贴贴睡'
        return rat.name + '正在和' + route.partner.name + action
      }
      if (isSleeping(state, i, time)) return rat.name + '还在睡觉'
      if (isWaking(rat, time)) return rat.name + '刚醒，伸个懒腰先'
      if (route && route.behavior !== 'patrol') {
        const action = data.behaviors[route.behavior]
        return rat.name + '正在' + (action ? action.name : '忙')
      }
      if (activity === 'visit') continue
      const runtime = getRuntime(rat)
      readyAt = Math.max(readyAt, runtime.cooldowns[activity] || 0)
      if (activity === 'cuddle_pile') {
        if (rat.food <= sim.sleepNeed || rat.water <= sim.sleepNeed) return '先给' + rat.name + '补充食物和水吧'
        readyAt = Math.max(readyAt, runtime.awakeGuardUntil)
      }
    }
    if (readyAt > time) return Math.ceil((readyAt - time) / 1000) + ' 秒后再邀请'
    return ''
  }

  function inviteFriend(state, index, partnerIndex, activity, time = state.time, random = Math.random) {
    const reason = socialStatus(state, index, partnerIndex, activity, time)
    if (reason) return { ok: false, text: reason }
    const partner = state.rats[partnerIndex]
    const room = petRoom(state, partner)
    if (activity === 'visit') {
      startRoomChange(state, index, room, time, { bubbleText: '去找' + partner.name + '玩！' })
    } else {
      startSocialPair(state, index, partnerIndex, time, activity, random)
    }
    return { ok: true, room }
  }

  function choosePartner(state, pet, pool, random) {
    const choices = pool.map(index => ({
      index,
      weight: helpers.friendship(state, pet, state.rats[index]).stage.weight
    }))
    return pickWeighted(choices, random).index
  }

  function findFreePartner(state, selfIndex, time, forSleep = false) {
    const indices = []
    const selfPet = state.rats[selfIndex]
    const selfRoom = petRoom(state, selfPet)
    state.rats.forEach((other, idx) => {
      if (idx === selfIndex || helpers.journeys.has(other) || isWaking(other, time)) return
      if (petRoom(state, other) !== selfRoom) return
      if (!isReady(other, forSleep ? 'cuddle_pile' : 'social_groom', time)) return
      if (isSleeping(state, idx, time)) return
      if (forSleep) {
        const otherRuntime = getRuntime(other)
        if (otherRuntime.awakeGuardUntil > time) return
        if (other.food <= sim.sleepNeed || other.water <= sim.sleepNeed) return
      }
      indices.push(idx)
    })
    return indices
  }

  function playBall(state, index, time, layout, toys, random) {
    const targetId = toys[Math.floor(random() * toys.length)]
    const pos = layout[targetId]
    const spot = furnitureSideSpot(targetId, pos, null, 0.012)
    spot.x += spot.right ? -9 : 9
    return startBehaviorRoute(state, index, time, 'play_ball', spot, {
      targetId, targetPos: pos, random, bubbleText: data.furniture[targetId].name + '好好玩！'
    }).route
  }

  function preferZone(ids, zone) {
    if (!zone) return ids
    const nearby = ids.filter(id => zone.members.has(id))
    return nearby.length ? nearby : ids
  }

  function chooseAndStartBehavior(state, index, time, layout, random) {
    const pet = state.rats[index]
    const roomIndex = petRoom(state, pet)
    const runtime = getRuntime(pet)
    const info = helpers.timeInfo ? helpers.timeInfo(state) : { period: 'day' }
    const periodId = info.period
    const periodCfg = data.timePeriods[periodId]
    const energy = Number.isFinite(pet.energy) ? pet.energy : sim.defaultEnergy
    const awakeGuarded = runtime.awakeGuardUntil > time || (state.guide && pet.simSeconds < sim.guideAwakeSeconds)
    const canSleep = !awakeGuarded && pet.food > sim.sleepNeed && pet.water > sim.sleepNeed
    const candidates = []
    const veryHappy = isVeryHappy(state, pet)
    const covers = taggedPieces(layout, 'cover')
    const explores = taggedPieces(layout, 'explore')
    const incident = state.floors[roomIndex].secrets.incident
    const toys = taggedPieces(layout, 'toy').filter(id => !incident || incident.toy !== id)
    const partners = findFreePartner(state, index, time, false)
    const sleepPartners = findFreePartner(state, index, time, true)
    const freeRestIds = availableRestFurniture(state, layout, roomIndex)
    const canRest = freeRestIds.length > 0
    const favoriteBed = secrets.preferredBed(pet, freeRestIds)
    const zones = helpers.activityZones(layout)
    const litBeds = zones.sleep ? freeRestIds.filter(id => zones.sleep.members.has(id)) : []
    const sleepBoost = litBeds.length ? sim.zoneSleep : 1
    const cuddleBoost = zones.sleep ? sim.zoneCuddle : 1
    const lampBed = () => litBeds.length ? litBeds[Math.floor(random() * litBeds.length)] : null

    if (canSleep && energy <= periodCfg.sleepThreshold) {
      if (favoriteBed && random() < sim.sleepBedChance) {
        startFurnitureRest(state, index, time, layout, 'nap_furniture', random, favoriteBed)
        return null
      }
      const sleepOptions = []
      if (veryHappy && helpers.bondBonus(pet).unlocked && isReady(pet, 'belly_sleep', time)) {
        sleepOptions.push({ id: 'belly_sleep', weight: behaviorWeight(pet, 'belly_sleep', sim.sleepBelly, periodId) })
      }
      if (sleepPartners.length && helpers.happy(state, pet) && isReady(pet, 'cuddle_pile', time)) {
        sleepOptions.push({ id: 'cuddle_pile', weight: behaviorWeight(pet, 'cuddle_pile', sim.sleepCuddle * cuddleBoost, periodId) })
      }
      if (canRest) {
        sleepOptions.push({ id: 'nap_furniture', weight: behaviorWeight(pet, 'nap_furniture', sim.sleepBed * sleepBoost, periodId) })
      }
      sleepOptions.push({ id: 'nap_floor', weight: behaviorWeight(pet, 'nap_floor', sim.sleepFloor, periodId) })
      const chosenSleep = pickWeighted(sleepOptions, random)
      if (chosenSleep) {
        if (chosenSleep.id === 'belly_sleep') {
          const result = triggerRare(state, index, time, 'belly_sleep', {
            duration: pickDuration('belly_sleep', pet, periodId, random)
          })
          return result ? result.discovery : null
        }
        if (chosenSleep.id === 'cuddle_pile') {
          const partnerIndex = choosePartner(state, pet, sleepPartners, random)
          const result = startSocialPair(state, index, partnerIndex, time, 'cuddle_pile', random)
          return result ? result.discovery : null
        }
        if (chosenSleep.id === 'nap_furniture') {
          const result = startFurnitureRest(state, index, time, layout, 'nap_furniture', random, lampBed())
          return result ? result.discovery : null
        }
        const result = startFloorSleep(state, index, time, random)
        return result ? result.discovery : null
      }
    }

    if (secrets.decide(state, index, time, layout, random, periodId, toys)) return null
    if (veryHappy) {
      if (pet.love >= sim.boggleLove && isReady(pet, 'boggle', time)) {
        candidates.push({ id: 'boggle', weight: behaviorWeight(pet, 'boggle', sim.joyAction, periodId) })
      }
      if (pet.love >= sim.wagLove && isReady(pet, 'tail_wag', time)) {
        candidates.push({ id: 'tail_wag', weight: behaviorWeight(pet, 'tail_wag', sim.joyAction, periodId) })
      }
      if (isReady(pet, 'popcorn', time)) {
        const youngBonus = helpers.isJuvenile(pet) ? sim.youngJump : 1
        candidates.push({ id: 'popcorn', weight: behaviorWeight(pet, 'popcorn', youngBonus, periodId) })
      }
      if (canSleep && helpers.bondBonus(pet).unlocked && isReady(pet, 'belly_sleep', time)) {
        candidates.push({ id: 'belly_sleep', weight: behaviorWeight(pet, 'belly_sleep', sim.restBelly, periodId) })
      }
    }

    const emptyBowlKind = ['food', 'water'].find(kind => {
      const bowlId = kind + 'Bowl'
      return layout[bowlId] && state.bowls[kind].amount === 0 && pet[kind] <= sim.knockNeed
    })
    if (emptyBowlKind && isReady(pet, 'bowl_knock', time)) {
      candidates.push({ id: 'bowl_knock', weight: behaviorWeight(pet, 'bowl_knock', sim.knockWeight, periodId), meta: emptyBowlKind })
    }

    if (covers.length && isReady(pet, 'peek_out', time)) {
      candidates.push({ id: 'peek_out', weight: behaviorWeight(pet, 'peek_out', 1, periodId) })
    }
    if (covers.length && isReady(pet, 'peekaboo', time)) {
      candidates.push({ id: 'peekaboo', weight: behaviorWeight(pet, 'peekaboo', zones.play ? sim.zonePlay : 1, periodId) })
    }
    if (explores.length && isReady(pet, 'bold_explore', time)) {
      candidates.push({ id: 'bold_explore', weight: behaviorWeight(pet, 'bold_explore', secrets.learned(pet, 'explore') ? sim.exploreHabit : 1, periodId) })
    }
    if (toys.length && isReady(pet, 'play_ball', time)) {
      const youngBonus = helpers.isJuvenile(pet) ? sim.youngBall : 1
      candidates.push({ id: 'play_ball', weight: behaviorWeight(pet, 'play_ball', youngBonus * (zones.play ? sim.zonePlay : 1), periodId) })
    }
    if (partners.length && isReady(pet, 'social_groom', time)) {
      candidates.push({ id: 'social_groom', weight: behaviorWeight(pet, 'social_groom', zones.meal ? sim.zoneGroom : 1, periodId) })
    }
    if (canSleep && sleepPartners.length && helpers.happy(state, pet) && isReady(pet, 'cuddle_pile', time)) {
      candidates.push({ id: 'cuddle_pile', weight: behaviorWeight(pet, 'cuddle_pile', cuddleBoost, periodId) })
    }
    if (canRest) {
      if (freeRestIds.some(canPerch) && traitMultiplier(pet, 'high_perch') >= sim.perchMin && isReady(pet, 'high_perch', time)) {
        candidates.push({ id: 'high_perch', weight: behaviorWeight(pet, 'high_perch', 1, periodId) })
      }
      if (canSleep && isReady(pet, 'nap_furniture', time)) {
        candidates.push({ id: 'nap_furniture', weight: behaviorWeight(pet, 'nap_furniture', (favoriteBed ? sim.favoriteBedWeight : 1) * sleepBoost, periodId) })
      }
    }
    if (canSleep && isReady(pet, 'nap_floor', time) && (periodId === 'day' || periodId === 'lateNight' || energy <= sim.napEnergy)) {
      candidates.push({ id: 'nap_floor', weight: behaviorWeight(pet, 'nap_floor', sim.restFloor, periodId) })
    }
    if (state.unlocked > 1 && energy > periodCfg.sleepThreshold + sim.roamEnergy && isReady(pet, 'change_room', time)) {
      const trait = pet.traits && pet.traits.primary
      const roamBonus = trait === 'brave' ? sim.braveRoam : trait === 'timid' ? sim.timidRoam : 1.0
      candidates.push({ id: 'change_room', weight: behaviorWeight(pet, 'change_room', roamBonus, periodId) })
    }

    if (!candidates.length) return null
    candidates.push({ id: '_idle', weight: sim.idleWeight })
    const picked = pickWeighted(candidates, random)
    if (!picked || picked.id === '_idle') return null

    if (picked.id === 'change_room') {
      const others = []
      for (let r = 0; r < state.unlocked; r++) {
        if (r !== roomIndex) others.push(r)
      }
      if (others.length) {
        const destRoom = others[Math.floor(random() * others.length)]
        startRoomChange(state, index, destRoom, time)
      }
      return null
    }
    if (picked.id === 'boggle' || picked.id === 'tail_wag' || picked.id === 'popcorn' || picked.id === 'belly_sleep') {
      const result = triggerRare(state, index, time, picked.id, {
        duration: pickDuration(picked.id, pet, periodId, random)
      })
      return result ? result.discovery : null
    }
    if (picked.id === 'nap_furniture' || picked.id === 'high_perch') {
      let preferred = null
      if (picked.id === 'nap_furniture') preferred = favoriteBed && random() < sim.restBedChance ? favoriteBed : lampBed()
      const result = startFurnitureRest(state, index, time, layout, picked.id, random, preferred)
      return result ? result.discovery : null
    }
    if (picked.id === 'nap_floor') {
      const result = startFloorSleep(state, index, time, random)
      return result ? result.discovery : null
    }
    if (picked.id === 'social_groom' || picked.id === 'cuddle_pile') {
      const pool = picked.id === 'cuddle_pile' ? sleepPartners : partners
      const partnerIndex = choosePartner(state, pet, pool, random)
      const result = startSocialPair(state, index, partnerIndex, time, picked.id, random)
      return result ? result.discovery : null
    }
    if (picked.id === 'bowl_knock') {
      const bowlId = picked.meta + 'Bowl'
      const pos = layout[bowlId]
      const spot = furnitureSideSpot(bowlId, pos, null, 0.03)
      const result = startBehaviorRoute(state, index, time, 'bowl_knock', spot, {
        targetId: bowlId,
        targetPos: pos,
        random,
        bubbleText: picked.meta === 'food' ? '主人，没粮啦！' : '水盆空啦！'
      })
      return result.discovery
    }
    if (picked.id === 'peek_out' || picked.id === 'peekaboo') {
      const hidingPlaces = preferZone(covers, zones.play)
      const targetId = hidingPlaces[Math.floor(random() * hidingPlaces.length)]
      const pos = layout[targetId]
      const spot = hidingSpot(targetId, pos, picked.id)
      const result = startBehaviorRoute(state, index, time, picked.id, spot, {
        targetId,
        targetPos: pos,
        random,
        bubbleText: picked.id === 'peekaboo' ? '来找我呀？' : '悄悄看看…'
      })
      return result.discovery
    }
    if (picked.id === 'bold_explore') {
      const targetId = explores[Math.floor(random() * explores.length)]
      const pos = layout[targetId]
      const spot = furnitureSideSpot(targetId, pos, null, 0.06)
      const result = startBehaviorRoute(state, index, time, picked.id, spot, {
        targetId,
        targetPos: pos,
        random,
        bubbleText: '闻闻看有什么！'
      })
      return result.discovery
    }
    if (picked.id === 'play_ball') {
      playBall(state, index, time, layout, preferZone(toys, zones.play), random)
    }
    return null
  }

  function finishBehavior(state, index, route, time, layout, random) {
    const pet = state.rats[index]
    let event = null
    if (route.extra && (route.extra.pickup || route.extra.carrying || route.extra.incident || route.extra.supper)) {
      event = secrets.finish(state, index, route, time, layout)
      if (helpers.journeys.get(pet) !== route) return event
    }
    if (route.behavior === 'follow_tap') secrets.observe(state, pet, 'follow')
    if (route.afterWake) secrets.observe(state, pet, 'ball')
    if (route.behavior === 'change_room' && route.extra && Number.isInteger(route.extra.targetRoom)) {
      const fromRoom = route.extra.fromRoom
      const targetRoom = route.extra.targetRoom
      if (targetRoom >= 0 && targetRoom < state.unlocked) {
        pet.room = targetRoom
        const fromLeft = targetRoom > fromRoom
        const enterX = fromLeft ? 14 : 376
        const insideX = fromLeft ? 82 + Math.floor(random() * 44) : 308 - Math.floor(random() * 44)
        const depth = Math.max(0.24, Math.min(0.82, 0.54 + (random() - 0.5) * 0.16))
        if (helpers.anchorRoam) {
          helpers.anchorRoam(state, index, time, { x: enterX, depth, right: fromLeft }, 400)
        }
        startBehaviorRoute(state, index, time, 'patrol', { x: insideX, depth, right: fromLeft }, {
          from: { x: enterX, depth, right: fromLeft },
          speed: sim.routeSpeed,
          duration: sim.enterMs,
          bubbleText: route.extra.arrivalBubble || null
        })
        return targetRoom === state.room
          ? { kind: 'rat_entered_room', petIndex: index, petName: pet.name, room: targetRoom }
          : null
      }
    }
    if (route.behavior === 'use_litter') {
      route.deposited = true
      if (helpers.depositLitter) {
        event = helpers.depositLitter(state, index, route.dropKind || 'dirt', time, random)
      }
    } else if (route.behavior === 'chew_decoy' && route.targetId && !state.floors[route.room].secrets.nests[route.targetId] && helpers.getDurability(state, route.targetId, route.room) > 0) {
      const typeId = helpers.baseType(route.targetId)
      const def = data.furniture[typeId]
      const bonus = def && def.chewBonus
      if (bonus) {
        pet.health = helpers.clamp(pet.health + (bonus.health || 0))
        pet.love = helpers.clamp(pet.love + (bonus.love || 0))
        helpers.gainBond(pet, 'life', (bonus.bond || 0))
        pet.giftTimer = Math.max(0, pet.giftTimer - (bonus.giftReduce || 0))
      }
      const remaining = helpers.consumeDurability(state, route.targetId, route.room, time)
      if (remaining === 0) event = { kind: 'prop_used', id: route.targetId, typeId }
    } else if (route.behavior === 'play_ball' && route.targetId) {
      const def = data.furniture[helpers.baseType(route.targetId)]
      helpers.remember(state, 'play_ball', [pet], { detail: def.name })
      const bonus = def && def.playBonus
      if (bonus) {
        pet.love = helpers.clamp(pet.love + (bonus.love || 0))
        pet.health = helpers.clamp(pet.health + (bonus.health || 0))
        helpers.gainBond(pet, 'life', (bonus.bond || 0))
      }
    } else if (route.behavior === 'bold_explore') {
      secrets.observe(state, pet, 'explore')
      if (random() < sim.exploreChance) {
        if (helpers.addDrop(state, 'reward', index, time, random)) {
          event = { kind: 'explore_find', petName: pet.name, reward: 'gift' }
        } else {
          state.foodStock += sim.exploreFood
          event = { kind: 'explore_find', petName: pet.name, reward: 'food', amount: sim.exploreFood }
        }
      }
    } else if (route.partner && route.partnerRole === 'initiator') {
      const grooming = route.behavior === 'social_groom'
      const { bonusBond, giftBoost } = helpers.friendship(state, pet, route.partner).stage
      for (const rat of [pet, route.partner]) {
        rat.love = helpers.clamp(rat.love + (grooming ? sim.groomLove : sim.cuddleLove))
        if (grooming) rat.health = helpers.clamp(rat.health + sim.groomHealth)
        helpers.gainBond(rat, 'life', sim.socialBond + bonusBond)
        if (giftBoost && rat.giftTimer) rat.giftTimer = Math.max(0, rat.giftTimer - giftBoost)
      }
      event = helpers.recordFriendship(state, pet, route.partner, route.behavior)
      helpers.clearJourney(state, state.rats.indexOf(route.partner), time, 800)
    } else if (route.behavior === 'boggle' || route.behavior === 'tail_wag' || route.behavior === 'popcorn') {
      pet.love = helpers.clamp(pet.love + sim.rareLove)
      pet.giftTimer = Math.max(0, pet.giftTimer - sim.rareGiftReduce)
    }

    if (route.chainTo === 'peek_out' && route.targetId && layout[route.targetId]) {
      const pos = layout[route.targetId]
      const spot = hidingSpot(route.targetId, pos, 'peek_out')
      startBehaviorRoute(state, index, time, 'peek_out', spot, {
        targetId: route.targetId,
        targetPos: pos,
        bubbleText: '安全了吗…'
      })
      return event
    }

    helpers.clearJourney(state, index, time, 800)
    return event
  }

  function advanceBehaviors(state, time, layouts, random, allowDecisions) {
    let event = null
    state.rats.forEach((pet, index) => {
      const roomIndex = petRoom(state, pet)
      const layout = Array.isArray(layouts) ? layouts[roomIndex] : layouts
      if (!layout) return
      const route = helpers.journeys.get(pet)
      if (route) {
        if (route.kind || route.rest) return
        if (route.room !== roomIndex) {
          helpers.clearJourney(state, index, time, 600)
          return
        }
        if (route.targetId) {
          const currentPos = layout[route.targetId]
          if (!currentPos ||
              (route.targetPos && (currentPos.x !== route.targetPos.x || currentPos.depth !== route.targetPos.depth || currentPos.turn !== route.targetPos.turn))) {
            helpers.clearJourney(state, index, time, 600)
            return
          }
        }
        if (route.partner) {
          const partnerRoute = helpers.journeys.get(route.partner)
          if (!partnerRoute || partnerRoute.behavior !== route.behavior || partnerRoute.partner !== pet ||
              petRoom(state, route.partner) !== roomIndex) {
            helpers.clearJourney(state, index, time, 600)
            return
          }
          // 发起方统一结束两条行程，避免先遍历接收方时提前清掉配对。
          if (route.partnerRole === 'receiver') return
        }
        if (time >= route.end) {
          const doneEvent = finishBehavior(state, index, route, time, layout, random)
          if (doneEvent) event = doneEvent
        }
        return
      }

      if (!allowDecisions || isWaking(pet, time)) return
      const runtime = getRuntime(pet)
      if (!runtime.nextDecision) {
        runtime.nextDecision = time + sim.firstDecision + index * sim.decisionStagger
        return
      }
      if (time < runtime.nextDecision) return
      runtime.nextDecision = time + sim.decisionInterval + Math.floor(random() * sim.decisionJitter)
      const discovery = chooseAndStartBehavior(state, index, time, layout, random)
      if (discovery) event = discovery
    })
    return event
  }

  function followTap(state, index, x, depth, time, bubbleText) {
    const spot = clampSpot(x, depth)
    const current = helpers.ratMotion(state, index, time)
    startBehaviorRoute(state, index, time, 'follow_tap', { ...spot, right: spot.x >= current.x }, { bubbleText })
    return { kind: 'follow', petIndex: index }
  }

  function onFloorTap(state, x, depth, time, layout, random) {
    // 邀请带路的鼠鼠优先响应。吃喝、睡觉和双鼠互动结束后再出发。
    const pet = state.rats[state.active]
    if (pet && pet.wish && !pet.wish.remaining && pet.wish.kind === 'follow' && petRoom(state, pet) === state.room) {
      const route = helpers.journeys.get(pet)
      if (isSleeping(state, state.active, time)) return { text: pet.name + '还在睡觉，醒了再一起玩吧' }
      if (isWaking(pet, time) || (route && (route.kind || route.rest || route.partner || route.layer === 'rare' ||
          ['use_litter', 'change_room', 'hand_feed_snack', 'hand_feed_dish', 'party_feast'].includes(route.behavior)))) {
        return { text: pet.name + '正忙，等一会儿再叫它吧' }
      }
      return followTap(state, state.active, x, depth, time, '我跟上啦！')
    }
    let memory = roomTapMemory.get(state)
    if (!memory) {
      memory = []
      roomTapMemory.set(state, memory)
    }
    memory.push(time)
    while (memory.length && time - memory[0] > sim.tapWindow) memory.shift()
    const startled = memory.length >= 2

    if (startled) {
      let scaredAny = false
      state.rats.forEach((pet, index) => {
        if (petRoom(state, pet) !== state.room) return
        if (helpers.journeys.has(pet)) return
        if (traitMultiplier(pet, 'flee_hide') >= sim.startleMin && isReady(pet, 'flee_hide', time)) {
          if (triggerFlee(state, index, time, layout, random)) scaredAny = true
        }
      })
      if (scaredAny) return { kind: 'flee', text: '动作太急，吓到胆小的鼠鼠啦' }
    }

    const eager = []
    state.rats.forEach((pet, index) => {
      if (petRoom(state, pet) !== state.room) return
      const route = helpers.journeys.get(pet)
      if (route && (route.kind || route.rest || route.partner || route.layer === 'rare' || isSleepingRoute(route) || route.behavior === 'use_litter')) return
      const weight = behaviorWeight(pet, 'follow_tap', secrets.learned(pet, 'follow') ? sim.followHabit : 1)
      if (weight >= sim.followMin && isReady(pet, 'follow_tap', time)) {
        eager.push({ index, weight })
      }
    })
    if (!eager.length) return null
    const picked = pickWeighted(eager, random)
    return followTap(state, picked.index, x, depth, time, '主人叫我吗～')
  }

  function onRoomSwitch(state, time, layout, random) {
    state.rats.forEach((pet, index) => {
      if (petRoom(state, pet) !== state.room) return
      if (helpers.journeys.has(pet)) return
      if (traitMultiplier(pet, 'flee_hide') >= sim.fleeMin && isReady(pet, 'flee_hide', time) && random() < sim.fleeChance) {
        triggerFlee(state, index, time, layout, random)
      } else if (isVeryHappy(state, pet) && isReady(pet, 'popcorn', time) && random() < sim.popcornChance) {
        triggerRare(state, index, time, 'popcorn')
      }
    })
  }

  function pickPetLine(pet, random) {
    const trait = data.traits[pet.traits && pet.traits.primary] || data.traits.timid
    const pool = pet.love < sim.lowLove ? trait.petLines.low : pet.love >= sim.highLove ? trait.petLines.high : trait.petLines.normal
    return pool[Math.floor(random() * pool.length)]
  }

  function pickSleepPetLine(pet, random) {
    const trait = data.traits[pet.traits && pet.traits.primary] || data.traits.timid
    const pool = trait.sleepPetLines || ['呼呼…好暖♡', '唔…再睡会儿～', '（蹭了蹭继续睡）']
    return pool[Math.floor(random() * pool.length)]
  }

  function pickWakeLine(pet, random) {
    const trait = data.traits[pet.traits && pet.traits.primary] || data.traits.timid
    const pool = trait.wakeLines || ['唔…睡醒啦～']
    return pool[Math.floor(random() * pool.length)]
  }

  function beginWake(pet, time) {
    const runtime = getRuntime(pet)
    runtime.justWoke = true
    runtime.sleepTap = null
    runtime.wakeUntil = time + wakeMs
    runtime.awakeGuardUntil = time + sim.awakeGuardMs
    pet.energy = Math.max(Number.isFinite(pet.energy) ? pet.energy : sim.defaultEnergy, sim.wakeEnergyFloor)
  }

  function wakeSleepingRat(state, index, route, time, random) {
    const pet = state.rats[index]
    beginWake(pet, time)
    pet.love = helpers.clamp(pet.love + touch.wake.love)
    helpers.gainBond(pet, 'pet', touch.wake.bond)

    if (route && route.rest) {
      if (time < route.arrival) {
        helpers.clearJourney(state, index, time, wakeMs)
      } else {
        // 还在坐垫上时，先伸懒腰，再用最后一秒跳下。已起跳时继续原轨迹。
        route.rest.waking = true
        if (route.rest.end - time > 1000) {
          route.rest.end = Math.max(time + wakeMs, route.arrival + 1000) + 1000
        }
      }
    } else if (route && route.behavior === 'cuddle_pile' && route.partner) {
      const partner = route.partner
      const partnerIndex = state.rats.indexOf(partner)
      helpers.clearJourney(state, index, time, wakeMs)
      if (partnerIndex >= 0) {
        beginWake(partner, time)
        helpers.clearJourney(state, partnerIndex, time, wakeMs)
      }
      return {
        text: pickWakeLine(pet, random),
        partnerWake: partnerIndex >= 0 ? { index: partnerIndex, text: '呀，睡醒啦～' } : null,
        pose: 1,
        icon: 7,
        wokeUp: true
      }
    } else if (route) {
      helpers.clearJourney(state, index, time, wakeMs)
    } else {
      const pos = helpers.ratMotion(state, index, time)
      if (helpers.anchorRoam) helpers.anchorRoam(state, index, time, pos, wakeMs)
    }
    return {
      text: pickWakeLine(pet, random),
      pose: 1,
      icon: 7,
      wokeUp: true
    }
  }

  function handleSleepInteract(state, index, route, time, random) {
    const pet = state.rats[index]
    const runtime = getRuntime(pet)
    const windowMs = sim.sleepWakeTapWindowMs
    if (runtime.sleepTap && time - runtime.sleepTap.at <= windowMs) {
      return wakeSleepingRat(state, index, route, time, random)
    }
    runtime.sleepTap = { at: time, count: 1 }
    let tip = null
    if (!sleepTipShown.has(state)) {
      sleepTipShown.add(state)
      tip = '轻摸不会吵醒它，连点 2 下可以轻轻叫醒哦'
    }
    if (route && route.behavior === 'cuddle_pile' && route.partner) {
      const partnerIndex = state.rats.indexOf(route.partner)
      if (!route.praised) {
        route.praised = true
        const partnerRoute = helpers.journeys.get(route.partner)
        if (partnerRoute && partnerRoute.behavior === 'cuddle_pile') partnerRoute.praised = true
        pet.love = helpers.clamp(pet.love + touch.pair.love)
        helpers.gainBond(pet, 'pet', touch.pair.bond)
        route.partner.love = helpers.clamp(route.partner.love + touch.pair.love)
        helpers.gainBond(route.partner, 'pet', touch.pair.bond)
      } else if (!pet.petTimer) {
        const mod = getModifiers(pet)
        pet.petTimer = Math.max(sim.minPetCooldown, Math.round(sim.petCooldown * mod.petCooldownScale))
        pet.love = helpers.clamp(pet.love + touch.sleep.love)
        helpers.gainBond(pet, 'pet', touch.sleep.bond)
      }
      return {
        text: '两只一起呼呼好暖♡',
        pose: 'sleep',
        icon: 7,
        sleepPet: true,
        pairIndexes: partnerIndex >= 0 ? [index, partnerIndex] : [index],
        tip
      }
    }
    const mod = getModifiers(pet)
    if (!pet.petTimer) {
      pet.petTimer = Math.max(sim.minPetCooldown, Math.round(sim.petCooldown * mod.petCooldownScale))
      pet.love = helpers.clamp(pet.love + touch.sleep.love)
      helpers.gainBond(pet, 'pet', touch.sleep.bond)
    } else {
      helpers.gainBond(pet, 'pet', sim.sleepRepeatBond)
    }
    return {
      text: pickSleepPetLine(pet, random),
      pose: 'sleep',
      icon: 7,
      sleepPet: true,
      tip
    }
  }

  function onPetInteract(state, index, time, layout, random) {
    const pet = state.rats[index]
    const route = helpers.journeys.get(pet)
    const runtime = getRuntime(pet)
    const sleepingNow = route ? isSleepingRoute(route) : isSleeping(state, index, time)
    if (sleepingNow) {
      return handleSleepInteract(state, index, route, time, random)
    }
    runtime.sleepTap = null
    runtime.recentPets.push(time)
    while (runtime.recentPets.length && time - runtime.recentPets[0] > sim.petWindow) runtime.recentPets.shift()

    if (route && route.behavior === 'chew_decoy') {
      if (!route.praised) {
        route.praised = true
        pet.love = helpers.clamp(pet.love + touch.chew.love)
        helpers.gainBond(pet, 'pet', touch.chew.bond)
      }
      return { text: '真乖，乖乖磨牙！', pose: 1, icon: 7, praised: true }
    }

    if (route && route.behavior === 'peekaboo') {
      helpers.clearJourney(state, index, time, 900)
      state.coins += sim.peekabooCoins
      pet.love = helpers.clamp(pet.love + touch.peek.love)
      helpers.gainBond(pet, 'pet', touch.peek.bond)
      recordDiscovery(state, pet, 'peekaboo')
      return { text: '被你找到啦！硬币 +' + sim.peekabooCoins, pose: 1, icon: 'coins', bonusCoins: sim.peekabooCoins }
    }

    if (route && (route.behavior === 'flee_hide' || route.behavior === 'peek_out')) {
      helpers.clearJourney(state, index, time, 900)
      pet.love = helpers.clamp(pet.love + touch.hide.love)
      helpers.gainBond(pet, 'pet', touch.hide.bond)
      return { text: '原来是主人呀…放心啦', pose: 1, icon: 7 }
    }

    const mod = getModifiers(pet)
    const lowTimid = pet.traits && pet.traits.primary === 'timid' && helpers.needsCare(pet, 'love')
    let text = pickPetLine(pet, random)
    let rareEvent = null
    if (!pet.petTimer) {
      const { petLove, petGiftReduce } = helpers.bondBonus(pet)
      pet.petTimer = Math.max(sim.minPetCooldown, Math.round(sim.petCooldown * mod.petCooldownScale))
      pet.love = helpers.clamp(pet.love + touch.normal.love + mod.loveGainBonus + petLove)
      helpers.gainBond(pet, 'pet', touch.normal.bond)
      if (petGiftReduce && pet.giftTimer) pet.giftTimer = Math.max(0, pet.giftTimer - petGiftReduce)
      if (helpers.wellFed(pet)) pet.health = helpers.clamp(pet.health + sim.careHealth)
      if (helpers.flavorHint && random() < sim.clueChance) {
        const clue = helpers.flavorHint(pet, random)
        if (clue) text = clue
      }
    } else {
      text = '吱吱，再摸一下～'
    }

    if (lowTimid && random() < sim.fleeChance && isReady(pet, 'flee_hide', time)) {
      triggerFlee(state, index, time, layout, random)
    } else if (isVeryHappy(state, pet) && (!route || (!route.kind && !route.rest && !route.partner && route.layer !== 'rare'))) {
      const multiTap = runtime.recentPets.length >= 2
      const rareCandidates = []
      if (isReady(pet, 'boggle', time)) {
        rareCandidates.push({ id: 'boggle', weight: behaviorWeight(pet, 'boggle', multiTap ? sim.multiBoggle : 1) })
      }
      if (isReady(pet, 'tail_wag', time)) {
        rareCandidates.push({ id: 'tail_wag', weight: behaviorWeight(pet, 'tail_wag', multiTap ? sim.multiWag : 1) })
      }
      const triggerChance = multiTap ? sim.multiRareChance : sim.petRareChance
      if (rareCandidates.length && random() < triggerChance) {
        const chosen = pickWeighted(rareCandidates, random)
        const started = triggerRare(state, index, time, chosen.id)
        if (started) {
          rareEvent = started.discovery
          text = chosen.id === 'boggle' ? '咔哒咔哒♡ 开心磨牙' : '开心摇尾巴♪'
        }
      }
    }

    return { text, pose: 1, icon: 7, rareEvent }
  }

  function behaviorMotion(route, time) {
    const { from, to, start, arrival, end, behavior, targetId } = route
    if (time < arrival) {
      const progress = Math.max(0, Math.min(1, (time - start) / Math.max(1, arrival - start)))
      return {
        ...helpers.samplePath(route, progress),
        walking: true,
        walkMs: time - route.start,
        behavior,
        behaviorMs: 0,
        behaviorDuration: end - arrival,
        extra: route.extra || null,
        targetId
      }
    }
    const waiting = route.pairStart && time < route.pairStart
    const elapsed = Math.max(0, time - (route.pairStart || arrival))
    return {
      x: to.x,
      depth: to.depth,
      walking: false,
      right: to.right !== undefined ? to.right : from.right,
      behavior: waiting ? null : behavior,
      behaviorMs: elapsed,
      behaviorDuration: Math.max(1, end - arrival),
      targetId,
      bubble: route.bubbleText,
      partnerRole: route.partnerRole,
      extra: route.extra || null,
      elevation: behavior === 'use_litter' ? 15 : (route.extra && route.extra.elevation) || 0,
      onLitter: behavior === 'use_litter'
    }
  }

  function inheritGenes(parentA, parentB, random = Math.random) {
    const cfg = data.genetics
    const coatKeys = data.coats.map((_, idx) => idx)
    const coatRoll = random()
    const coat = coatRoll < cfg.coatParentChance ? parentA.coat
      : coatRoll < cfg.coatParentChance * 2 ? parentB.coat
      : coatKeys[Math.floor(random() * coatKeys.length)]

    const traitPool = []
    for (const parent of [parentA, parentB]) {
      const traits = parent.traits || { primary: 'timid', secondary: null, recessive: 'brave' }
      traitPool.push({ id: traits.primary, weight: sim.primaryWeight })
      if (traits.secondary) traitPool.push({ id: traits.secondary, weight: sim.secondaryWeight })
      if (traits.recessive) traitPool.push({ id: traits.recessive, weight: sim.recessiveWeight })
    }
    const primaryPick = pickWeighted(traitPool, random)
    const primary = primaryPick ? primaryPick.id : parentA.traits.primary
    const remainingPool = traitPool.filter(entry => entry.id !== primary)
    let secondary = null
    if (remainingPool.length && parentA.traits.primary !== parentB.traits.primary && random() < cfg.secondaryTraitChance) {
      secondary = pickWeighted(remainingPool, random).id
    }
    const recessivePool = remainingPool.filter(entry => entry.id !== secondary)
    const allTraitIds = Object.keys(data.traits)
    const recessive = recessivePool.length
      ? pickWeighted(recessivePool, random).id
      : allTraitIds[Math.floor(random() * allTraitIds.length)]

    const habitPool = new Set()
    for (const parent of [parentA, parentB]) {
      const genes = parent.behaviorGenes || {}
      for (const id of (genes.habits || [])) habitPool.add(id)
      for (const id of (parent.discovered || [])) {
        if (data.behaviors[id] && data.behaviors[id].layer === 'trait') habitPool.add(id)
      }
    }
    const habits = []
    for (const id of habitPool) {
      if (habits.length >= cfg.maxHabits) break
      if (random() < cfg.habitInheritChance) habits.push(id)
    }

    const rareIds = Object.keys(data.behaviors).filter(id => data.behaviors[id].layer === 'rare')
    const setA = new Set((parentA.behaviorGenes && parentA.behaviorGenes.rareAptitudes) || [])
    const setB = new Set((parentB.behaviorGenes && parentB.behaviorGenes.rareAptitudes) || [])
    for (const id of (parentA.discovered || [])) if (rareIds.includes(id)) setA.add(id)
    for (const id of (parentB.discovered || [])) if (rareIds.includes(id)) setB.add(id)
    const rareAptitudes = []
    for (const id of rareIds) {
      if (rareAptitudes.length >= cfg.maxRareAptitudes) break
      const inA = setA.has(id)
      const inB = setB.has(id)
      if (inA && inB && random() < cfg.rareBothParentsChance) rareAptitudes.push(id)
      else if ((inA || inB) && random() < cfg.rareSingleParentChance) rareAptitudes.push(id)
    }
    if (rareAptitudes.length < cfg.maxRareAptitudes && random() < cfg.rareMutationChance) {
      const unseen = rareIds.filter(id => !rareAptitudes.includes(id))
      if (unseen.length) rareAptitudes.push(unseen[Math.floor(random() * unseen.length)])
    }

    return {
      coat,
      gender: random() < sim.femaleChance ? 'F' : 'M',
      generation: Math.max(parentA.generation || 0, parentB.generation || 0) + 1,
      parents: [parentA.id, parentB.id],
      traits: { primary, secondary, recessive },
      behaviorGenes: { habits, rareAptitudes }
    }
  }

  function behaviorSummary(pet) {
    const discovered = Array.isArray(pet.discovered) ? pet.discovered : []
    const traitList = Object.values(data.behaviors).filter(def => def.layer === 'trait')
    const rareList = Object.values(data.behaviors).filter(def => def.layer === 'rare')
    return {
      discoveredTraits: traitList.filter(def => discovered.includes(def.id)),
      discoveredRare: rareList.filter(def => discovered.includes(def.id)),
      totalRare: rareList.length,
      rareList
    }
  }

  return {
    startBehaviorRoute, furnitureSideSpot, triggerFlee, playBall, isReady,
    getModifiers,
    socialStatus,
    inviteFriend,
    traitMultiplier,
    behaviorWeight,
    restSlots,
    isSleepingRoute,
    isWaking,
    wakeElapsed,
    isSleeping,
    getRuntime,
    grantRareBoost,
    advanceBehaviors,
    triggerChew,
    startLitterUse,
    startFeedBehavior,
    startRoomChange,
    triggerFoodLure,
    startPartyFeast,
    notifyKitchenCook,
    triggerRare,
    onFloorTap,
    onRoomSwitch,
    onPetInteract,
    behaviorMotion,
    inheritGenes,
    behaviorSummary
  }
}

if (typeof module !== 'undefined') module.exports = createBehaviorEngine

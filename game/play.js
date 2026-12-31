'use strict'

function createGame(ctx, images, model, raw, save, platform = {}) {
  const state = model.restore(raw, Date.now())
  const { items, rooms, stats, profiles, data, secrets } = model
  let secretTab = 'nest'
  let secretSnack = 0
  let habitPage = 0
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
  let wishIndex = 0
  let wishNotice = null
  let returnSummary = null
  let bookTab = 'album'
  let journalReturn = null
  let bookFilter = 0
  let bookPage = 0
  let bookEntry = null
  let bookStars = false
  let bookHighlights = false
  let rosterMark = null
  let rosterTab = null
  let partnerId = null
  const tastePages = { liked: 0, disliked: 0 }
  let shopCategory = 'furniture'
  let furnitureTab = 'regular'
  let shopIndex = 0
  let purchase = null
  const shopDebits = {}
  let shopFoodSub = 'pack'
  let warehouseTab = 'furniture'
  let warehouseSelection = null
  let warehousePage = 0
  let warehouseBadge = false
  let stoveTab = 'free'
  let stoveSlots = []
  let stoveCooking = null
  let batchDishId = null
  let batchQty = 1
  let feedTray = null
  let scentFx = null
  let partyFx = null

  let message = ''
  let messageEnd = 0
  const rewardQueue = []
  let rareBanner = null
  let reaction = null
  let reactionEnd = 0
  let partnerReaction = null
  let partnerReactionEnd = 0
  let floorFeedback = null
  let cleanCheers = null
  let zones = []
  let edit = null
  let drag = null
  let pendingPress = null
  let furnitureFx = null
  let previewTheme = null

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

  function zone(x, y, w, h, fn) {
    zones.push({ x, y, w, h, fn })
  }

  function hit(x, y) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]
      if (x < z.x || y < z.y || x > z.x + z.w || y > z.y + z.h) continue
      return z.fn
    }
  }

  function tap(x, y) {
    const fn = hit(x, y)
    if (!fn) return
    now = Date.now()
    tick()
    if (rewardQueue.length) {
      if (rewardQueue[0].visible) fn(x, y)
      return draw(now)
    }
    const completed = state.rats.map(pet => pet.wish.completed)
    if (modal === 'shop') messageEnd = 0
    if (purchase && (y < purchase.top || y > purchase.top + 86 || x < shelf.left || x > shelf.left + shelf.width)) {
      purchase = null
    }
    fn(x, y)
    const granted = state.rats.filter((pet, i) => pet.wish.completed > completed[i])
    if (granted.length) {
      if (granted.some(pet => pet.wish.kind === 'follow')) messageEnd = 0
      const who = granted.length === 1 ? granted[0].name : granted.length + ' 只鼠鼠'
      const totalCoins = granted.reduce((sum, pet) => sum + pet.wish.lastReward.coins, 0)
      const bondGain = granted.reduce((sum, pet) => sum + pet.wish.lastReward.bond, 0)
      const bondText = granted.length === 1 ? '羁绊 +' : '羁绊共 +'
      wishNotice = {
        text: who + '圆梦啦！硬币 +' + totalCoins + (bondGain ? ' · ' + bondText + bondGain : ''),
        end: now + 3200
      }
    }
    persist()
    draw(now)
  }

  function toast(text, duration = 2300) {
    message = text
    messageEnd = now + duration
  }

  // 奖励已入账，窗口只负责展示。普通硬币仍可连续拾取。
  function collectReward(action, index) {
    const first = state.guide && !state.guide.collect
    const result = model.care(state, action, index, now)
    if (result && result.coins && (first || result.happyPoop || action === 'collectLitter')) {
      showRewards(first ? '首次收集硬币' : '收集奖励', { ...result, snack: first ? 'sunflower' : null })
      return { ...result, popup: true }
    }
    return result
  }

  function showRewards(source, { coins, happyPoop, food, ingredient, snack, dish, count }) {
    const cards = []
    if (coins) cards.push({ name: '硬币', qty: coins, icon: 'coins' })
    if (happyPoop) cards.push({ name: '开心便便', qty: happyPoop, icon: 6 })
    if (food) cards.push({ name: '主粮', qty: food, icon: 0 })
    if (ingredient) cards.push({ name: data.ingredients[ingredient].name, qty: 1, kind: 'ingredient', id: ingredient })
    if (snack) cards.push({ name: data.snacks[snack].name, qty: 1, kind: 'snack', id: snack })
    if (dish) cards.push({ name: dish.name, qty: count || 1, kind: 'dish', id: dish.id })
    if (!cards.length) return
    release(true)
    messageEnd = 0
    rewardQueue.push({ source, cards })
  }

  function rewardPanel(reward) {
    const { cards, source } = reward
    const y = Math.round((height + top - bottom) / 2) - 140
    const close = () => { rewardQueue.shift() }
    reward.visible = true
    zones = []
    zone(0, 0, 390, height, close)
    zone(44, y, 302, 232, () => {})
    zone(110, y - 31, 170, 47, () => {})
    zone(121, y + 247, 148, 50, close)

    ctx.fillStyle = '#2d1d18ad'
    ctx.fillRect(0, 0, 390, height)
    rect(44, y + 5, 302, 232, 29, '#ad7041')
    rect(44, y, 302, 232, 29, '#fff0cf', '#efbc75', 3)
    rect(51, y + 7, 288, 218, 23, null, '#fffcdf', 2)

    // 缎带和两侧的折角。
    for (const dir of [-1, 1]) {
      const side = dx => 195 + dir * dx
      polygon([[side(70), y - 14], [side(117), y - 6], [side(105), y + 8],
        [side(110), y + 25], [side(66), y + 15]], '#d87c42', '#9d4f2a', 1.5)
      polygon([[side(66), y], [side(79), y + 12], [side(66), y + 15]], '#9d4f2a')
    }
    rect(112, y - 31, 166, 47, 15, '#bd5c30', '#954323', 1.5)
    rect(112, y - 31, 166, 42, 15, '#ed9151', '#ffe3a0', 1.5)
    label('恭喜获得', 195, y - 7, 26, '#ab512b')
    label('恭喜获得', 195, y - 10, 26, '#fff5bc')
    label(source, 195, y + 36, 14, '#935421', 'center', true, 232)

    cards.forEach((card, i) => {
      const x = 195 + (i - (cards.length - 1) / 2) * 92
      const rare = card.icon === 6
      const fill = rare ? '#f3dfff' : card.icon === 'coins' ? '#ffe098' : '#fffbeb'
      rect(x - 35, y + 56, 70, 70, 14, fill, rare ? '#c596d1' : '#e5ae59', 1.5)
      if (card.kind) shopArt(card.kind, card.id, x, y + 86, 50)
      else icon(card.icon, x, y + 85, rare ? 58 : 47)
      const qty = '×' + card.qty
      const w = 14 + qty.length * 8
      rect(x + 35 - w, y + 108, w, 19, 9, rare ? '#925c9e' : '#965324')
      label(qty, x + 35 - w / 2, y + 118, 13, '#fffaf2')
      label(card.name, x, y + 141, 13, '#714029', 'center', true, 88)
    })

    const pulse = Math.sin(now / 240)
    for (const dir of [-1, 1]) {
      for (const [dx, dy, size] of [[110, -32, 9], [142, -9, 5], [72, 190, 7], [51, 173, 4]]) {
        const x = 195 + dir * dx
        const cy = y + dy
        const r = size + dir * pulse * 1.5
        oval(x, cy, r, r * 0.23, '#ffbd3d')
        oval(x, cy, r * 0.23, r, '#ffda68')
      }
    }
    oval(195, y + 222, 42, 6, '#e6b97465')
    rat(art.frames.loveCheeks[current().coat], 195, y + 225, 70 + pulse * 1.5, false)
    rect(124, y + 255, 142, 42, 16, '#b45d27')
    rect(124, y + 251, 142, 42, 16, '#ffb94d', '#ffe49c', 2)
    label('确定', 195, y + 273, 18, '#773711')
    label('点击空白处关闭', 195, y + 320, 12, '#fff9ee', 'center', false)
  }

  function showRareReward(event) {
    if (!event) return
    showRewards(event.petName + '「' + event.behaviorName + '」', event)
  }

  function showGoldenBanner(text, duration = 3800) {
    if (!text) return
    rareBanner = { text, end: now + duration }
  }

  function handleTierUnlock(tierUnlock) {
    if (!tierUnlock) return
    showGoldenBanner('商店有新零食啦！', 4200)
  }

  function handleFeedMilestones(milestones) {
    if (!Array.isArray(milestones) || !milestones.length) return
    const first = milestones[0]
    const suffix = first.title ? ' · 称号「' + first.title + '」' : ''
    showGoldenBanner(first.text + suffix, 4000)
  }

  function showFriendship(event) {
    if (event.stage) showGoldenBanner(event.names + '成为「' + event.stage + '」啦！')
    else toast(event.names + '  亲密度 +' + event.gained)
  }

  function growthNotice(grew) {
    if (grew.length > 1) return grew.length + ' 只鼠鼠长大啦，去回忆录看看吧！'
    return grew[0].name + '进入' + grew[0].stage + '期啦！'
  }

  function tick() {
    const event = model.advance(state, now)
    if (!event || edit || modal === 'roster' || modal === 'journal') return
    if (event.grew && event.grew.length && (event.kind !== 'return' || event.seconds < 120)) {
      showGoldenBanner(growthNotice(event.grew))
    }
    if (event.kind === 'rare') showRareReward(event)
    if (event.kind === 'friendship') showFriendship(event)
    if (event.kind === 'secret' && !modal) toast(event.text, 3000)
    if (event.kind === 'snack_tier_unlock') handleTierUnlock(event)
    if (event.kind === 'rat_entered_room') toast(event.petName + '自己走进' + rooms[event.room].name + '啦～', 2200)
    if (event.kind === 'prop_used') toast(model.pieceName(event.typeId) + '啃完啦，去玩具页再放一个吧')
    if (event.kind === 'explore_find') {
      if (event.reward === 'food') showRewards(event.petName + '的探险收获', { food: 2 })
      else toast(event.petName + '探险带回了硬币！')
    }
    if (event.kind === 'litter_full') toast('鼠鼠厕所满啦，快点厕所收集清空吧！', 3000)
    if (event.kind === 'dirt') {
      const dirt = state.floors[state.room].dirt
      if (dirt === 1) toast('点一次棕色便便就能扫净房间')
      if (dirt >= data.sim.maxRoomDirt) toast('地板堆满了，扫一扫恢复硬币掉落速度')
    }
    if (event.kind === 'gift') toast('点硬币，收下礼物吧！')
    if (event.kind === 'return') {
      if (event.seconds >= 120) {
        returnSummary = event
        modal = 'welcomeBack'
      } else {
        const bonus = event.newCoins > 0 ? '，有 ' + event.newCoins + ' 枚硬币待收' : ''
        toast(event.depletedProps
          ? '欢迎回来！已结算 ' + event.seconds + ' 秒' + bonus + '，有磨牙玩具啃完啦'
          : '欢迎回来！已结算 ' + event.seconds + ' 秒' + bonus)
      }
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
    partyFx = null
    scentFx = null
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

  function labelFont(size, bold) {
    return (bold ? '600 ' : '') + size + 'px "Nunito", "Microsoft YaHei", sans-serif'
  }

  function label(text, x, y, size = 15, color = ink, align = 'center', bold = true, maxWidth) {
    ctx.fillStyle = color
    ctx.font = labelFont(size, bold)
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    if (maxWidth) ctx.fillText(String(text), x, y, maxWidth)
    else ctx.fillText(String(text), x, y)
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
    if (index === 'coins') {
      const r = size * 0.4
      oval(x, y + r * 0.09, r, r, '#ab6b2c')
      oval(x, y, r * 0.94, r * 0.94, '#ffdf78')
      oval(x, y, r * 0.73, r * 0.73, '#eba339')
      polygon([[x, y - r * 0.55], [x + r * 0.41, y], [x, y + r * 0.55], [x - r * 0.41, y]], '#fff2ac')
      return
    }
    if (index === -1) {
      rect(x - size * 0.44, y - size * 0.44, size * 0.88, size * 0.88, size / 4, '#a5c8ac', '#72876c', 1.5)
      const d = size / 4
      line([[x - d, y], [x + d, y]], 'white', size / 6)
      line([[x, y - d], [x, y + d]], 'white', size / 6)
      return
    }
    drawRegion(art.icons[index], x - size / 2, y - size / 2, size, size)
  }

  const art = data.art

  function drawRegion(region, x, y, w, h) {
    const sheet = images[region.sheet]
    const scale = sheet.width / art.assets[region.sheet].width
    const [sx, sy, sw, sh] = region.crop
    ctx.drawImage(sheet, sx * scale, sy * scale, sw * scale, sh * scale, x, y, w, h)
  }

  function drawCrateDockIcon(x, y) {
    rect(x - 14, y - 8, 28, 21, 4, '#e4bc90', outline)
    line([[x - 13, y + 6], [x + 13, y + 6]], '#c39168', 1)
    rect(x - 16, y - 13, 32, 8, 3, '#f4d6ad', outline)
    rect(x - 5, y - 3, 10, 6, 2, '#fff5df', outline, 1)
    line([[x - 2, y], [x + 2, y]], outline, 1)
  }

  function drawSnackArt(id, x, y, size) {
    if (art.food[id]) return drawRegion(art.food[id], x - size / 2, y - size / 2, size, size)
    ctx.save()
    ctx.translate(x, y)
    const s = size / 44
    ctx.scale(s, s)
    oval(0, 14, 15, 4.5, '#8a654f22')
    if (id === 'sunflower') {
      for (const [dx, dy, rot, col] of [[-7, 3, -0.5, '#4b4442'], [5, 4, 0.4, '#564d4a'], [-1, -4, 0.1, '#4b4442']]) {
        ctx.save()
        ctx.translate(dx, dy)
        ctx.rotate(rot)
        oval(0, 0, 5, 9, col)
        line([[0, -7], [0, 7]], '#e9e2d6', 1.5)
        ctx.restore()
      }
      oval(9, -3, 4.2, 6.2, '#f5deb1')
    } else if (id === 'oats') {
      rect(-12, -2, 24, 14, 6, '#e7c9a1', outline, 1.3)
      for (const [dx, dy] of [[-6, -3], [0, -5], [6, -2], [-3, 1], [4, 1]]) {
        oval(dx, dy, 4.8, 3.2, '#f3d492')
      }
    } else if (id === 'appleCrisp') {
      for (const [dx, dy, rot] of [[-5, 2, -0.25], [6, -1, 0.25]]) {
        ctx.save()
        ctx.translate(dx, dy)
        ctx.rotate(rot)
        oval(0, 0, 10, 9, '#d9695b')
        oval(0, 0, 8.2, 7.2, '#f9e6b4')
        oval(0, 0, 2.2, 2.2, '#c89b62')
        ctx.restore()
      }
    } else if (id === 'yogurtDrop') {
      for (const [dx, dy, col] of [[-7, 5, '#fff8eb'], [7, 5, '#f9d5dc'], [0, -4, '#fff8eb']]) {
        oval(dx, dy + 2, 6.5, 5.5, col)
        polygon([[dx - 5, dy + 1], [dx, dy - 8], [dx + 5, dy + 1]], col, outline, 1.1)
      }
    } else if (id === 'eggYolk') {
      oval(-2, 2, 12, 10, '#f4b941')
      oval(-4, -1, 9, 7, '#fdd974')
      oval(9, 7, 3, 2.4, '#f4b941')
      oval(12, 3, 2.2, 1.8, '#fdd974')
    } else if (id === 'cheeseCube') {
      for (const [dx, dy] of [[-7, 3], [5, 4], [-1, -6]]) {
        rect(dx - 7, dy - 6, 14, 12, 3, '#f7c954', outline, 1.2)
        oval(dx - 2, dy, 2, 2, '#d89b2d')
        oval(dx + 3, dy - 2, 1.4, 1.4, '#d89b2d')
      }
    } else if (id === 'chickenFreeze') {
      for (const [dx, dy] of [[-7, 3], [6, 3], [0, -6]]) {
        rect(dx - 7, dy - 6, 14, 12, 4, '#f5e4cd', outline, 1.2)
        line([[dx - 3, dy - 1], [dx + 3, dy + 1]], '#d6ba99', 1.2)
      }
    } else if (id === 'strawberryFreeze') {
      oval(0, 1, 11, 12, '#e25c5c')
      oval(0, 2, 6, 7, '#fde5e1')
      for (const [dx, dy] of [[-6, -3], [6, -3], [-5, 5], [5, 5]]) oval(dx, dy, 1.2, 1.4, '#f6d574')
      polygon([[-7, -10], [0, -6], [7, -10], [0, -13]], '#7ba86e')
    } else if (id === 'trufflePuff') {
      oval(0, 4, 13, 9, '#e7b97c')
      oval(0, -2, 11, 7, '#f8d89b')
      oval(0, -5, 9, 4.5, '#f6c558')
      oval(-3, -7, 1.6, 1.6, '#fff8d6')
      oval(4, -6, 1.4, 1.4, '#fff8d6')
    } else {
      oval(0, 5, 17, 10, '#c89b6e')
      oval(0, 4, 14.5, 8, '#e3be92')
      rect(-9, -3, 8, 7, 2, '#f7c954', outline, 1)
      oval(6, -2, 4.5, 4.5, '#e25c5c')
      oval(-1, 4, 4, 3.2, '#fff5e1')
      oval(7, 5, 3.5, 2.5, '#8c694c')
    }
    ctx.restore()
  }

  function drawIngredientArt(id, x, y, size) {
    if (art.food[id]) return drawRegion(art.food[id], x - size / 2, y - size / 2, size, size)
    ctx.save()
    ctx.translate(x, y)
    const s = size / 44
    ctx.scale(s, s)
    oval(0, 14, 14, 4, '#8a654f20')
    if (id === 'egg') {
      oval(-5, 3, 7, 9, '#f8ebd2')
      oval(6, 1, 7.5, 9.5, '#f2dcb4')
      oval(4, -3, 2, 3, '#fff9ec')
    } else if (id === 'lettuce') {
      oval(-5, 2, 9, 8, '#7eb86d')
      oval(5, 1, 9, 8, '#95cc7f')
      oval(0, -3, 8, 7, '#b5df9c')
    } else if (id === 'sweetPotato') {
      oval(-2, 2, 13, 8.5, '#a84d69')
      oval(6, 2, 6.5, 7, '#f5a94c')
      oval(6, 2, 4.5, 5, '#ffd06b')
    } else if (id === 'broccoli') {
      rect(-3, 2, 6, 11, 3, '#97bd7d', outline, 1.1)
      for (const [dx, dy, r] of [[-7, -2, 6], [7, -2, 6], [0, -7, 7]]) {
        oval(dx, dy, r, r * 0.9, '#5d9852')
      }
      oval(-2, -8, 3, 2.5, '#81bc6f')
    } else if (id === 'corn') {
      rect(-9, -9, 18, 20, 8, '#f6cb4d', outline, 1.2)
      for (const [dx, dy] of [[-4, -4], [3, -4], [-4, 2], [3, 2], [0, 7]]) oval(dx, dy, 2.2, 2, '#ffe78a')
      polygon([[-10, 4], [-13, 12], [-4, 11]], '#7db06a')
      polygon([[10, 4], [13, 12], [4, 11]], '#7db06a')
    } else if (id === 'chicken') {
      rect(-14, -6, 28, 18, 5, '#fff6e8', '#d5c1a9', 1)
      oval(0, 2, 11, 7, '#f3b7ae')
      oval(-3, 0, 6, 3.5, '#fad3cd')
    } else if (id === 'cheese') {
      polygon([[-12, 9], [12, 9], [10, -7], [-8, -2]], '#f8ca55', outline, 1.3)
      oval(-2, 3, 2.5, 2.2, '#d89a2c')
      oval(5, 1, 1.8, 1.8, '#d89a2c')
    } else {
      rect(-11, -7, 22, 20, 6, '#e8d4b7', outline, 1.3)
      polygon([[-9, -7], [-12, -13], [12, -13], [9, -7]], '#dfc49f', outline, 1.2)
      line([[-10, -7], [10, -7]], '#b97e56', 2.2)
      oval(0, 3, 6, 4.5, '#fff7e8')
    }
    ctx.restore()
  }

  function drawDishArt(id, x, y, size) {
    if (art.food[id]) return drawRegion(art.food[id], x - size / 2, y - size / 2, size, size)
    ctx.save()
    ctx.translate(x, y)
    const s = size / 44
    ctx.scale(s, s)
    oval(0, 14, 16, 4.5, '#8a654f22')
    if (id === 'proteinBento') {
      rect(-15, -9, 30, 22, 5, '#cfa071', outline, 1.4)
      rect(-12, -6, 11, 16, 3, '#fff4df')
      rect(1, -6, 11, 16, 3, '#fff4df')
      oval(-6, 1, 4.5, 5, '#f2b7a5')
      oval(6, -1, 4, 4, '#6aa35b')
      oval(6, 6, 4, 3.5, '#f6c954')
    } else if (id === 'sweetPotatoCake') {
      for (const [dx, dy] of [[-5, 5], [6, 4], [0, -3]]) {
        oval(dx, dy, 9, 6.5, '#e89b44')
        oval(dx, dy - 1, 7, 4.5, '#f8be68')
      }
    } else if (id === 'goldenCheeseBake') {
      oval(0, 4, 16, 9, '#a84d69')
      oval(0, 2, 13, 6.5, '#f7c954')
      oval(-4, 1, 2.5, 2, '#ffe88e')
      oval(4, 2, 2.5, 2, '#ffe88e')
    } else {
      const bowlCol = id === 'chickenCustard' ? '#fff4e3' : id === 'cornCheese' ? '#d98c65' : '#d7ae82'
      rect(-14, -1, 28, 13, 7, bowlCol, outline, 1.3)
      oval(0, -1, 15, 6.5, '#fff8ec')
      if (id === 'eggSalad') {
        oval(-4, -3, 7, 4.5, '#86be71')
        oval(4, -3, 6.5, 4.5, '#9ed088')
        oval(0, -5, 5.5, 4, '#fffaf0')
        oval(0, -5, 2.8, 2.2, '#f6b93d')
      } else if (id === 'cornCheese') {
        oval(0, -2, 11, 5, '#f7c851')
        for (const [dx, dy] of [[-5, -3], [1, -4], [6, -2], [-2, 0]]) oval(dx, dy, 2.2, 1.8, '#ffe98c')
      } else if (id === 'broccoliChicken') {
        oval(-5, -4, 6, 5, '#619d55')
        oval(5, -3, 6.5, 4.5, '#eac18d')
      } else if (id === 'chickenCustard') {
        oval(0, -2, 11.5, 5, '#f9d678')
        oval(-3, -3, 3, 1.6, '#f4baa8')
        oval(4, -2, 2.5, 1.5, '#7cb36a')
      } else if (id === 'superVeggieSalad') {
        oval(-6, -4, 6, 5, '#5d9852')
        oval(5, -4, 6, 5, '#f5a94c')
        oval(0, -6, 5, 4, '#f8d25c')
      } else if (id === 'deluxeRatFeast') {
        oval(-6, -3, 6, 4.5, '#8cc475')
        oval(5, -3, 6, 4.5, '#e8b985')
        oval(0, -6, 4.5, 3.5, '#fffaf0')
        oval(0, -6, 2.3, 1.8, '#f6b93d')
      } else {
        oval(-5, -3, 5.5, 4, '#88be72')
        oval(4, -3, 5.5, 4, '#f3b768')
        oval(0, -5, 4.5, 3.5, '#e88b76')
      }
    }
    ctx.restore()
  }

  const current = () => state.rats[state.active]

  const { sample, animationFrame, jumpHeight, popcornPeak } = createRatAnimator(art)

  function drawAccessory(id, w, h) {
    if (!id || id === 'none') return
    const low = w > h * 1.35
    const size = Math.max(w, h)
    ctx.save()
    ctx.translate(low ? -w * 0.26 : -w * 0.104, -h * (low ? 0.84 : 0.91))
    ctx.scale(size / 50, size / 50)
    if (id === 'crown') {
      polygon([[-8, -8], [-3, -4], [0, -11], [4, -4], [8, -8], [6, 0], [-6, 0]], '#ffd15d', '#965936', 1)
      oval(0, -3, 1.8, 1.8, '#db6961')
    } else if (id === 'bow') {
      for (const side of [-1, 1]) {
        oval(side * 5, -1, 5, 5.4, '#a45157')
        oval(side * 5, -1, 4, 4.4, '#f98d9b')
        oval(side * 6, -3, 1.5, 0.9, '#ffe4cf')
      }
      oval(0, -1, 3.4, 3.4, '#b45453')
      oval(0, -1, 2.4, 2.4, '#ffdc95')
    } else if (id === 'scarf') {
      ctx.translate(low ? 4 : 0, low ? 7 : 15)
      if (low) ctx.rotate(-1)
      polygon([[3, 0], [9, -1], [13, 9], [8, 11]], '#51a59c', '#416f68', 1)
      rect(-9, -2, 19, 5, 2.5, '#75caba', '#39665f', 1)
      line([[8, 8], [11, 7]], '#fff0c1', 1.6)
    }
    ctx.restore()
  }

  function rat(region, x, y, h, flip, bounce = 1, tilt = 0, accessory) {
    const w = region.crop[2] * h / region.crop[3]
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(flip ? -1 : 1, bounce)
    if (tilt) ctx.rotate(tilt)
    drawRegion(region, -w / 2, -h, w, h)
    drawAccessory(accessory, w, h)
    ctx.restore()
  }

  function portrait(coat, x, y, r) {
    const coatInfo = data.coats[coat] || data.coats[0]
    oval(x, y, r, r, coatInfo.tint)
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.clip()
    rat(animationFrame(art.clips.stand, coat, 0), x + r * 0.32, y + r * 1.66, r * 2.48, false)
    ctx.restore()
  }


  function meter(x, y, width, ratio, color) {
    rect(x, y, width, 9, 5, '#eee7da', '#b09a8a', 1.2)
    if (ratio > 0) rect(x + 1, y + 1, (width - 2) * ratio, 7, 4, color)
  }

  function previewRat(pet) {
    selectedRatId = pet.id
    tastePages.liked = 0
    tastePages.disliked = 0
    partnerId = null
    habitPage = 0
    rosterMark = null
    messageEnd = 0
  }

  function openRoster() {
    previewRat(current())
    rosterTab = null
    modal = 'roster'
  }

  function badge(x, y, count) {
    const r = count ? 10 : 5
    oval(x, y, r + 1.5, r + 1.5, paper)
    oval(x, y, r, r, '#ca6152')
    if (count) label(count, x, y + 0.5, count > 9 ? 10 : 12, 'white')
  }

  function timeIcon(x, y, period) {
    if (period === 'night' || period === 'lateNight') {
      oval(x, y, 9, 9, '#897f98')
      oval(x, y, 8, 8, '#ffe199')
      oval(x + 4, y - 3, 7, 7, paper)
      oval(x + 6, y - 4, 1.8, 1.8, '#e3ac53')
      return
    }
    for (let i = 0; i < 8; i++) {
      const dx = Math.cos(i * Math.PI / 4)
      const dy = Math.sin(i * Math.PI / 4)
      line([[x + 8 * dx, y + 8 * dy], [x + 10 * dx, y + 10 * dy]], '#d6954d', 1.6)
    }
    oval(x, y, 6, 6, '#d6954d')
    oval(x, y, 5, 5, period === 'dusk' ? '#ffb087' : '#ffdc82')
  }

  const headerHeight = 44
  function header(timeInfo) {
    const mid = top + headerHeight / 2
    raised(10, top + 3, 370, 38, 19)
    for (const dir of [-1, 1]) {
      const x = 73 + dir * 46
      line([[x - dir * 2, mid - 5], [x + dir * 3, mid], [x - dir * 2, mid + 5]], '#906445', 2)
      zone(x - 17, top, 34, headerHeight, () => switchRoom((state.room + dir + rooms.length) % rooms.length))
    }
    icon(4, 57, mid, 27)
    label(rooms[state.room].name, 84, mid, 15, '#684733')
    const alerts = model.roomAlerts(state).filter(r => r && r.room !== state.room && r.hasNotice)
    if (alerts.length) oval(99, mid - 10, 4, 4, alerts.some(r => r.needsAttention) ? '#cf5c45' : '#e1a83e')
    zone(44, top, 58, headerHeight, () => { modal = 'rooms' })

    balancePill('coins', 137, mid)
    balancePill('happyPoop', 225, mid)
    zone(136, top, 176, headerHeight, () => { modal = 'shop' })
    timeIcon(326, mid, timeInfo.period)
    label(timeInfo.formatted, 357, mid, 13, ink, 'center', true, 37)
    zone(312, top, 68, headerHeight, () => { modal = 'clock' })

    const shortcutY = top + headerHeight + 30
    homeShortcut(40, shortcutY, '每日任务', () => { modal = 'daily' }, model.dailyReady(state))
    homeShortcut(40, shortcutY + 66, '成就', () => { modal = 'achievements' })
    homeShortcut(350, shortcutY, '回忆录', openJournal, state.journal.unread)
  }

  function homeShortcut(x, y, title, action, notify) {
    ctx.save()
    ctx.translate(x, y)
    raised(-21, -21, 42, 42, 16, '#fff3d9')
    if (title === '每日任务') {
      rect(-12, -14, 24, 27, 4, '#ffcb70', '#995e35')
      rect(-9, -11, 18, 21, 3, paper)
      rect(-6, -16, 12, 6, 3, '#95bf96', '#688662')
      for (const row of [-4, 4]) {
        line([[-7, row], [-5, row + 2], [-2, row - 2]], '#60966c', 1.8)
        line([[1, row], [6, row]], '#b39574', 1.6)
      }
    } else if (title === '成就') {
      rect(-15, -10, 30, 12, 6, null, '#bc742c', 3)
      rect(-3, 2, 6, 9, 2, '#edaa37', '#ac692c')
      rect(-10, 10, 20, 5, 2, '#de9143', '#985526')
      rect(-10, -14, 20, 20, 9, '#ffcc4e', '#ad6a26')
      rect(-11, -15, 22, 4, 2, '#ffe688', '#bf7a30')
      label('★', 0, -4, 14, '#fff9d6')
    } else {
      rect(-12, -15, 25, 29, 4, '#d98873', '#8c5346')
      rect(-10, 8, 22, 5, 2, '#fff3d9', '#995e43')
      line([[-7, -13], [-7, 6]], '#ffc6a6', 2)
      icon(7, 3, -3, 21)
    }
    const w = title.length * 12 + 12
    rect(-w / 2, 15, w, 18, 8, paper, '#ba9272', 1)
    label(title, 0, 24, 12, '#73432c')
    if (notify) badge(17, -16)
    ctx.restore()
    zone(x - 31, y - 25, 62, 60, action)
  }

  function dailyButton(y) {
    const ready = model.dailyReady(state)
    bookButton(108, y, 174, ready ? '领取今日奖励 ›' : '查看今日小目标 ›', () => { modal = 'daily' }, ready)
  }

  function starterPanel(y) {
    const plan = model.starterOrder(state)
    if (!plan) return
    const pack = data.economy.foodPacks[0]
    const list = plan.missing.map(id => items[id].name)
    if (plan.packs) list.push(pack.name + ' ×' + plan.packs)
    drawBowl('food', 145, y + 114, 76, 0, true)
    drawBowl('water', 245, y + 114, 76, 0, true)
    label(list.join(' + ') || '使用家里的粮食与清水', 195, y + 143, 15)
    label(plan.trial ? '首次买食盆送 ' + plan.trial + ' 份主粮 · 清水免费' : '用库存添满食水盆 · 清水免费', 195, y + 170, 13, '#756156')
    const gift = state.owned.litterBox ? '' : ' · 赠奶油厕所'
    label('放在' + rooms[state.room].name + gift + ' · 现有 ' + state.coins + ' 枚', 195, y + 195, 13)
    button(72, y + 221, 246, '备齐并添满  ·  ' + plan.cost + ' 枚', () => {
      const result = model.starterSetup(state)
      if (result.ok) modal = null
      toast(result.text)
    })
  }

  function achievementsPanel(y) {
    const snacks = new Set(state.rats.flatMap(pet => pet.snackDiscovered))
    const rare = new Set(state.rats.flatMap(pet => model.behaviorSummary(pet).discoveredRare.map(def => def.id)))
    const rows = [
      ['温馨小家', '解锁全部房间', state.unlocked, rooms.length, 4],
      ['零食鉴赏家', '尝遍所有零食', snacks.size, model.snackIds.length, 12],
      ['厨房小能手', '研发全部招牌菜', state.recipesUnlocked.length, model.signatureDishIds.length, 0],
      ['鼠鼠观察员', '发现全部稀有行为', rare.size, model.behaviorSummary(current()).totalRare, 7]
    ]
    const completed = rows.filter(([, , value, total]) => value >= total).length
    label('全家共同达成  ' + completed + ' / ' + rows.length, 195, y + 70, 14, '#92582b')
    rows.forEach(([name, hint, value, total, symbol], i) => {
      const row = y + 91 + i * 73
      const done = value >= total
      rect(44, row, 302, 65, 15, done ? '#e6f1dd' : '#f7ecdc')
      oval(74, row + 32, 21, 21, paper)
      icon(symbol, 74, row + 32, 36)
      label(name, 105, row + 17, 15, ink, 'left')
      label(hint, 105, row + 36, 12, '#806552', 'left', false)
      label(done ? '已达成' : value + ' / ' + total, 328, row + 24, 14, done ? '#547258' : '#935426', 'right')
      meter(105, row + 48, 222, Math.min(1, value / total), done ? '#89b18a' : '#efb35c')
    })
  }

  function dailyPanel(y) {
    const day = state.daily
    label('连续回家 ' + day.streak + ' 天  ·  每天北京时间 0 点更新', 195, y + 72, 12, '#76594a')
    day.ids.forEach((id, i) => {
      const task = model.tasks[id]
      const progress = day.progress[id] || 0
      const done = progress >= task.count
      const row = y + 96 + i * 60
      rect(44, row, 302, 50, 14, done ? '#e6f1dd' : '#f8ecdb')
      icon({ pet: 7, collect: 'coins', snack: 12, pack: 0, photo: 4, cook: 0 }[id], 70, row + 25, 31)
      label(task.title, 96, row + 25, 14, ink, 'left')
      label(done ? '已完成' : progress + ' / ' + task.count, 315, row + 25, 13, done ? '#527051' : '#915d39', 'right')
    })
    const ready = model.dailyReady(state)
    const reward = model.dailyReward(state)
    const prize = '硬币 +' + reward.coins + ' · 开心便便 +' + reward.happyPoop + ' · ' + data.snacks[reward.snack].name + ' ×1'
    label(prize, 195, y + 297, 13, '#547258', 'center', true, 292)
    button(70, y + 321, 250, day.claimed ? '今日奖励已领取' : ready ? '领取奖励' : '回小家做任务', () => {
      if (model.claimDaily(state)) showRewards('今日小目标', reward)
      modal = null
    }, !day.claimed)
  }

  function openJournal() {
    journalReturn = modal
    modal = 'journal'
    bookFilter = 0
    bookStars = false
    bookHighlights = false
    bookTab = state.journal.entries[0] && !state.journal.entries[0].photo ? 'diary' : 'album'
    resetBookPage()
    state.journal.unread = false
    messageEnd = 0
  }

  function openWishes() {
    const first = state.rats.findIndex(rat => !rat.wish.remaining)
    wishIndex = current().wish.remaining && first >= 0 ? first : state.active
    modal = 'wishes'
    messageEnd = 0
  }

  function wishLine(pet) {
    const { kind, itemId, room } = pet.wish
    const def = data.wishes[kind]
    const preferred = (def.traits || []).includes(pet.traits.primary)
    const text = preferred && def.specialText ? def.specialText : def.text
    const food = kind === 'snack' ? data.snacks[itemId] : data.dishes[itemId]
    return text.replace('{房间}', rooms[room === undefined ? model.petRoom(state, pet) : room].name)
      .replace('{食物}', food ? food.name : '')
  }

  function wishAction(pet) {
    const { kind, itemId, room } = pet.wish
    const go = () => {
      state.active = wishIndex
      const targetRoom = room === undefined ? model.petRoom(state, pet) : room
      if (targetRoom !== state.room) switchRoom(targetRoom)
      else {
        modal = null
        reaction = null
      }
    }
    function guide(title, hint) {
      return { title, hint, run: () => { go(); toast(hint) } }
    }
    if (kind === 'pet') return guide('去摸摸', '轻点' + pet.name + '，睡着也可以摸摸哦')
    if (kind === 'follow') return guide('去带路', pet.name + '醒着时，轻点一处空地板')
    if (kind === 'snack' || kind === 'dish') {
      const snack = kind === 'snack'
      const stock = snack ? state.snacks : state.dishes
      if (!stock[itemId]) {
        if (snack) return {
          title: '去商店', hint: '这份零食吃完了，可以去商店补货',
          run: () => {
            shopCategory = 'food'
            shopFoodSub = 'snack'
            shopIndex = Math.max(0, shopSnacks().indexOf(itemId))
            modal = 'shop'
          }
        }
        return {
          title: '去烹饪', hint: '这道菜吃完了，可以再做一份',
          run: () => {
            if (state.room !== 1) switchRoom(1)
            openStove()
          }
        }
      }
      let hint = '点「去投喂」选好食物，再点' + pet.name
      if (snack && pet.snackTimer) hint = '刚吃过零食，等 ' + pet.snackTimer + ' 秒再喂吧'
      if (!snack && pet.food >= data.sim.dishMaxFood) hint = '小肚子还很饱，等饿了再喂吧'
      return { title: '去投喂', hint, run: () => { go(); openFeedTray(kind, itemId) } }
    }
    if (kind === 'clean') {
      if (model.sharedRoom(state, 'litterBox') === room && model.litterCount(state)) {
        return { title: '去收集', hint: '清空' + rooms[room].name + '的鼠鼠厕所', run: () => { go(); modal = 'litterBox' } }
      }
      return guide('去打扫', '点' + rooms[room].name + '地板上的棕色便便')
    }
    const food = kind === 'addFood'
    const id = food ? 'foodBowl' : 'waterBowl'
    return {
      title: food ? '去添粮' : '去添水',
      hint: '点' + rooms[room].name + '的' + items[id].name + (food ? '补充主粮' : '加满清水'),
      run: () => { go(); modal = id }
    }
  }

  function wishPanel(y) {
    const pet = state.rats[wishIndex]
    const { kind, itemId, remaining, completed } = pet.wish
    const count = state.rats.length
    if (count > 1) {
      for (const dir of [-1, 1]) {
        const x = 195 + dir * 126
        oval(x, y + 97, 17, 17, '#f3e5d4')
        label(dir < 0 ? '‹' : '›', x, y + 96, 24)
        zone(x - 22, y + 75, 44, 44, () => { wishIndex = (wishIndex + dir + count) % count })
      }
    }
    portrait(pet.coat, 195, y + 94, 31)
    label(pet.name + ' · ' + rooms[model.petRoom(state, pet)].name, 195, y + 144, 16)
    rect(44, y + 165, 302, 92, 17, remaining ? '#edf3e6' : '#fff0df', remaining ? '#bed2b3' : '#e5c3a2')
    if (remaining) {
      const timer = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
      label('心愿实现啦，谢谢你！', 195, y + 193, 17, '#507051')
      label('下次许愿还有 ' + timer, 195, y + 229, 14)
      label('已帮' + pet.name + '实现 ' + completed + ' 个心愿', 195, y + 278, 13)
      const next = state.rats.findIndex(rat => !rat.wish.remaining)
      button(89, y + 305, 212, next < 0 ? '回到小家' : '看看其他心愿', () => {
        if (next < 0) modal = null
        else wishIndex = next
      })
    } else {
      const action = wishAction(pet)
      const reward = model.wishReward(pet)
      const rerollCd = pet.wish.rerollCooldown || 0
      if (kind === 'snack') drawSnackArt(itemId, 76, y + 194, 37)
      else if (kind === 'dish') drawDishArt(itemId, 76, y + 194, 37)
      else icon({ pet: 7, follow: 2, clean: 3, addFood: 0, addWater: 1 }[kind], 76, y + 194, 34)
      label(wishLine(pet), 214, y + 194, 16)
      label(action.hint, 195, y + 232, 12.5, '#775c50', 'center', false)
      icon('coins', 111, y + 278, 25)
      label('+' + reward.coins + ' 枚', 146, y + 278, 14)
      icon(7, 209, y + 278, 25)
      label(reward.bond ? '羁绊 +' + reward.bond : '今日圆梦已满', 260, y + 278, 13)
      raised(48, y + 305, 112, 36, 16, rerollCd ? '#efe6db' : '#f6e4cf')
      label(rerollCd ? '换愿 ' + rerollCd + 's' : '换个心愿', 104, y + 324, 13.5, rerollCd ? '#9c8a7e' : ink)
      zone(48, y + 301, 112, 44, () => {
        if (rerollCd) return toast('刚换过心愿，' + rerollCd + ' 秒后再试吧')
        model.changeWish(state, wishIndex)
      })
      button(173, y + 305, 169, action.title, action.run)
    }
    const page = count > 1 ? (wishIndex + 1) + ' / ' + count + '   ·   ' : ''
    label(page + (remaining ? '圆梦奖励已到账' : '美食心愿有额外奖励 · 首次免费换愿'), 195, y + 366, 12, '#806a5e', 'center', false)
    dailyButton(y + 388)
  }

  function needsAttention(pet) {
    return stats.some(([key]) => model.needsCare(pet, key))
  }


  function controls() {
    if (feedTray) return drawFeedTray()
    const y = dock + 14
    raised(12, y, 366, 70, 25)
    const feedX = 195
    const rosterX = feedX - 144
    const wishX = feedX - 76
    const shopX = feedX + 76
    const warehouseX = feedX + 144
    portrait(current().coat, rosterX, y + 24, 17)
    const count = state.rats.filter(needsAttention).length
    if (count) badge(rosterX + 15, y + 12, count)
    const pending = state.rats.filter(rat => !rat.wish.remaining).length
    icon(7, wishX, y + 24, 41)
    if (pending) badge(wishX + 15, y + 12, pending)
    icon(5, shopX, y + 24, 38)
    drawCrateDockIcon(warehouseX, y + 24)
    if (warehouseBadge) badge(warehouseX + 15, y + 12)

    oval(feedX, y + 14, 31, 31, outline)
    oval(feedX, y + 14, 30, 30, paper)
    rect(feedX - 33, y + 1, 66, 45, 0, paper)
    oval(feedX, y + 14, 26, 26, '#fbdba2')
    drawBowl('food', feedX, y + 27, 37, 0, true)
    label('投喂', feedX, y + 54, 14.5, '#87522a')
    zone(feedX - 42, y - 17, 84, 87, () => openFeedTray())
    for (const [x, title, action] of [
      [rosterX, '鼠鼠', openRoster], [wishX, '心愿', openWishes],
      [shopX, '商店', () => { modal = 'shop' }],
      [warehouseX, '仓库', () => {
        warehouseBadge = false
        warehousePage = 0
        modal = 'warehouse'
      }]
    ]) {
      label(title, x, y + 54, 13)
      zone(x - 34, y, 68, 70, action)
    }
  }

  function ownedFeedIds(tab) {
    if (tab === 'snack') {
      return model.snackIds.filter(id => ((state.snacks && state.snacks[id]) || 0) > 0)
    }
    return model.dishIds.filter(id => ((state.dishes && state.dishes[id]) || 0) > 0)
  }

  function openFeedTray(tab = 'snack', preferredId = null) {
    const ids = ownedFeedIds(tab)
    const itemId = preferredId && ids.includes(preferredId) ? preferredId : (ids[0] || null)
    const idx = itemId ? ids.indexOf(itemId) : 0
    feedTray = { tab, itemId, page: Math.floor(Math.max(0, idx) / 4) }
    modal = null
    messageEnd = 0
  }

  function drawFeedTray() {
    const trayH = 148
    const ty = height - bottom - trayH
    raised(12, ty, 366, trayH, 22)
    zone(12, ty, 366, trayH, () => {})
    const tabs = [
      { key: 'snack', name: '零食' },
      { key: 'dish', name: '手作食物' }
    ]
    if (model.starterOrder(state)) tabs.push({ key: 'starter', name: '备好食水' })
    panelTabs(26, ty + 10, 294, tabs, feedTray.tab, key => {
      if (key !== 'starter') return openFeedTray(key)
      feedTray = null
      modal = 'starter'
    })
    closeButton(350, ty + 25, () => { feedTray = null })

    const ids = ownedFeedIds(feedTray.tab)
    if (!ids.length) {
      const snack = feedTray.tab === 'snack'
      icon(snack ? 12 : 0, 55, ty + 92, 49)
      label(snack ? '还没有零食' : '还没有手作食物', 90, ty + 81, 15, ink, 'left')
      if (!snack && !model.isKitchenUnlocked(state)) return
      label(snack ? '给鼠鼠挑点小零嘴吧' : '去厨房做一份正餐吧', 90, ty + 105, 12, '#856c5e', 'left', false)
      const action = snack ? '去买零食' : '去做菜'
      button(239, ty + 74, 118, action, () => {
        feedTray = null
        if (snack) warehouseShop('food', 'snack')
        else warehouseKitchen()
      })
      return
    }
    if (!feedTray.itemId || !ids.includes(feedTray.itemId)) feedTray.itemId = ids[0]
    const pageSize = 4
    const totalPages = Math.max(1, Math.ceil(ids.length / pageSize))
    feedTray.page = Math.max(0, Math.min(totalPages - 1, feedTray.page || 0))
    const visible = ids.slice(feedTray.page * pageSize, feedTray.page * pageSize + pageSize)
    const startX = totalPages > 1 ? 36 : 22
    const cardW = totalPages > 1 ? 76 : 82
    const gap = 5
    if (totalPages > 1) {
      label('‹', 24, ty + 76, 18, ink)
      label('›', 366, ty + 76, 18, ink)
      zone(12, ty + 46, 24, 62, () => { feedTray.page = (feedTray.page - 1 + totalPages) % totalPages })
      zone(354, ty + 46, 24, 62, () => { feedTray.page = (feedTray.page + 1) % totalPages })
    }
    visible.forEach((id, i) => {
      const cx = startX + i * (cardW + gap)
      const cy = ty + 48
      const selected = feedTray.itemId === id
      const item = feedTray.tab === 'snack' ? data.snacks[id] : data.dishes[id]
      const stock = feedTray.tab === 'snack' ? state.snacks[id] : state.dishes[id]
      rect(cx, cy, cardW, 68, 12, selected ? '#e4efdb' : '#f7efe5', selected ? '#63845e' : '#d8c2b2', selected ? 1.8 : 1.1)
      if (feedTray.tab === 'snack') drawSnackArt(id, cx + cardW / 2, cy + 25, 34)
      else drawDishArt(id, cx + cardW / 2, cy + 25, 34)
      label(item.shortName || item.name, cx + cardW / 2, cy + 54, 11, ink)
      rect(cx + cardW - 26, cy + 3, 23, 15, 7, '#655450cc')
      label('×' + stock, cx + cardW - 14.5, cy + 10.5, 9.5, paper)
      zone(cx, cy, cardW, 68, () => { feedTray.itemId = id })
    })

    const curItem = feedTray.tab === 'snack' ? data.snacks[feedTray.itemId] : data.dishes[feedTray.itemId]
    let hint = '点鼠鼠直接喂食 · 点空地板香味逗鼠'
    if (feedTray.tab === 'snack' && curItem && curItem.party) {
      hint = '点空地板摆出星光拼盘，全房清醒鼠围圈共享！'
    } else if (feedTray.tab === 'dish' && curItem) {
      hint = curItem.name + '（饱食+' + curItem.food + ' 健康+' + curItem.health + '）· 点鼠端喂 / 点地板吸引'
    } else if (curItem) {
      hint = curItem.name + '（心情+' + curItem.love + '）· 点鼠手喂 / 点地板逗鼠'
    }
    label(hint, 195, ty + 132, 11.5, '#547258', 'center', false, 342)
  }

  // 布置只编辑已有家具和仓库取出的物品。
  function arrange(selected, fromStorage = null) {
    const layout = model.layoutFor(state)
    if (fromStorage) layout[fromStorage] = model.suggest(layout, fromStorage)
    edit = { layout, selected: selected || rooms[state.room].furniture[0], fromStorage }
    checkCache(edit.selected)
    feedTray = null
    modal = null
    messageEnd = 0
  }

  function finishLayout() {
    if (!model.commitLayout(state, edit.layout, null, now, { fromStorage: edit.fromStorage })) {
      toast('家具位置重叠了，请挪开一点')
      return
    }
    const placedFromStorage = edit.fromStorage
    const active = Object.values(model.activityZones(edit.layout)).map(area => area.name)
    edit = null
    if (active.length) {
      toast('已摆好 · ' + active.join('、') + '生效中')
    } else if (placedFromStorage) {
      toast('已从仓库取出并摆好' + model.pieceName(placedFromStorage))
    } else {
      toast('已摆好家具')
    }
  }

  function openStove() {
    if (!model.isKitchenUnlocked(state)) return
    modal = 'stove'
    feedTray = null
    messageEnd = 0
    if (!batchDishId && state.recipesUnlocked && state.recipesUnlocked.length) {
      batchDishId = state.recipesUnlocked[0]
      batchQty = Math.max(1, Math.min(batchQty, model.maxCraftable(state, batchDishId) || 1))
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
    checkCache(id)
    const original = edit.layout[id]
    const foot = project(original)
    drag = { dx: (x - foot.x) / foot.scale, dy: (y - foot.y) / foot.scale, original }
  }

  function move(x, y) {
    if (purchase && purchase.slide) return purchase.slide(x)
    if (pendingPress && Math.hypot(x - pendingPress.x, y - pendingPress.y) > 8) {
      pendingPress = null
      return
    }
    if (drag) place(x, y)
  }

  function release(cancelled = false) {
    if (purchase) purchase.slide = null
    const press = pendingPress
    pendingPress = null
    if (cancelled && drag) edit.layout[edit.selected] = drag.original
    drag = null
    if (cancelled || !press || modal || edit) return
    // 长按已在 draw 中开始拖动，只有轻点抬手时才打开家具功能。
    const item = model.itemDef(press.id)
    if (item && item.beds) {
      const { used, beds } = model.restSlots(state, state.room, press.id)
      toast(item.name + '  ·  已占睡位 ' + used + ' / ' + beds)
      return
    }
    if (item && (item.bowl || item.litter)) {
      modal = press.id
      messageEnd = 0
      return
    }
    if (press.id === 'stove' && state.room === 1) return openStove()
    if (model.interactions[press.id]) {
      now = Date.now()
      const result = model.useFurniture(state, press.id, now)
      if (!result) return
      if (result.ok) {
        furnitureFx = { id: press.id, start: now }
        if (result.tierUnlock) handleTierUnlock(result.tierUnlock)
        persist()
        if (result.ingredient || result.snack) {
          showRewards(items[press.id].name, result)
          draw(now)
          return
        }
      }
      toast(result.text)
    }
  }

  function motif(style, x, y, size) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    if (style === 'leaf') {
      ctx.rotate(-0.55)
      oval(0, 0, 5, 2.8, '#fcf6bf')
      line([[-5, 0], [2, 0]], '#679976', 0.9)
    } else {
      const points = []
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5
        const r = i % 2 ? 2.5 : 5.3
        points.push([Math.sin(angle) * r, -Math.cos(angle) * r])
      }
      polygon(points, '#ffdf83', '#fff0be', 0.7)
    }
    ctx.restore()
  }

  function drawBowl(kind, x, y, width, turn, filled = state.bowls[kind].amount > 0, style = 'plain') {
    const food = kind === 'food'
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(width / 56, width / 56)
    const glaze = style === 'leaf' ? '#7db699' : style === 'star' ? '#9791ce' : food ? '#efa989' : '#93c6d9'
    if (style !== 'plain') rect(-21, -8, 42, 8, 4, style === 'leaf' ? '#eed2a3' : '#ffda8c', outline)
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
      if (style === 'plain') {
        oval(mark, -7, 3.4, 2.4, paper)
        for (const dx of [-4, 0, 4]) oval(mark + dx, dx ? -10 : -11, 1.3, 1.5, paper)
      } else {
        motif(style, mark, -8, 0.95)
        for (const dx of [-11, 11]) if (Math.abs(mark + dx) < 21) oval(mark + dx, -9, 1.5, 1.5, paper)
      }
    }
    ctx.restore()
  }

  // 裁切框和垫料落点使用同一坐标系。朝右时连同落点一起镜像。
  const litterViews = [
    { crop: [10, 330, 512, 320], spots: [[-12, -18], [8, -17], [-1, -20], [16, -20], [-6, -14], [4, -14]] },
    { crop: [562, 316, 474, 334], spots: [[-8, -20], [6, -22], [-17, -19], [0, -20], [-12, -17], [12, -23]] },
    { crop: [1083, 365, 512, 285], spots: [[-6, -26], [5, -26], [0, -28], [-8, -28], [8, -28], [0, -25]] }
  ]

  function drawLitterBox(x, y, width, turn, style, preview) {
    const { crop, spots } = litterViews[turn === 3 ? 1 : turn]
    const h = 64 * crop[3] / crop[2]
    ctx.save()
    ctx.translate(x, y)
    ctx.scale((turn === 3 ? -1 : 1) * width / 64, width / 64)
    drawRegion({ sheet: 'litter', crop }, -32, -h, 64, h)
    if (style !== 'plain') {
      const shade = style === 'leaf' ? '#80b89b' : '#928bc8'
      rect(-26, -12, 52, 11, 5, shade, outline)
      for (const dx of [-15, 0, 15]) motif(style, dx, -6.5, dx ? 0.56 : 0.9)
    }
    const gold = Math.min(state.litter.rewards, 3)
    const count = preview ? 0 : Math.min(state.litter.dirt + gold, spots.length)
    const radius = turn === 2 ? 1.9 : 2.9
    for (let i = 0; i < count; i++) {
      const [px, py] = spots[i]
      const reward = i >= count - gold
      oval(px, py, radius, radius * 0.76, reward ? '#cb8424' : '#885739')
      oval(px - 0.5, py - 0.5, radius * 0.64, radius * 0.48, reward ? '#ffda57' : '#ae7851')
      if (reward) oval(px - 0.8, py - 0.9, 0.8, 0.6, '#fff9dc')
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

  // 按窝宽统一缩放。开口始终可见，转向改变装饰和靠垫的位置。
  function drawRatNest(id, x, y, width, turn) {
    const leaf = id === 'leafNest'
    const star = id === 'starNest'
    const edge = star ? '#675581' : leaf ? '#5e7951' : '#a36f5a'
    const cloth = star ? '#aaa5e0' : leaf ? '#a8cf8e' : '#edac91'
    const lining = star ? '#766996' : leaf ? '#73865c' : '#c4876b'
    const trim = star ? '#ffdb8d' : leaf ? '#eaf0b6' : '#ffdfbc'
    const badge = [0, -29, 29, -29][turn]
    ctx.save()
    ctx.translate(x, y)
    ctx.scale((turn === 3 ? -1 : 1) * width / 120, width / 120)
    if (star) {
      for (const dx of [-45, 45]) {
        rect(dx - 10, -62, 20, 45, 5, cloth, edge, 1.7)
        polygon([[dx - 14, -59], [dx, -82], [dx + 14, -59]], '#8780c4', edge, 1.7)
        oval(dx, -82, 3, 3, trim)
      }
    } else if (!leaf) {
      for (const dx of [-33, 33]) {
        oval(dx, -66, 13, 14, edge)
        oval(dx, -66, 11, 12, cloth)
        oval(dx, -66, 7, 8, '#ffe3cf')
      }
    }
    rect(-58, -70, 116, 68, 34, cloth, edge, 2)
    rect(-53, -58, 106, 54, 26, trim, edge, 1.3)
    rect(-50, -54, 100, 49, 23, lining)
    oval(0, -18, 50, 13, '#f5ccad')
    oval(0, -18, 46, 10, '#ffefd2')
    if (leaf) {
      for (let i = -3; i <= 3; i++) {
        ctx.save()
        ctx.translate(i * 14, -66 + i * i * 1.6)
        ctx.rotate(i * 0.28)
        oval(0, 0, 11, 15, edge)
        oval(0, -1, 10, 14, i % 2 ? '#90b978' : '#bfdb90')
        line([[0, -6], [0, 8]], '#76985c', 1.3)
        ctx.restore()
      }
      for (const dx of [-5, 0, 5]) oval(badge + dx, -61 + Math.abs(dx), 3, 3, '#f9a076')
    } else if (star) {
      oval(badge, -69, 11, 11, trim)
      oval(badge + 4, -72, 9, 9, cloth)
      for (const dx of [-27, 27]) motif('star', dx, -61, 0.88)
    } else {
      for (const dx of [-9, 9]) oval(dx, -62, 1.6, 2.3, ink)
      oval(0, -60, 3, 2, '#a46857')
    }
    rect(-57, -18, 114, 17, 9, cloth, edge, 1.8)
    line([[-48, -15], [0, -13], [48, -15]], trim, 2)
    for (let i = -3; i <= 3; i++) {
      if (leaf || star) motif(leaf ? 'leaf' : 'star', i * 14, -8, 0.75)
      else oval(i * 14, -8, 2, 2, paper)
    }
    ctx.restore()
  }

  function sprite(id, x, y, width, view = model.pieceView(id, 0), previewStyle) {
    const type = model.baseType(id)
    const def = items[type]
    if (def && def.beds) return drawRatNest(type, x, y, width, view.turn)
    if (def && def.styles) {
      const style = previewStyle || model.containerStyle(state, type).style
      if (def.bowl) return drawBowl(def.bowl, x, y, width, view.turn, previewStyle ? true : undefined, style)
      return drawLitterBox(x, y, width, view.turn, style, !!previewStyle)
    }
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
    drawRegion({ sheet, crop }, -width / 2, -h, width, h)
    ctx.restore()
  }

  function drawCargo(item, x, y, scale) {
    if (data.snacks[item]) return drawSnackArt(item, x, y, 23 * scale)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    if (item === 'food') {
      oval(0, 0, 6, 4, '#c07b42')
      oval(-1, -1, 4, 2, '#f6ca72')
    } else if (item === '棉花' || item === '柔软垫材') {
      const color = item === '棉花' ? '#fffdfa' : '#f6ce91'
      for (const [dx, dy] of [[-5, 1], [1, -3], [5, 1]]) {
        oval(dx, dy, 6, 5, '#bc967b')
        oval(dx, dy - 0.6, 5.5, 4.4, color)
      }
    } else if (item === '碎纸') {
      for (let i = 0; i < 3; i++) {
        ctx.rotate(0.65)
        rect(-9, -2, 18, 5, 1, i === 1 ? '#f7d6b8' : paper, '#c6aa93', 0.8)
      }
    } else {
      ctx.rotate(-0.22)
      rect(-11, -7, 22, 14, 4, item === '小毛毯' ? '#eba391' : '#9bc4be', outline, 1)
      line([[-10, 1], [10, 1]], paper, 1.5)
      line([[-5, -6], [-5, 6]], paper, 1.5)
    }
    ctx.restore()
  }

  function drawNest(nest, x, y, scale) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    const n = nest.layers.length
    const width = 12 + n * 6
    oval(0, 3, width + 2, 7 + n, '#946e59')
    oval(0, 1, width + 1, 7 + n, '#f6d7a3')
    oval(0, -1, width - 3, 5 + n, '#af7762')
    nest.layers.forEach((item, i) => drawCargo(item, 16 * (i - (n - 1) / 2), i % 2 ? 0 : 3, 1))
    if (n === secrets.layers) {
      line([[-32, 5], [-23, 10], [0, 12], [23, 10], [32, 5]], '#da957f', 5)
      for (let i = -2; i <= 2; i++) oval(i * 11, 12 - i * i, 1.5, 1.5, paper)
    }
    ctx.restore()
  }

  function drawSupplies() {
    const cargo = []
    for (const pet of state.rats) {
      if (pet.room === state.room) cargo.push(...pet.secret.materials, ...pet.secret.snacks)
    }
    if (!cargo.length) return
    const { x, y } = project(secrets.basket)
    oval(x, y, 27, 6, '#8e635828')
    rect(x - 23, y - 18, 46, 18, 6, '#deb17d', outline)
    cargo.slice(0, 3).forEach((item, i) => drawCargo(item, x - 12 + i * 12, y - 17, 1))
    rect(x - 24, y - 13, 48, 6, 3, '#ffe2b5', outline)
  }

  function prankArt(kind, x, y, scale, toy = 'ball') {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    if (kind === 'ball') sprite(toy, 0, 1, 30)
    if (kind === 'tissue') {
      for (let i = -2; i <= 2; i++) drawCargo('碎纸', i * 11, Math.sin(i * 4) * 6, 0.83)
    }
    if (kind === 'bag') {
      ctx.rotate(0.52)
      rect(-13, -30, 26, 30, 4, '#e99874', outline)
      rect(-14, -30, 28, 5, 1, '#ffd785', outline)
      drawSnackArt('sunflower', 0, -13, 22)
    }
    if (kind === 'cushion' || kind === 'squat') {
      ctx.rotate(-0.43)
      rect(-20, -26, 40, 28, 8, kind === 'squat' ? '#ffcf91' : '#f6ab98', outline)
      rect(-17, -23, 34, 22, 7, null, paper, 1)
      if (kind === 'squat') label('Zzz', 0, -11, 12)
      else oval(0, -11, 3, 3, '#b8675d')
    }
    ctx.restore()
  }

  function drawIncident(incident, scene) {
    const obj = scene.find(piece => piece.id === incident.id)
    if (!obj) return
    const bag = incident.kind === 'bag'
    const x = bag ? 48 : Math.max(39, Math.min(351, obj.x + (obj.x > 195 ? -1 : 1) * obj.width * 0.32))
    const y = bag ? dock - 34 : Math.min(dock - 20, obj.y + 8)
    prankArt(incident.kind, x, y, 1, incident.toy)
    const cy = y - 43 + 2 * Math.sin(now / 230)
    oval(x, cy, 15, 15, outline)
    oval(x, cy, 14, 14, '#ffe3a2')
    label('?', x, cy, 19)
    zone(x - 22, cy - 22, 44, 44, () => {
      const text = secrets.investigate(state, incident, now)
      if (text) toast(text, 3000)
    })
  }

  function drawScene(light) {
    const layout = edit ? edit.layout : model.layoutFor(state)
    const { incident } = state.floors[state.room].secrets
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
      const ratio = bowl ? 0.67 : litter ? 0.64 : def && def.beds ? 0.7 : type === 'chewStick' ? 0.52 : type === 'cardboardBox' ? 0.76 : 0.8
      const h = crop ? width * crop[3] / crop[2] : width * ratio
      return { id, view, ...foot, width, h, bowl, litter, order: bowl || litter ? 3 : 0 }
    })
    const lamp = light && light.lampGlow > 0 && scene.find(piece => piece.id === 'lamp')
    if (lamp) drawLampPool(lamp, light.lampGlow)
    if (edit) {
      zone(0, floorLine - 8, 390, dock - floorLine, place)
      scene.sort((a, b) => Number(a.id === edit.selected) - Number(b.id === edit.selected) || a.y - b.y)
      for (const piece of scene) drawPiece(piece, light)
      shadeRoom(light, 0.25)
      return
    }
    zone(0, floorLine, 390, dock - floorLine, tapRoomFloor)
    if (incident && incident.toy) {
      const ball = scene.findIndex(piece => piece.id === incident.toy)
      if (ball >= 0) scene.splice(ball, 1)
    }
    const drops = floorDrops(scene)
    for (const drop of drops) {
      if (!drop.covered) scene.push(drop)
    }
    state.rats.forEach((pet, index) => {
      if (model.petRoom(state, pet) === state.room) scene.push(petFrame(pet, index, layout))
    })
    const player = scene.find(obj => obj.pose === 'play_ball')
    if (player) {
      const ball = scene.find(obj => obj.id === player.targetId)
      if (ball) {
        const margin = (player.right ? 390 - ball.x : ball.x) - ball.width / 2
        const roll = Math.min(margin, player.roll * ball.scale) * (player.right ? 1 : -1)
        ball.x += roll
        ball.rotation = roll / (ball.width * 0.4)
      }
    }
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
        drawPiece(obj, light)
        if (obj.bowl || obj.litter) targets.push(obj)
      }
    }
    // 厕所只按落脚点绘制一次，半透明补画仅用于食盆和水盆。
    const bowls = targets.filter(obj => obj.bowl)
    for (const bowl of bowls) {
      // 鼠鼠经过盆前时，只在盆的范围内补画半透明轮廓，保留身体其余部分的点击区域。
      const covered = targets.some(pet => !pet.id && !pet.onLitter && pet.y > bowl.y &&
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
    shadeRoom(light, 0.43)
    drawSupplies()
    if (modal) return
    if (partyFx && now < partyFx.end) {
      const foot = project({ x: partyFx.x, depth: partyFx.depth })
      drawSnackArt('cheesePlatter', foot.x, foot.y - 6 * foot.scale, 46 * foot.scale)
      const pulse = (Math.sin(now / 160) + 1) * 0.5
      ctx.save()
      ctx.strokeStyle = 'rgba(245, 198, 92, ' + (0.35 + pulse * 0.4).toFixed(2) + ')'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.ellipse(foot.x, foot.y - 4 * foot.scale, (26 + pulse * 8) * foot.scale, (10 + pulse * 3) * foot.scale, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    if (scentFx && now < scentFx.end) {
      const progress = 1 - (scentFx.end - now) / scentFx.duration
      const foot = project({ x: scentFx.x, depth: scentFx.depth })
      ctx.save()
      for (let ring = 0; ring < 2; ring++) {
        const p = (progress + ring * 0.35) % 1
        const alpha = Math.max(0, 0.65 * (1 - p))
        ctx.strokeStyle = scentFx.category === 'dish'
          ? 'rgba(236, 152, 92, ' + alpha.toFixed(2) + ')'
          : 'rgba(236, 178, 102, ' + alpha.toFixed(2) + ')'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(foot.x, foot.y - 6, 12 + p * 38, 6 + p * 16, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      const floatY = foot.y - 24 - progress * 24
      ctx.globalAlpha = Math.max(0, 1 - progress)
      if (scentFx.category === 'dish') drawDishArt(scentFx.itemId, foot.x, floatY, 32)
      else drawSnackArt(scentFx.itemId, foot.x, floatY, 32)
      ctx.restore()
    }
    if (floorFeedback && now < floorFeedback.end) {
      const { x, y, text, end, gold } = floorFeedback
      const cy = y - 54 + (end - now) / 30
      const w = text.length * 13 + 18 + (gold ? 20 : 0)
      const cx = Math.max(w / 2 + 5, Math.min(385 - w / 2, x))
      rect(cx - w / 2, cy - 13, w, 26, 13, '#fff9ee', outline)
      if (gold) icon('coins', cx - w / 2 + 16, cy, 19)
      label(text, cx + (gold ? 10 : 0), cy, 13)
    }
    for (const bowl of bowls) {
      const guests = targets.filter(pet => pet.serving === bowl.bowl && !pet.reacting)
      if (!guests.length) continue
      const topY = Math.min(...guests.map(pet => pet.y - pet.h))
      bubble(bowl.bowl === 'water' ? '咕嘟咕嘟～' : '嚼嚼～', bowl.x, topY - 32)
    }
    if (feedTray && feedTray.itemId) {
      // 端着零食时，盆边的鼠鼠优先响应点选。
      for (const pet of targets) {
        if (pet.id || !pet.serving) continue
        zone(pet.x - pet.width / 2, pet.y - pet.h, pet.width, pet.h, () => selectPet(pet.index))
      }
    }
    for (const drawOverlay of overlays) drawOverlay()
    if (incident && !feedTray) drawIncident(incident, scene)
  }

  function bowlZone({ id, x, y, width, h }) {
    zone(x - width / 2 - 4, y - h - 7, width + 8, h + 14, (px, py) => startDrag(id, px, py))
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
    if (feedTray && feedTray.itemId) {
      const tab = feedTray.tab
      const itemId = feedTray.itemId
      if (tab === 'snack' && itemId === 'cheesePlatter') {
        const res = model.servePartyPlatter(state, worldX, depth, now)
        if (!res.ok) return toast(res.text)
        partyFx = { x: worldX, depth, end: now + (data.sim.partyFeastDurationMs || 4500) }
        if (res.tierUnlock) handleTierUnlock(res.tierUnlock)
        if (res.milestones && res.milestones.length) handleFeedMilestones(res.milestones)
        if (res.friendEvent && res.friendEvent.stage) showFriendship(res.friendEvent)
        toast(res.partyCheer
          ? res.participants.length + ' 只鼠鼠共享拼盘' + (res.friendEvent ? '，伙伴们更亲近啦！' : '！')
          : res.participants[0].petName + ' 独享了星光拼盘！', 2800)
        const left = ownedFeedIds('snack')
        if (!left.includes(itemId)) feedTray.itemId = left[0] || null
        return
      }
      scentFx = { x: worldX, depth, category: tab, itemId, duration: 1500, end: now + 1500 }
      const inRoom = model.ratsInRoom(state, state.room)
      if (!inRoom.length) {
        toast('这个房间里暂时没有鼠鼠哦～', 1900)
        return
      }
      const attracted = model.lureWithFood(state, tab, itemId, worldX, depth, now)
      toast(attracted.length
        ? (tab === 'snack' ? '飘出零食香味，点鼠鼠亲手喂给它吧！' : '饭菜飘香，点鼠鼠端给它吃吧！')
        : '大家都在休息或不太感兴趣呢～', 1900)
      return
    }
    const result = model.tapFloor(state, worldX, depth, now)
    if (result && result.text) toast(result.text, 1800)
  }

  function drawPiece(piece, light) {
    const { id, x, y, width, h, view } = piece
    const selected = edit && id === edit.selected
    if (selected) placementMarker(piece)
    const base = id === 'tree' ? width * 0.48 : width
    const radius = Math.min(14, base * 0.12)
    oval(x - base * 0.04, y - radius * 0.45, base * 0.49, radius, '#80523e1c')
    oval(x, y - 2, base * 0.42, radius * 0.54, '#633f3726')
    if (piece.rotation) {
      ctx.save()
      const center = view.crop ? h / 2 : width * 0.39
      ctx.translate(x, y - center)
      ctx.rotate(piece.rotation)
      sprite(id, 0, center, width, view)
      ctx.restore()
    } else {
      sprite(id, x, y, width, view)
    }
    const nest = state.floors[state.room].secrets.nests[id]
    if (nest) {
      const [dx, dy] = secrets.nestPad(state, state.floors[state.room].secrets, id, view)
      drawNest(nest, x + dx * piece.scale, y - dy * piece.scale, piece.scale * Math.min(1, view.width / 104))
    }
    if (id === 'lamp' && light && light.lampGlow > 0) drawLampShade(piece, light.lampGlow)
    if (!edit && furnitureFx && furnitureFx.id === id && now < furnitureFx.start + 3200) {
      const t = (now - furnitureFx.start) / 3200
      if (id === 'lamp') drawLampPool(piece, 1 - t)
      if (id === 'recordConsole') {
        ctx.save()
        ctx.translate(x, y - h - 20)
        ctx.rotate(t * 18)
        oval(0, 0, 15, 15, '#584850')
        oval(0, 0, 6, 6, '#f7ac81')
        line([[9, 0], [13, 0]], paper, 1.5)
        ctx.restore()
      }
      for (let i = 0; i < 4; i++) {
        const phase = (t * 2 + i / 4) % 1
        const cx = x + Math.sin(i * 2 + t * 6) * 32
        const cy = y - h * 0.8 - phase * 60
        if (id === 'recordConsole') label('♪', cx, cy, 16, '#824959')
        else {
          oval(cx, cy, 1.4, 5, '#fff6ba')
          oval(cx, cy, 4, 1.4, '#fff6ba')
        }
      }
    }
    const item = model.itemDef(id)
    if (!edit && item && item.consumable && item.durability) {
      const currentDurability = model.getDurability(state, id)
      if (currentDurability < item.durability) {
        const remaining = currentDurability / item.durability
        meter(x - 23, y, 46, remaining, remaining < 0.3 ? '#dd6241' : '#eaa73e')
      }
    }
    if (!edit && item && item.litter) {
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
    zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, (px, py) => startDrag(id, px, py))
  }

  function checkCache(id) {
    edit.selected = id
    edit.cacheIndex = 0
    edit.dismissed = false
    if (!edit.fromStorage && secrets.reveal(state, id).length) persist()
  }

  function cacheCard(id) {
    const found = state.floors[state.room].secrets.caches.filter(c => c.id === id && c.seen)
    if (!found.length || edit.dismissed) return
    const index = (edit.cacheIndex || 0) % found.length
    const cache = found[index]
    const pet = state.rats.find(p => p.id === cache.petId)
    const y = top + 86
    raised(44, y, 302, 138, 19, '#fff6de')
    zone(44, y, 302, 138, () => {})
    portrait(pet.coat, 70, y + 24, 16)
    label('发现了' + pet.name + '的小金库！', 94, y + 24, 15, '#865432', 'left', true, 171)
    if (found.length > 1) bookButton(268, y + 8, 65, (index + 1) + '/' + found.length + ' ›', () => { edit.cacheIndex = index + 1 })
    const lines = secrets.listFood(cache.items)
    lines.forEach((line, i) => {
      const cols = Math.min(3, lines.length)
      const x = 53 + (i % cols + 0.5) * 284 / cols
      label(line, x, y + (lines.length <= 3 ? 66 : 55 + 22 * Math.floor(i / cols)), 13, ink, 'center', true, 90)
    })
    bookButton(57, y + 96, 132, '留给它当夜宵', () => { edit.dismissed = true })
    bookButton(200, y + 96, 132, '收回仓库', () => {
      if (secrets.collect(state, cache)) {
        warehouseBadge = true
        toast('已收回' + pet.name + '的藏粮')
      }
    }, true)
  }

  function editorControls() {
    const { layout, selected, fromStorage } = edit
    const ids = Object.keys(layout)
    const valid = ids.every(id => model.fits(layout, id, layout[id]))
    const name = items[selected] && items[selected].styles ? model.containerStyle(state, selected).name : model.pieceName(selected)
    raised(57, top + 6, 276, 72, 18)
    const direction = ['正面', '朝左', '背面', '朝右'][layout[selected].turn]
    label(rooms[state.room].name + '布置 · ' + name + ' · ' + direction, 195, top + 29, 17)
    const area = Object.values(model.activityZones(layout)).find(entry => entry.members.has(selected))
    const tip = area ? area.name + ' · ' + area.effect : model.zoneHint(selected) || '拖动家具，或选中后点地板摆放'
    label(valid ? tip : '家具挤在一起了，请挪开一点',
      195, top + 56, 13, !valid ? '#b53c29' : area ? '#43704a' : ink, 'center', true, 258)
    if (!fromStorage && !drag) cacheCard(selected)
    raised(8, dock, 374, 85, 15)
    const showStoreBtn = !fromStorage
    const stripWidth = showStoreBtn ? 206 : 270
    const stripCenter = showStoreBtn ? 118 : 150
    const gap = stripWidth / ids.length
    const slot = Math.min(52, gap)
    ids.forEach((id, i) => {
      const x = stripCenter + gap * (i - (ids.length - 1) / 2)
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
      zone(x - slot / 2, dock, slot, 40, () => checkCache(id))
    })
    if (showStoreBtn) {
      const stowCheck = model.canStorePiece(state, selected)
      raised(226, dock + 4, 60, 32, 15, stowCheck.ok ? '#f6e4c8' : '#ece7df')
      label('收纳', 256, dock + 21, 13, stowCheck.ok ? ink : '#9d8d83')
      zone(224, dock - 2, 64, 41, () => {
        const check = model.canStorePiece(state, selected)
        if (!check.ok) return toast(check.reason)
        const foundFood = state.floors[state.room].secrets.caches.some(c => c.id === selected)
        const stored = model.storePiece(state, selected, state.room, now)
        if (!stored.ok) return toast(stored.reason)
        delete edit.layout[selected]
        const remain = Object.keys(edit.layout)
        checkCache(remain[0] || rooms[state.room].furniture[0])
        warehouseBadge = true
        toast('已收纳' + stored.name + (foundFood ? '，藏粮已退回仓库' : ''))
      })
    }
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
      if (fromStorage) modal = 'warehouse'
      edit = null
    })
    button(120, dock + 43, 93, '还原', () => arrange(selected, fromStorage))
    const text = fromStorage ? '确认取出摆放' : '保存布局'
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
      icon('coins', x, y - 13 * s + Math.sin(now / 240 + x) * 2, 30 * s)
    } else {
      oval(x - 4 * s, y - 4 * s, 7.5 * s, 5.5 * s, '#71452f')
      oval(x + 4.5 * s, y - 4 * s, 6.5 * s, 5.5 * s, '#925e40')
      oval(x, y - 9.5 * s, 7.5 * s, 5.5 * s, '#aa704d')
      oval(x - 2 * s, y - 11.5 * s, 2.8 * s, 1.4 * s, '#e4b48b')
    }
    zone(x - 24, y - 30, 48, 44, () => {
      const result = gold ? collectReward('collect', spotIndex) : model.care(state, 'clean', null, now)
      if (!result) return
      if (result.popup) return
      if (result.cleaned) cleanCheers = { room: state.room, end: now + 1400 }
      const text = gold ? result.text : '打扫干净啦'
      floorFeedback = { x, y, text, gold, end: now + 1400 }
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
    const rIdx = model.petRoom(state, pet)
    if (state.floors[rIdx].dirt >= data.sim.maxRoomDirt) return '帮我扫一扫吧～'
    if (!pet.wish.remaining && (pet.simSeconds < 14 || pet.simSeconds % 24 < 5)) return wishLine(pet)
    if (pet.simSeconds % 24 < 5) {
      const trait = data.traits[pet.traits && pet.traits.primary]
      if (trait && trait.idleLines && trait.idleLines.length) {
        return trait.idleLines[Math.floor(pet.simSeconds / 24) % trait.idleLines.length]
      }
      return '吱吱～'
    }
  }

  function selectPet(index) {
    if (feedTray && feedTray.itemId) {
      const tab = feedTray.tab
      const itemId = feedTray.itemId
      const res = tab === 'snack'
        ? model.feedSnack(state, index, itemId, now)
        : model.feedDish(state, index, itemId, now)
      if (!res.ok) {
        toast(res.text, 2400)
        return
      }
      const tasteIcon = res.tasteInfo ? res.tasteInfo.icon : ''
      const tasteLabel = res.tasteInfo ? res.tasteInfo.label : ''
      reaction = {
        text: res.bubbleText,
        pose: res.taste === 'dislike' ? 0 : res.taste === 'favorite' ? 1 : 3,
        icon: res.taste === 'dislike' ? undefined : 7,
        taste: res.taste
      }
      reactionEnd = now + 2200
      partnerReaction = null
      if (res.rareEvent) showRareReward(res.rareEvent)
      if (res.tierUnlock) handleTierUnlock(res.tierUnlock)
      if (res.milestones && res.milestones.length) handleFeedMilestones(res.milestones)
      const discoverTag = res.newlyDiscovered ? ' · 口味图鉴解锁！' : ''
      toast(state.rats[index].name + ' ' + tasteIcon + tasteLabel + '（心情+' + res.loveGain + '）' + discoverTag, 2400)
      const left = ownedFeedIds(tab)
      if (!left.includes(itemId)) feedTray.itemId = left[0] || null
      return
    }
    reaction = model.interactRat(state, index, now)
    if (!reaction) return
    if (reaction.rareEvent) showRareReward(reaction.rareEvent)
    if (reaction.tierUnlock) handleTierUnlock(reaction.tierUnlock)
    reactionEnd = now + 1800
    if (reaction.partnerWake) {
      partnerReaction = { ...reaction.partnerWake, wokeUp: true }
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

  function petFrame(pet, index, layout = model.layoutFor(state)) {
    const motion = model.ratMotion(state, index, now)
    // 钻到架空家具下时压身，脚底与家具齐平时也由家具遮挡。跳上坐垫的动作单独分层。
    if (!motion.furniture && !motion.elevation) {
      motion.under = Object.keys(layout).some(id => {
        const pos = layout[id]
        const gap = model.clearance(id, pos)
        return gap && Math.abs(motion.x - pos.x) <= gap.half &&
          motion.depth <= pos.depth && motion.depth >= gap.back
      })
    }
    const reacting = index === state.active && reaction && now < reactionEnd
    const partnerReacting = partnerReaction && partnerReaction.index === index && now < partnerReactionEnd
    const { walking, right, serving, behavior } = motion
    const { x: footX, y: floorY, scale } = project(motion)
    const growth = model.growth(pet)
    const feedback = reacting ? reaction : partnerReacting ? partnerReaction : null
    const feedbackMs = now + 1800 - (reacting ? reactionEnd : partnerReactionEnd)
    const wakeMs = model.wakeElapsed(pet, now)
    const { pose, elapsed, bounce, tilt, arc, lift, groundOffset, reach, roll } = sample(motion, now, index, feedback, feedbackMs, wakeMs)
    const x = footX + (right ? reach : -reach) * scale
    const hiding = pose === 'peekaboo' || pose === 'peek_out' || pose === 'flee_hide'
    const clip = art.clips[pose]
    const region = animationFrame(clip, pet.coat, elapsed || 0)
    const h = 48 * growth * scale * clip.height
    const y = floorY - ((motion.elevation || 0) + arc * jumpHeight) * scale
    const width = h * region.crop[2] / region.crop[3]
    const order = hiding || motion.under ? -1 : motion.onLitter ? 4 : (index === state.active ? 2 : 1)
    return {
      index, x, y, floorY, scale, arc, width, h, pose, region, tilt, right, bounce, lift, groundOffset,
      targetId: motion.targetId, roll,
      walking, serving, reacting, partnerReacting, order, behavior,
      bubbleText: motion.bubble, partnerRole: motion.partnerRole,
      carrying: motion.extra && motion.extra.carrying,
      onFurniture: !!motion.furniture,
      inNest: motion.furniture && !motion.jumping && items[model.baseType(motion.furniture)].beds,
      onLitter: !!motion.onLitter
    }
  }

  function drawPet(frame, overlays) {
    const { index, x, y, width, h, pose, right, bounce, walking, serving, reacting, partnerReacting, behavior, bubbleText } = frame
    const pet = state.rats[index]
    const lift = frame.lift
    oval(x, y + (frame.arc * jumpHeight - 3) * frame.scale, width * (0.43 - frame.arc * 0.18),
      (frame.onFurniture ? 4 : 7) * frame.scale, '#6e4c622c')
    rat(frame.region, x, y - lift + h * frame.groundOffset, h, right, bounce, frame.tilt, pet.accessory)
    if (frame.carrying && (walking || secrets.materials.includes(frame.carrying))) {
      drawCargo(frame.carrying, x + (right ? 1 : -1) * width * 0.36, y - lift - h * 0.35, frame.scale)
    }
    if (serving === 'water') {
      const mouth = x + (right ? 1 : -1) * h * 0.86
      const dropY = y - h * bounce * 0.38
      oval(mouth, dropY, 3.5, 3, '#82cce8')
      oval(mouth - 1, dropY - 1, 1.3, 1, '#e9fdff')
    }
    // 上下两排睡位相邻，扩大点击范围会挡住另一只鼠鼠。
    const hitWidth = frame.inNest ? width : Math.max(width, 48)
    const hitHeight = frame.inNest ? h : Math.max(h, 44)
    zone(x - hitWidth / 2, y - (hitHeight + h) / 2 - lift, hitWidth, frame.inNest ? h : hitHeight + 6, () => selectPet(index))
    if (modal) return
    if (cleanCheers && cleanCheers.room === state.room && cleanCheers.end > now && !frame.onFurniture) {
      const rise = (now + 1400 - cleanCheers.end) / 35
      overlays.push(() => icon(7, x, y - h - 12 - rise, 22))
    } else if (reacting && reaction.icon !== undefined) {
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
    } else if (!frame.onFurniture && !serving && !['sleep', 'belly_sleep', 'cuddle_pile', 'sleep_pet'].includes(pose) && index === state.active) {
      hint = thought(pet)
    }
    if (reacting) hint = reaction.text
    else if (partnerReacting && partnerReaction.text) hint = partnerReaction.text
    if (hint) {
      // 连跳时气泡固定在最高点上方，避免文字跟着快速上下移动。
      const anchor = pose === 'popcorn' ? frame.floorY - jumpHeight * popcornPeak * frame.scale : y
      overlays.push(() => bubble(hint, x, anchor - h - 32))
    }
  }

  function button(x, y, w, text, action, active = true) {
    raised(x, y, w, 36, 16, active ? honey : '#e8e5de', active ? '#62877836' : '#8c817939')
    label(text, x + w / 2, y + 19, 14)
    if (action) zone(x - 1, y - 4, w + 2, 44, action)
  }

  // 一级页签共用浅底，二级筛选只标出当前项。
  function panelTabs(x, y, width, tabs, active, select, secondary = false) {
    const step = width / tabs.length
    if (!secondary) rect(x, y - 2, width, 34, 17, '#f2e9dc')
    tabs.forEach(({ key, name }, index) => {
      const left = x + index * step
      const chosen = key === active
      if (chosen && secondary) {
        const half = Math.min(32, step / 3)
        line([[left + step / 2 - half, y + 29], [left + step / 2 + half, y + 29]], '#dc9a58', 3)
      } else if (chosen) {
        rect(left + 2, y, step - 4, 30, 15, '#d5e7ce', '#89a481', 1)
      }
      const color = secondary ? '#935426' : '#3e5d40'
      label(name, left + step / 2, y + 15, 13, chosen ? color : '#776255', 'center', chosen, step - 8)
      zone(left, y - 4, step, 38, () => select(key))
    })
  }

  // 商店与仓库共用 390 逻辑宽度下的卡片规范，见 docs/shop-ui.md。
  const shelf = {
    left: 43, width: 304, gap: 8, radius: 14,
    cardHeight: 136, compactBelow: 90, actionHeight: 28,
    nameSize: 13, captionSize: 12,
    normal: { fill: '#fff9ef', edge: '#e4cfb6', text: ink },
    selected: { fill: '#fff0d4', edge: '#cf8437', text: '#8a491c' },
    owned: { fill: '#f0f5e9', edge: '#c1d2b8', text: '#456046' },
    locked: { fill: '#f5eee5', edge: '#e3d7c8', text: '#806d5b' }
  }

  function shelfCard(mid, y, width, h, item, selected = false) {
    let palette = shelf.normal
    if (selected) palette = shelf.selected
    else if (item.active || (item.status && !item.styles)) palette = shelf.owned
    else if (item.blocked) palette = shelf.locked
    rect(mid - width / 2, y, width, h, shelf.radius, palette.fill, palette.edge, selected ? 2 : 1)
    return palette.text
  }

  function shelfLayout(count, start, end, columns, topCenter) {
    const rows = Math.ceil(count / columns)
    const { gap, width, cardHeight } = shelf
    const available = end - start - (rows - 1) * gap
    const h = Math.min(cardHeight, Math.floor(available / rows))
    const w = (width - gap * (columns - 1)) / columns
    return {
      top: topCenter ? start : start + Math.floor((available - h * rows) / 2),
      w, h,
      centerX(slot) {
        const column = slot % columns
        const rowSize = topCenter ? Math.min(columns, count - slot + column) : columns
        return shelf.left + width / 2 + (column - (rowSize - 1) / 2) * (w + gap)
      }
    }
  }

  function shopTabs(y, tabs, active, select, main = false) {
    panelTabs(shelf.left, y, shelf.width, tabs, active, key => {
      if (key !== active && modal === 'shop') shopIndex = 0
      select(key)
    }, !main)
  }

  function shopClock(minute) {
    return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  }

  function shopArt(kind, id, x, y, size, style) {
    if (kind === 'dish') return drawDishArt(id, x, y, size)
    if (kind === 'rats') return portrait(profiles[id].coatIndex, x, y, size * 0.44)
    if (kind === 'snack') return drawSnackArt(id, x, y, size)
    if (kind === 'ingredient') return drawIngredientArt(id, x, y, size)
    if (kind === 'pack') return icon(data.economy.foodPacks[id].icon, x, y, size)
    const { crop } = model.pieces[id]
    if (crop) {
      const scale = Math.min(size * 1.24 / crop[2], size / crop[3])
      return sprite(id, x, y + crop[3] * scale / 2, crop[2] * scale)
    }
    const offset = items[id].bowl || items[id].litter ? 0.32 : 0.39
    sprite(id, x, y + size * offset, size, undefined, style)
  }

  function shopItem(kind, id, style) {
    if (kind === 'container') {
      const offer = model.containerOffer(state, id, style)
      return { ...items[id], ...offer, status: offer.active ? '使用中' : offer.owned ? '已拥有' : '' }
    }
    if (kind === 'rats') {
      const profile = profiles[id]
      const pet = state.rats.find(rat => rat.starter === id)
      return { ...profile, pet, price: model.adoptionPrice(state), status: pet ? '照顾中' : '',
        blocked: !pet && state.rats.length >= data.sim.maxRats ? '家庭已满' : '' }
    }
    if (kind === 'pack') return data.economy.foodPacks[id]
    if (kind === 'ingredient') return data.ingredients[id]
    if (kind === 'snack') return data.snacks[id]
    const item = items[id]
    const owned = id in state.owned
    const room = model.furnitureRoom(id)
    let blocked = ''
    if (room >= state.unlocked) blocked = '需解锁' + rooms[room].name
    else if (!model.onSale(state, id)) blocked = '游戏 ' + shopClock(item.sale.start) + ' 开售'
    const status = owned ? (state.storedFurniture[id] ? '已入库' : '已拥有') : ''
    return { ...item, status, blocked: owned ? '' : blocked }
  }

  function warehouseCard(kind, id, item, index, y, cardHeight) {
    const width = (shelf.width - 2 * shelf.gap) / 3
    const mid = shelf.left + width / 2 + index % 3 * (width + shelf.gap)
    const cy = y + Math.floor(index / 3) * (cardHeight + shelf.gap)
    const color = shelfCard(mid, cy, width, cardHeight, item)
    shopArt(kind, id, mid, cy + (cardHeight - 43) / 2, cardHeight - 54, item.style)
    label(item.name, mid, cy + cardHeight - 36, shelf.nameSize, color, 'center', true, width - 8)
    return { mid, cy }
  }

  function shopDetail(kind, id, item) {
    if (item.bowl) return item.capacity + ' 份 · ' + item.seats + ' 座 · 两盆靠近成聚餐角'
    if (item.litter) return '可装 ' + item.capacity + ' 颗便便'
    if (item.beds) return '可睡 ' + item.beds + ' 只'
    if (item.sale) {
      const { start, end } = item.sale
      const hours = '游戏 ' + shopClock(start) + '–' + (end < start ? '次日 ' : '') + shopClock(end)
      return id === 'lamp' ? hours + ' · 安睡角' : hours
    }
    if (kind === 'pack') return '每袋 ' + item.amount + ' 份'
    if (kind === 'rats') return item.coat + ' · ' + item.trait
    if (kind === 'ingredient') return item.tags.join(' · ')
    if (kind === 'snack') return '心情 +' + item.love + ' · 饱食 +' + item.food
    if (id === 'cardboardBox') return '可用 ' + item.durability + ' 次 · 靠近球成游戏角'
    if (item.repeatable) return '可用 ' + item.durability + ' 次'
    if (kind === 'toy') {
      const bonus = data.furniture[id].playBonus
      return '心情 +' + bonus.love + ' · 健康 +' + bonus.health
    }
    return furnitureDescription(kind, id, item)[0]
  }

  // 说明区独占底部空间，切换商品只更新内容。
  function shopPreview(y, kind, id, item) {
    rect(shelf.left, y, shelf.width, 84, 16, '#f3ebdc')
    oval(85, y + 42, 33, 33, '#fffaf0')
    shopArt(kind, id, 85, y + 42, item.styles ? 54 : 49, item.style)
    label(item.name, 130, y + 29, 17, ink, 'left', true, 208)
    label(shopDetail(kind, id, item), 130, y + 56, 15, '#43694c', 'left', false, 208)
  }

  function currencyName(item) {
    return item.currency === 'happyPoop' ? '开心便便' : '硬币'
  }

  // 图标和金额作为一组居中，数字位数变化时保持图文间距。
  function moneyLabel(currency, value, mid, y, width, size, color) {
    const rare = currency === 'happyPoop'
    const text = String(value)
    ctx.font = labelFont(size, true)
    const metrics = ctx.measureText && ctx.measureText(text)
    const measured = metrics && metrics.width || text.length * size * 0.6
    const iconWidth = size + 1
    const gap = 3
    const textWidth = Math.min(measured, width - iconWidth - gap)
    const left = mid - (iconWidth + gap + textWidth) / 2
    icon(rare ? 6 : 'coins', left + iconWidth / 2, y - (rare ? 2 : 1), iconWidth * (rare ? 1.65 : 1.25))
    label(text, left + iconWidth + gap, y, size, color, 'left', true, textWidth)
  }

  function priceButton(mid, y, width, height, verb, currency, cost, affordable) {
    const rare = currency === 'happyPoop'
    const fill = rare ? '#efdafa' : '#ffda8c'
    const base = rare ? '#bd8ec4' : '#d79c4d'
    const color = affordable ? (rare ? '#6f4078' : '#71421d') : '#846e5e'
    const left = mid - width / 2
    const priceWidth = Math.min(64, Math.round(width * 0.55))
    const priceX = left + width - 3 - priceWidth
    const size = width < 100 ? 13 : 15
    raised(left, y - height / 2, width, height, height / 2, affordable ? fill : '#efe6da', affordable ? base : '#cdbfb0')
    label(verb, (left + 3 + priceX) / 2, y, size - 1, color)
    rect(priceX, y - height / 2 + 3, priceWidth, height - 6, height / 2 - 3, '#ffffffa6')
    moneyLabel(currency, cost, priceX + priceWidth / 2, y, priceWidth - 6, size, color)
  }

  function shopAction(kind, id, item, mid, y, width, index) {
    const half = shelf.actionHeight / 2
    const container = kind === 'container'
    const swap = container && item.owned && !item.active
    const free = container && !item.owned && !item.price && !item.blocked
    const note = item.pet ? '去照顾' : swap ? '免费换用' : free ? '免费领取' : item.status || item.blocked
    const action = item.pet ? () => focusRat(item.pet.id)
      : container ? () => chooseContainer(id, item.style)
      : kind === 'snack' || kind === 'ingredient' ? () => { purchase = { kind, id, qty: 1 } }
      : () => shopPurchase(kind, id, 1)
    const left = mid - width / 2
    if (note && !item.pet && !swap && !free) {
      const bg = item.status ? '#dfecd6' : '#eee1d2'
      rect(left, y - half, width, shelf.actionHeight, half, bg)
      label(note, mid, y, shelf.captionSize, item.status ? '#456046' : '#805d42', 'center', true, width - 6)
      return
    }
    if (note) {
      raised(left, y - half, width, shelf.actionHeight, half, '#d4e9cd', '#8bad89')
      label(note, mid, y, 12.5, '#385f42')
    } else {
      const cost = item.price
      const rare = item.currency === 'happyPoop'
      const affordable = container ? item.affordable : model.canSpend(state, cost, kind === 'pack' ? 'pack' : id, item.currency)
      const verb = kind === 'rats' ? '领养' : container && item.placed ? '换购' : rare ? '兑换' : '购买'
      priceButton(mid, y, width, shelf.actionHeight, verb, item.currency, cost, affordable)
    }
    zone(left - 3, y - 18, width + 6, 38, () => {
      shopIndex = index
      action()
    })
  }

  function shopGrid(kind, ids, y, end, previewY, offset = 0) {
    if (!ids.length) return
    const columns = ids.length === 2 || ids.length === 4 ? 2 : 3
    const topCenter = shopCategory === 'food' || shopCategory === 'rats' ||
      (shopCategory === 'furniture' && furnitureTab === 'limited')
    const { top, w, h, centerX } = shelfLayout(ids.length, y, end, columns, topCenter)
    const artHeight = h - 58
    if (shopIndex < offset || shopIndex >= offset + ids.length) shopIndex = offset
    const selectedRow = Math.floor((shopIndex - offset) / columns)
    ids.forEach((entry, slot) => {
      const index = offset + slot
      const { id, style } = kind === 'container' ? entry : { id: entry }
      const item = shopItem(kind, id, style)
      const mid = centerX(slot)
      const row = Math.floor(slot / columns)
      const cy = top + row * (h + shelf.gap) + (purchase && row > selectedRow ? 96 : 0)
      const selected = index === shopIndex
      const base = cy + h
      const nameColor = shelfCard(mid, cy, w, h, item, selected)
      if (h < shelf.compactBelow) {
        const center = cy + (h - 38) / 2
        shopArt(kind, id, mid - 30, center, Math.min(31, h - 40), style)
        label(item.name, mid + 15, center, shelf.captionSize, nameColor, 'center', true, w - 38)
      } else {
        const artSize = Math.min(w - 20, artHeight * (item.styles ? 1.14 : 0.92))
        shopArt(kind, id, mid, cy + artHeight / 2 + 4, artSize, style)
        label(item.name, mid, base - 49, shelf.nameSize, nameColor, 'center', true, w - 8)
      }
      if (selected && !purchase) shopPreview(previewY, kind, id, item)
      const switchItem = purchase && !selected
      zone(mid - w / 2, cy, w, h, () => {
        shopIndex = index
        if (switchItem) purchase = { kind, id, qty: 1 }
      })
      shopAction(kind, id, item, mid, base - 21, Math.min(112, w - 14), index)
    })
    if (purchase) {
      quantityPicker(top + selectedRow * (h + shelf.gap) + h + 10, centerX(shopIndex - offset))
    }
  }

  function quantityPicker(y, mid) {
    const { kind, id, qty } = purchase
    const item = shopItem(kind, id)
    const currency = item.currency || 'coins'
    const balance = state[currency]
    const reserve = currency === 'coins' ? model.starterReserve(state) : 0
    const affordable = item.price ? Math.floor((balance - reserve) / item.price) : 9999
    const max = Math.max(1, Math.min(9999, affordable))
    const total = item.price * qty
    const valid = model.canSpend(state, total, id, currency)
    const edge = '#dba852'
    const fill = '#fff6e2'
    const track = y + 23
    const left = 107
    const width = 101
    const progress = max > 1 ? (qty - 1) / (max - 1) : 0
    const thumb = left + progress * width
    purchase.top = y
    rect(shelf.left, y + 3, shelf.width, 86, 16, '#80523e30')
    rect(shelf.left, y, shelf.width, 86, 16, fill, edge, 1.4)
    polygon([[mid - 10, y + 1], [mid, y - 8], [mid + 10, y + 1]], fill)
    line([[mid - 10, y], [mid, y - 8], [mid + 10, y]], edge, 1.4)
    zone(shelf.left, y, shelf.width, 86, () => {})

    for (const dir of [-1, 1]) {
      const x = dir < 0 ? 68 : 247
      const enabled = dir < 0 ? qty > 1 : qty < max
      oval(x, track, 16, 16, enabled ? '#ffda8c' : '#eee5d6')
      label(dir < 0 ? '−' : '+', x, track, 22, enabled ? '#784720' : '#ad9c88')
      if (enabled) zone(x - 21, track - 21, 42, 42, () => { purchase.qty += dir })
    }
    rect(left, track - 4, width, 8, 4, '#e7dbcb')
    if (progress > 0) rect(left, track - 4, thumb - left, 8, 4, '#92bc8d')
    oval(thumb, track + 1, 13, 13, max > 1 ? '#6e956b' : '#c2b6a6')
    oval(thumb, track, 11.5, 11.5, '#fffdf6')
    const paw = max > 1 ? '#7baa79' : '#c2b6a6'
    oval(thumb, track + 3, 5, 3.8, paw)
    for (const dx of [-5, 0, 5]) oval(thumb + dx, track - (dx ? 3 : 5), 1.9, 2.4, paw)
    rect(273, track - 15, 62, 30, 15, '#f4e5ce')
    label('最多', 304, track, 14, qty < max ? '#795034' : '#aa9480')
    if (max > 1) {
      zone(left - 16, track - 20, width + 32, 40, x => {
        const offset = Math.abs(x - thumb) <= 13 ? x - thumb : 0
        purchase.slide = px => {
          const ratio = Math.max(0, Math.min(1, (px - offset - left) / width))
          purchase.qty = 1 + Math.round(ratio * (max - 1))
        }
        purchase.slide(x)
      })
      zone(270, track - 20, 72, 40, () => { purchase.qty = max })
    }

    const cy = y + 63
    label(qty + ' 份', 57, cy, 16, ink, 'left', true, 63)
    const tip = valid ? '余 ' + (balance - total) : total > balance ? '差 ' + (total - balance) : '预留餐费'
    label(tip, 187, cy, 12, valid ? '#806554' : '#ad4535', 'right', false, 63)
    const verb = currency === 'coins' ? '确认购买' : '确认兑换'
    priceButton(267, cy, 138, 36, verb, currency, total, valid)
    if (valid) zone(197, cy - 22, 140, 44, () => {
      purchase = null
      shopPurchase(kind, id, qty)
    })
  }

  // 全家共用一份货架。房间自带的核心家具没有售价，共用的鼠窝只列一次。
  const furnitureIds = [...new Set(rooms.flatMap(room => room.furniture.slice(1)))]
  const shopFurniture = {
    regular: furnitureIds.filter(id => !items[id].sale && !items[id].styles && !items[id].beds),
    nest: furnitureIds.filter(id => items[id].beds),
    container: model.containerIds.flatMap(id => items[id].styles.map(({ style }) => ({ id, style }))),
    limited: furnitureIds.filter(id => items[id].sale).sort((a, b) => items[a].sale.start - items[b].sale.start)
  }

  // 新解锁的零食追加在末尾，保留已选商品的位置。
  const snackOrder = model.snackIds.slice().sort((a, b) => data.snacks[a].tier - data.snacks[b].tier)
  function shopSnacks() {
    return snackOrder.filter(id => data.snacks[id].tier <= state.unlockedSnackTier)
  }

  function showDebit(currency, before) {
    const cost = before - state[currency]
    if (cost > 0) shopDebits[currency] = { before, cost, start: now }
  }

  function balanceLabel(currency, x, y, size, color) {
    const debit = shopDebits[currency]
    if (debit) {
      const elapsed = now - debit.start
      if (elapsed >= 0 && elapsed < 1000 && state[currency] === debit.before - debit.cost) {
        const lift = 3 * Math.sin(Math.PI * Math.min(1, elapsed / 250))
        moneyLabel(currency, debit.before + ' − ' + debit.cost, x, y - lift, 76, size, '#ac442d')
        return
      }
      delete shopDebits[currency]
    }
    moneyLabel(currency, state[currency], x, y, 76, size, color)
  }

  function balancePill(currency, x, mid, compact = false) {
    const rare = currency === 'happyPoop'
    const radius = compact ? 11 : 13
    rect(x, mid - radius, 86, radius * 2, radius, rare ? '#f6e9f9' : '#ffedc7')
    balanceLabel(currency, x + 43, mid, compact ? 13 : 14, rare ? '#734778' : '#80512b')
  }

  function shop(y, h) {
    const tabsY = y + 86
    const gridY = tabsY + 81
    const previewY = y + h - 98
    const gridEnd = previewY - 12
    const footerY = gridEnd - 36
    const foodFooter = footerY + (purchase ? 96 : 0)
    balancePill('coins', 105, y + 64, true)
    balancePill('happyPoop', 199, y + 64, true)
    zone(105, y + 46, 180, 36, () => { modal = 'wallet' })
    shopTabs(tabsY, data.economy.shopTabs, shopCategory, key => { shopCategory = key }, true)
    if (shopCategory === 'furniture') {
      shopTabs(tabsY + 40, [{ key: 'regular', name: '常驻家具' }, { key: 'nest', name: '鼠窝' },
        { key: 'container', name: '食水与厕所' }, { key: 'limited', name: '限时家具' }],
        furnitureTab, key => { furnitureTab = key })
      const ids = shopFurniture[furnitureTab]
      if (!ids.length) {
        label('暂无商品', 195, (gridY + gridEnd) / 2, 15, '#806c61')
        return
      }
      const nest = furnitureTab === 'nest'
      const kind = furnitureTab === 'container' ? 'container' : 'furniture'
      shopGrid(kind, ids, gridY, nest ? footerY - 12 : gridEnd, previewY)
      if (nest) {
        button(128, footerY, 134, '去仓库布置', () => {
          warehouseTab = 'furniture'
          warehousePage = 0
          warehouseBadge = false
          modal = 'warehouse'
        })
      }
      return
    }
    if (shopCategory === 'toy') {
      shopGrid('toy', data.economy.toyShopItems, tabsY + 45, gridEnd, previewY)
      return
    }
    if (shopCategory === 'rats') {
      shopGrid('rats', profiles.map((_, i) => i), tabsY + 45, gridEnd, previewY)
      return
    }
    const foodTabs = [{ key: 'pack', name: '主粮' }, { key: 'snack', name: '零食' }]
    if (model.isKitchenUnlocked(state)) foodTabs.push({ key: 'ingredient', name: '食材' })
    else if (shopFoodSub === 'ingredient') shopFoodSub = 'pack'
    shopTabs(tabsY + 40, foodTabs, shopFoodSub, key => { shopFoodSub = key })
    if (shopFoodSub === 'pack') {
      shopGrid('pack', data.economy.foodPacks.map((_, i) => i), gridY, gridEnd, previewY)
    } else if (shopFoodSub === 'ingredient') {
      shopGrid('ingredient', model.ingredientIds, gridY, footerY - 9, previewY)
      button(119, foodFooter, 152, '去厨房烹饪', openStove)
    } else {
      const ids = shopSnacks()
      const pageSize = 9
      const offset = Math.floor(shopIndex / pageSize) * pageSize
      const visible = ids.slice(offset, offset + pageSize)
      shopGrid('snack', visible, gridY, ids.length > pageSize ? footerY - 9 : gridEnd, previewY, offset)
      if (ids.length > pageSize) label((offset / pageSize + 1) + ' / ' + Math.ceil(ids.length / pageSize), 195, foodFooter + 18, 14)
      if (offset > 0) button(43, foodFooter, 70, '上一页', () => { shopIndex = offset - pageSize })
      if (offset + pageSize < ids.length) button(277, foodFooter, 70, '下一页', () => { shopIndex = offset + pageSize })
    }
  }

  function furnitureDescription(kind, id, item) {
    if (item.beds) return ['供鼠鼠钻进窝里休息', '可睡 ' + item.beds + ' 只']
    if (kind === 'toy') return ['供鼠鼠追逐玩耍，增加心情和健康']
    if (model.interactions[id]) return [model.interactions[id].hint]
    if (id === 'stove') return ['在厨房研发食谱、烹饪鲜食']
    if (item.tags.includes('rest')) return ['供鼠鼠跳上去小睡', '可睡 1 只']
    return [item.tags.includes('cover') ? '供鼠鼠探索和躲藏' : '装饰房间，供鼠鼠探索']
  }

  function shopPurchase(kind, id, qty) {
    // 点击前已推进游戏时钟，再读一次开售状态，防止跨过停售时间。
    const item = shopItem(kind, id)
    if (item.blocked || item.status) return
    const currency = item.currency || 'coins'
    const before = state[currency]
    const missing = item.price * qty - before
    if (missing > 0) return toast('还差 ' + missing + ' ' + currencyName(item))
    if (!model.canSpend(state, item.price * qty, kind === 'pack' ? 'pack' : id, item.currency)) {
      return toast('已预留开饭钱，请先到「投喂」备好食水')
    }
    if (kind === 'rats') {
      if (!model.adopt(state, id)) return toast('暂时无法领养')
      modal = null
      reaction = null
    } else if (kind === 'pack') {
      if (!model.buyFood(state, item.amount)) return toast('暂时无法购买')
    } else {
      let bought
      if (kind === 'snack') bought = model.buySnack(state, id, qty)
      else if (kind === 'ingredient') bought = model.buyIngredient(state, id, qty)
      else bought = model.buyToStorage(state, id)
      if (!bought) return toast('暂时无法购买')
      warehouseBadge = true
    }
    showDebit(currency, before)
  }

  function containerShop() {
    shopCategory = 'furniture'
    furnitureTab = 'container'
    modal = 'shop'
  }

  function chooseContainer(id, style) {
    const offer = model.containerOffer(state, id, style)
    if (offer.blocked) return toast(offer.blocked)
    if (!offer.affordable) return toast(state.coins < offer.price ? '硬币还不够' : '请先备齐第一餐')
    const before = state.coins
    if (!model.buyContainer(state, id, now, style)) return toast('请长按家具，挪出空位')
    showDebit('coins', before)
  }

  function bowlPanel(y, id) {
    const { bowl: kind } = items[id]
    const food = kind === 'food'
    const bowl = state.bowls[kind]
    const capacity = model.bowlCapacity(state, kind)
    const { seats, familyLimit: limit } = model.containerStyle(state, id)
    const crowded = state.rats.length > limit
    rect(43, y + 64, 304, 82, 15, '#f5ede4', '#d6bdb0', 1.3)
    sprite(id, 87, y + 125, 64)
    label('剩余 ' + bowl.amount + ' / ' + capacity, 136, y + 83, 16, ink, 'left')
    meter(136, y + 100, 186, Math.min(1, bowl.amount / capacity), food ? '#edb37a' : '#83bdd6')
    label('同时使用 ' + seats + ' 只  ·  建议养 ' + limit + ' 只以内', 136, y + 127, 12.5,
      crowded ? '#ad4436' : '#547258', 'left', true, 197)
    label(food ? '库存 ' + state.foodStock + ' 份主粮' : '清水免费', 51, y + 168, 14, ink, 'left')
    label('硬币 ' + state.coins, 338, y + 168, 14, ink, 'right')
    const full = bowl.amount >= capacity
    const plan = food && model.foodRefillPlan(state)
    const refill = full ? '已加满' : food ? (plan ? '用库存添粮' : '用库存添满') : '加满清水'
    const useStock = !full && (!food || state.foodStock > 0)
    const finish = result => {
      if (result.icon !== undefined) modal = null
      toast(result.text)
    }
    button(47, y + 189, plan ? 122 : 296, refill,
      useStock ? () => finish(model.care(state, food ? 'addFood' : 'addWater', null, now)) : null, useStock)
    if (plan) {
      const affordable = state.coins - plan.cost >= model.starterReserve(state, plan.amount)
      button(178, y + 189, 165, '买粮补满 · ' + plan.cost + ' 枚',
        () => finish(model.buyAndRefill(state, plan.cost, now)), affordable)
    }
    button(47, y + 245, 296, '去商店挑选' + items[id].name, containerShop)
  }

  function litterPanel(y) {
    const litter = state.litter
    const capacity = model.litterCapacity(state)
    const count = model.litterCount(state)
    const full = count >= capacity
    rect(43, y + 64, 304, 82, 15, '#f5ede4', '#d6bdb0', 1.3)
    sprite('litterBox', 87, y + 123, 62)
    label('便便 ' + count + ' / ' + capacity, 136, y + 83, 16, ink, 'left')
    meter(136, y + 100, 186, Math.min(1, count / capacity), full ? '#dd6241' : '#8cb88a')
    label('金色 ' + litter.rewards + ' · 普通 ' + litter.dirt, 136, y + 127, 12, '#547258', 'left')
    const coinBonus = litter.rewards * data.sim.rewardCoins
    const tipText = full
      ? '已满，鼠鼠会到处乱拉哦！'
      : coinBonus > 0 ? '可领硬币 +' + coinBonus : '鼠鼠会自觉来这里上厕所'
    label(tipText, 51, y + 169, 13.5, full ? '#b53c29' : ink, 'left')
    const bonus = Math.floor((state.goldProgress + litter.rewards) / model.goldPerHappyPoop)
    label(bonus ? '开心便便 +' + bonus : '硬币 ' + state.coins, 338, y + 169, 14, ink, 'right')
    const collectLabel = count === 0 ? '暂无便便' : (coinBonus > 0 ? '收集 (+' + coinBonus + ' 硬币)' : '收集')
    button(49, y + 191, 174, collectLabel, () => {
      const result = collectReward('collectLitter', null)
      if (result.cleaned) cleanCheers = { room: state.room, end: now + 1400 }
      if (result.collected) modal = null
      if (!result.popup) toast(result.text)
    }, count > 0)
    button(234, y + 191, 107, '去商店选购', containerShop)
  }

  function roomList(y) {
    const alerts = model.roomAlerts(state)
    rooms.forEach((room, index) => {
      const row = y + 72 + index * 89
      const locked = index >= state.unlocked
      const info = alerts[index]
      rect(43, row, 304, 79, 15, '#f3ede4')
      const image = images[room.image]
      ctx.drawImage(image, 50, 176, 1148, 920, 53, row + 10, 74, 59)
      label(room.name, 172, row + 24, 17)
      const countInRoom = locked ? 0 : model.ratsInRoom(state, index).length
      const roomNote = locked ? '未解锁' : (countInRoom ? countInRoom + ' 只鼠鼠在这里' : '暂无鼠鼠')
      label(roomNote, 172, row + 46, 11, countInRoom ? '#547258' : '#8a7366', 'center', false)
      if (!locked && info) {
        const tags = []
        if (info.dirtyAlert) tags.push('地板脏了')
        else if (info.litterFull) tags.push('厕所满了')
        if (info.totalRewards > 0) tags.push('硬币×' + info.totalRewards * data.sim.rewardCoins)
        if (info.emptyFood) tags.push('食盆空')
        if (info.emptyWater) tags.push('水盆空')
        if (tags.length) {
          const urgent = info.needsAttention
          label(tags.slice(0, 2).join(' · '), 172, row + 64, 10.5, urgent ? '#b53c29' : '#945529', 'center', false)
        }
      }
      if (index === state.room) {
        button(216, row + 20, 117, '更换主题', () => {
          previewTheme = state.floors[index].theme || 'original'
          modal = 'themes'
        })
      } else {
        button(216, row + 20, 117, locked ? '解锁 ' + room.price : '前往', () => switchRoom(index))
      }
    })
    label(saved ? '本地自动存档 · 成长按现实时间累计' : '设备存储不可用，本次进度无法保存', 195, y + 355, 13)
    if (platform.cloud) {
      bookButton(46, y + 378, 142, '备份到微信云端', () => platform.cloud('save', state))
      bookButton(202, y + 378, 142, '恢复云存档', () => platform.cloud('load', state))
    }
  }

  function offlineLimits() {
    const hours = seconds => Math.round(seconds / 360) / 10
    return '离线成长最多 ' + hours(data.sim.maxOfflineGrowthSeconds) + ' 小时 · 照顾与收益最多 ' + hours(data.sim.maxOfflineSeconds) + ' 小时'
  }

  function welcomeBackPanel(y) {
    const summary = returnSummary || {}
    const mins = summary.awayMinutes || Math.max(1, Math.round((summary.seconds || 0) / 60))
    const awayText = mins >= 60
      ? Math.floor(mins / 60) + ' 小时' + (mins % 60 ? ' ' + (mins % 60) + ' 分钟' : '')
      : mins + ' 分钟'
    const pet = current()
    portrait(pet.coat, 195, y + 92, 30)
    label('离开 ' + awayText + '，鼠鼠们都很想你！', 195, y + 140, 14, '#775c50', 'center', false)
    rect(44, y + 158, 302, 134, 17, '#fff4e3', '#e5c3a2')
    const rows = []
    if (summary.lifeCoins > 0) {
      rows.push({ icon: 'coins', text: '离线硬币 +' + summary.lifeCoins + '（已到账）', color: '#547258' })
    }
    if (summary.totalPendingCoins > 0) {
      const extra = summary.newCoins > 0 ? '（本次新产 +' + summary.newCoins + '）' : ''
      rows.push({ icon: 'coins', text: '待收硬币 +' + summary.totalPendingCoins + extra, color: '#8f521f' })
    } else {
      rows.push({ icon: 6, text: '鼠鼠们睡得很香，快去摸摸它们吧', color: '#775c50' })
    }
    if (summary.mealsEaten > 0) {
      rows.push({ icon: 0, text: '自觉干饭 ' + summary.mealsEaten + ' 份主粮', color: '#547258' })
    }
    if (summary.grew && summary.grew.length) {
      rows.push({ icon: 7, text: growthNotice(summary.grew), color: '#a04d46' })
    }
    if (summary.depletedProps > 0) {
      rows.push({ icon: 3, text: '啃完了 ' + summary.depletedProps + ' 件磨牙道具', color: '#85654e' })
    }
    if (rows.length < 2) {
      rows.push({ icon: 7, text: '离线期间已开启低代谢与整洁保护', color: '#547258' })
    }
    const visible = rows.slice(0, 5)
    const step = 114 / visible.length
    visible.forEach((row, idx) => {
      const ry = y + 168 + (idx + 0.5) * step
      icon(row.icon, 68, ry, 23)
      label(row.text, 88, ry, 12.5, row.color, 'left', false, 244)
    })
    if (summary.totalPendingRewards > 0) {
      raised(46, y + 308, 114, 38, 16, '#f6e4cf')
      label('先看看', 103, y + 327, 14)
      zone(46, y + 304, 114, 46, () => { modal = null; returnSummary = null })
      button(172, y + 308, 172, '去收硬币', () => {
        const litterRoom = model.sharedRoom(state, 'litterBox')
        const hasLitterRewards = litterRoom >= 0 && state.litter && state.litter.rewards > 0
        modal = null
        returnSummary = null
        if (hasLitterRewards) {
          if (state.room !== litterRoom) switchRoom(litterRoom)
          modal = 'litterBox'
          return
        }
        const alerts = model.roomAlerts(state)
        const best = alerts.filter(Boolean).sort((a, b) => b.floorRewards - a.floorRewards)[0]
        if (best && best.floorRewards > 0 && best.room !== state.room) switchRoom(best.room)
      })
    } else {
      button(96, y + 308, 198, '回到小家', () => { modal = null; returnSummary = null })
    }
    label(offlineLimits(), 195, y + 368, 11.5, '#806a5e', 'center', false)
  }

  function unlock(y) {
    const room = rooms[targetRoom]
    ctx.drawImage(images[room.image], 0, 155, 1248, 1024, 78, y + 67, 234, 192)
    if (targetRoom > state.unlocked) {
      label('先去解锁' + rooms[state.unlocked].name + '吧', 195, y + 285, 16)
      button(117, y + 311, 156, '查看房间', () => { modal = 'rooms' })
      return
    }
    icon('coins', 102, y + 283, 28)
    label('需 ' + room.price + ' 硬币，拥有 ' + state.coins, 220, y + 284, 16, ink, 'center', true, 200)
    const enough = model.canSpend(state, room.price)
    const short = room.price + model.starterReserve(state) - state.coins
    button(96, y + 311, 198, enough ? '解锁并前往' : '再攒 ' + short + ' 枚', () => {
      if (!enough) {
        modal = null
        toast(model.starterReserve(state) ? '已预留开饭钱，请先备齐食水' : '照顾鼠鼠，收集硬币吧！')
      } else if (model.enter(state, targetRoom)) {
        switchRoom(targetRoom)
        toast('欢迎来到' + room.name + '！')
      }
    }, enough)
  }

  function focusRat(ratId) {
    const index = state.rats.findIndex(pet => pet.id === ratId)
    if (index < 0) return
    const pet = state.rats[index]
    const targetIdx = model.petRoom(state, pet)
    state.active = index
    if (targetIdx !== state.room) {
      switchRoom(targetIdx)
    } else {
      modal = null
      reaction = null
    }
    toast('正在' + rooms[targetIdx].name + '照顾 · ' + pet.name)
  }

  function rosterOverview(pet, y) {
    const rats = state.rats
    const index = rats.indexOf(pet)
    const alerts = rats.filter(needsAttention)
    const info = model.ratStatusInfo(state, index, now)
    const need = priorityStats.find(stat => model.needsCare(pet, stat.key))
    const room = rooms[model.petRoom(state, pet)].name
    zone(33, y, 324, 394, () => {})
    raised(33, y, 324, 394, 27)
    label('回忆录', 82, y + 28, 14, '#805e48')
    if (state.journal.unread) badge(109, y + 20)
    zone(44, y + 6, 76, 44, openJournal)
    closeButton(328, y + 28)
    if (rats.length > 1) {
      if (alerts.length) {
        label(alerts.length + ' 只待照顾 ›', 195, y + 28, 13, '#ad4535')
        zone(141, y + 6, 108, 44, () => previewRat(alerts[(alerts.indexOf(pet) + 1) % alerts.length]))
      } else label((index + 1) + ' / ' + rats.length, 195, y + 28, 13, '#876e5e')
      for (const dir of [-1, 1]) {
        const x = 195 + dir * 117
        const cy = y + 111
        line([[x - 3 * dir, cy - 8], [x + 5 * dir, cy], [x - 3 * dir, cy + 8]], '#977860', 2.8)
        zone(x - 27, cy - 33, 54, 66, () => previewRat(rats[(index + dir + rats.length) % rats.length]))
      }
    }

    oval(195, y + 102, 55, 55, '#ffebc2')
    oval(195, y + 151, 49, 6, '#b67f4836')
    const frame = animationFrame(info.sleeping ? art.clips.sleep : art.clips.stand, pet.coat, now)
    const size = Math.min(96, 119 * frame.crop[3] / frame.crop[2])
    rat(frame, 195, y + 151, size, true, 1 + 0.016 * Math.sin(now / 480), 0, pet.accessory)
    label(pet.name, 195, y + 179, 23, '#583f36')
    label(room + ' · ' + (need ? need.alertLabel : info.shortLabel), 195, y + 204, 13,
      need ? '#ad4535' : '#826957', 'center', false)

    stats.forEach(([key, name, pic, color], i) => {
      const x = 58 + (i % 2) * 149
      const cy = y + 239 + Math.floor(i / 2) * 52
      const danger = model.needsCare(pet, key)
      const text = danger ? '#ac4031' : ink
      icon(pic, x + 10, cy, pic === -1 ? 20 : 28)
      label(key === 'love' ? name + ' ›' : name, x + 29, cy, 14, text, 'left', false)
      if (key === 'love') zone(x - 5, cy - 18, 136, 45, () => { modal = 'feelings' })
      label(Math.round(pet[key]), x + 125, cy, 16, text, 'right')
      rect(x, cy + 15, 125, 7, 4, '#ede6da')
      if (pet[key] > 0) rect(x, cy + 15, 125 * pet[key] / 100, 7, 4, danger ? '#e57661' : color)
    })
    rect(55, y + 335, 87, 40, 20, '#f3e8d9')
    label('档案', 99, y + 355, 15)
    zone(53, y + 332, 91, 46, () => { rosterTab = 'profile' })
    rect(153, y + 335, 182, 40, 20, '#b6dabe')
    label(pet === current() ? '继续照顾' : '切换照顾', 244, y + 355, 16, '#304f3b')
    zone(151, y + 332, 186, 46, () => focusRat(pet.id))
  }

  function renamePet(pet) {
    const apply = name => {
      if (name === null) return
      if (!model.renameRat(state, state.rats.indexOf(pet), name)) return toast('名字不能为空哦')
      persist()
      toast('以后就叫' + pet.name + '啦！')
    }
    if (typeof wx !== 'undefined' && wx.showModal) {
      wx.showModal({
        title: '给鼠鼠取名', editable: true, content: pet.name, placeholderText: '最多 6 个字',
        success: res => { if (res.confirm) apply(res.content) },
        fail: () => toast('暂时无法编辑名字')
      })
    } else if (typeof window !== 'undefined') apply(window.prompt('给鼠鼠取名（最多 6 个字）', pet.name))
  }

  function infoRows(y, rows) {
    rows.forEach(([title, line1, line2], i) => {
      const row = y + 65 + i * 91
      rect(44, row, 302, 82, 15, i === 1 ? '#eaf1df' : '#fff0da')
      label(title, 59, row + 19, 15, i === 1 ? '#456445' : '#945346', 'left', true, 272)
      label(line1, 59, row + 43, 13, ink, 'left', false, 272)
      label(line2, 59, row + 64, 12, '#775c50', 'left', false, 272)
    })
  }

  function clockPanel(y) {
    const clock = model.timeInfo(state)
    const minutes = 24 / data.sim.gameMinutesPerRealSecond
    infoRows(y, [
      ['游戏时间 · 第 ' + clock.day + ' 天 ' + clock.formatted, '控制昼夜、作息和限时家具的开售。', '在线时，现实 ' + minutes + ' 分钟走完一个游戏日。'],
      ['北京时间 · 每天零点', '小目标更新，羁绊的每日额度重置。', '习惯每天记一次，手喂只看当天第一口。'],
      ['现实时间 · 慢慢长大', '成长、陪伴纪念日和冷却按现实时间算。', offlineLimits()]
    ])
    bookButton(120, y + 345, 150, '回到小家', () => { modal = null }, true)
  }

  function feelingsPanel(y) {
    const pet = state.rats.find(p => p.id === selectedRatId) || current()
    const best = model.friendList(state, pet)[0]
    infoRows(y, [
      ['心情 · ' + Math.round(pet.love) + ' / 100', pet.name + '现在开不开心，随照顾状态变化。', '摸摸、投喂能让它开心，饥渴会影响心情。'],
      ['羁绊 · ' + model.bondStage(pet) + '  ' + pet.bond, '它对你的信任，靠每天的陪伴慢慢积累。', '每天零点刷新可得额度，已攒的羁绊会保留。'],
      ['伙伴亲密度 · 两只鼠鼠之间的感情', best ? '和' + best.pet.name + ' · ' + best.stage.name + '  ' + best.points + ' 点' : '领养第二只鼠鼠后，就能一起交朋友了。', '同餐、互相理毛和贴贴睡都会让它们更亲近。']
    ])
    bookButton(47, y + 345, 143, '看我的羁绊', () => { rosterTab = 'profile'; modal = 'bond' }, true)
    bookButton(200, y + 345, 143, '看伙伴关系', () => { rosterTab = 'friends'; modal = 'roster' }, true)
  }

  function bondPanel(y) {
    const pet = state.rats.find(p => p.id === selectedRatId) || current()
    const progress = model.bondProgress(pet)
    const next = progress.next
    rect(44, y + 62, 302, 116, 18, '#fff0da', '#edd8b9')
    portrait(pet.coat, 83, y + 101, 28)
    label(pet.name + ' · ' + model.bondStage(pet), 121, y + 87, 16, ink, 'left', true, 210)
    label(model.bondBonus(pet).label, 121, y + 114, 13, '#875746', 'left', false, 210)
    meter(60, y + 136, 270, next ? pet.bond / next.minBond : 1, '#e88f86')
    label('羁绊 ' + pet.bond, 60, y + 160, 12.5, '#934f48', 'left')
    const target = next ? '再攒 ' + (next.minBond - pet.bond) + ' 点到「' + next.name + '」' : '已达最高阶段'
    label(target, 330, y + 160, 12.5, '#934f48', 'right')

    label('今日羁绊 · 它对你的信任', 52, y + 204, 15, ink, 'left')
    label(progress.earned + ' / ' + progress.limit, 336, y + 204, 15, '#934f48', 'right')
    const notes = {
      pet: ['摸摸', '轻摸或陪它玩躲猫猫'],
      feed: ['投喂', '喂零食、鲜食或拼盘'],
      wish: ['圆梦', '帮它实现心愿'],
      life: ['生活发现', '新行为、玩具或伙伴互动']
    }
    progress.rows.forEach(({ source, earned, limit }, i) => {
      const cy = y + 240 + i * 39
      const full = earned >= limit
      const [name, hint] = notes[source]
      rect(44, cy - 17, 302, 34, 11, full ? '#e5efdb' : '#f7ecdc')
      label(name, 54, cy, 13, full ? '#4e7249' : ink, 'left')
      label(hint, 118, cy, 12, '#775c50', 'left', false, 157)
      label(earned + ' / ' + limit, 334, cy, 13, full ? '#4e7249' : '#965641', 'right')
    })
    label('每天北京时间 0 点刷新 · 每只鼠鼠单独计算', 195, y + 399, 12, '#785f54', 'center', false)
    button(52, y + 424, 286, '返回档案', () => { modal = 'roster' })
  }

  function dressPanel(y) {
    const pet = state.rats.find(p => p.id === selectedRatId) || current()
    const unlocked = model.canDress(pet)
    const coat = data.coats[pet.coat] || data.coats[0]
    const generation = pet.generation > 0 ? ' · 第' + (pet.generation + 1) + '代' : ''
    label(pet.name + ' · ' + coat.name + ' · ' + model.stage(pet) + generation, 195, y + 78, 16, ink, 'center', true, 288)
    label(growthHint(pet) || '已成年', 195, y + 105, 14, '#806554', 'center', false)
    label(unlocked ? '点选饰品即可佩戴' : '成年或达到最高羁绊解锁饰品', 195, y + 144, 13)
    Object.entries(model.accessories).forEach(([id, name], i) => {
      const x = 45 + (i % 2) * 155
      const row = y + 165 + Math.floor(i / 2) * 108
      const chosen = id === pet.accessory
      rect(x, row, 145, 99, 15, chosen ? '#e4efdb' : '#f8ecdb', chosen ? '#63845e' : '#dfcdb8')
      rat(animationFrame(art.clips.stand, pet.coat, 0), x + 76, row + 71, 55, false, 1, 0, id)
      label(name + (chosen ? ' · 当前' : ''), x + 72, row + 84, 12.5)
      zone(x, row, 145, 99, () => {
        if (model.dressRat(pet, id)) modal = 'roster'
        else toast('成年或成为灵魂鼠伴后就能佩戴啦')
      })
    })
  }

  function growthHint(pet) {
    const next = data.sim.stages.find(entry => entry.minAge > pet.age)
    if (!next) return ''
    const left = next.minAge - pet.age
    const hours = Math.ceil(left / 3600)
    const days = Math.floor(hours / 24)
    const duration = left < 3600 ? Math.ceil(left / 60) + '分钟'
      : (days ? days + '天' : '') + (hours % 24 ? hours % 24 + '小时' : '')
    return '距' + next.name + '约' + duration + '（现实）'
  }

  function rosterProfile(pet, y, h) {
    const info = model.ratStatusInfo(state, state.rats.indexOf(pet), now)
    const need = priorityStats.find(stat => model.needsCare(pet, stat.key))
    const room = rooms[model.petRoom(state, pet)].name
    const summary = model.behaviorSummary(pet)
    const frame = animationFrame(info.sleeping ? art.clips.sleep : art.clips.stand, pet.coat, now)
    const size = Math.min(82, 98 * frame.crop[3] / frame.crop[2])
    oval(96, y + 62, 48, 48, '#ffebc2')
    oval(96, y + 104, 40, 6, '#b67f4836')
    rat(frame, 96, y + 104, size, true, 1 + 0.016 * Math.sin(now / 480), 0, pet.accessory)
    zone(42, y + 8, 108, 108, () => toast(room + ' · ' + info.label + ' · 精力 ' + info.energy))

    const nameWidth = Math.min(139, Array.from(pet.name).length * 23)
    label(pet.name, 163, y + 36, 23, '#583f36', 'left', true, nameWidth)
    ctx.save()
    ctx.translate(163 + nameWidth + 17, y + 36)
    ctx.rotate(0.65)
    rect(-2.5, -8, 5, 12, 1, '#ec9876', '#80594d', 1)
    polygon([[-2.5, 4], [2.5, 4], [0, 8]], paper, '#80594d', 1)
    ctx.restore()
    zone(155, y + 14, nameWidth + 46, 44, () => renamePet(pet))
    label(model.stage(pet) + ' · ' + model.traitLabel(pet), 163, y + 65, 14, '#806554', 'left', false, 174)
    label(room + ' · ' + (need ? need.thought : info.shortLabel), 163, y + 90, 14,
      need ? '#ad4535' : '#527457', 'left', true, 178)

    const dressLabel = pet.accessory === 'none' ? '挑选饰品' : model.accessories[pet.accessory]
    const rows = [
      ['我们的羁绊', model.bondStage(pet), 'bond'],
      ['成长与装扮', model.canDress(pet) ? dressLabel : '查看成长', 'dress'],
      ['行为印记', '已发现 ' + summary.discoveredRare.length + ' / ' + summary.totalRare, 'marks']
    ]
    const rowH = 48
    const start = y + h - rows.length * rowH - 3
    rect(42, start, 306, rows.length * rowH, 17, '#f8efdf')
    rows.forEach(([title, value, page], i) => {
      const cy = start + (i + 0.5) * rowH
      if (i) line([[60, cy - rowH / 2], [330, cy - rowH / 2]], '#e7d7c4', 1)
      label(title, 60, cy, 15, ink, 'left')
      label(value, 306, cy, 14, '#806554', 'right', false)
      line([[322, cy - 5], [327, cy], [322, cy + 5]], '#99785c', 2)
      zone(42, cy - rowH / 2, 306, rowH, () => {
        rosterMark = null
        messageEnd = 0
        modal = page
      })
    })
  }

  function marksPanel(y) {
    const pet = state.rats.find(p => p.id === selectedRatId) || current()
    const summary = model.behaviorSummary(pet)
    label('稀有行为 ' + summary.discoveredRare.length + ' / ' + summary.totalRare +
      '    ·    性格行为 ' + summary.discoveredTraits.length, 195, y + 72, 14, '#806552')
    const selected = rosterMark || summary.rareList[0]
    summary.rareList.forEach((def, i) => {
      const unlocked = summary.discoveredRare.includes(def)
      const x = 81 + i * 76
      const chosen = def === selected
      rect(x - 35, y + 96, 70, 82, 12, chosen ? '#ffedc3' : '#f7f1e7', chosen ? '#d99a4b' : '#e4d6c5', chosen ? 2 : 1)
      const clip = art.clips[def.id]
      const frame = animationFrame(clip, pet.coat, clip.ms)
      const size = Math.min(53, 59 * frame.crop[3] / frame.crop[2])
      ctx.save()
      if (!unlocked) ctx.globalAlpha = 0.44
      rat(frame, x, y + 128 + size / 2, size, false)
      ctx.restore()
      label(unlocked ? def.name : '未发现', x, y + 163, 11.5, unlocked ? '#80542a' : '#846c59')
      zone(x - 36, y + 94, 72, 86, () => { rosterMark = def })
    })
    rect(46, y + 193, 298, 101, 15, '#f8efdf')
    label(selected.name, 62, y + 216, 16, ink, 'left')
    bookLines(selected.hint, 62, y + 245, 19, 2, 14)
    button(52, y + 312, 286, '返回档案', () => { modal = 'roster' })
  }

  function rosterDetails(pet, y, h) {
    const tabs = [
      { key: 'profile', name: '资料' },
      { key: 'tastes', name: '饮食喜好' },
      { key: 'friends', name: '伙伴关系' },
      { key: 'secrets', name: '小秘密' }
    ]
    panelTabs(31, y + 2, 328, tabs, rosterTab, key => {
      rosterTab = key
      messageEnd = 0
    })
    const body = y + 45
    const bodyH = h - 45
    if (rosterTab === 'friends') return rosterFriends(pet, body, bodyH)
    if (rosterTab === 'secrets') return secretPanel(pet, body, bodyH)
    if (rosterTab === 'tastes') rosterTastes(pet, body, bodyH)
    else rosterProfile(pet, body, bodyH)
    const caption = (pet === current() ? '继续照顾' : '切换到') + pet.name
    rosterButton(y + h + 12, caption, () => focusRat(pet.id))
  }

  function rosterButton(y, caption, action) {
    rect(46, y + 3, 298, 40, 20, '#78a387')
    rect(46, y, 298, 40, 20, '#b6dcb9', '#719779', 1.3)
    label(caption, 195, y + 20, 16, '#304f3b')
    line([[312, y + 15], [317, y + 20], [312, y + 25]], '#416c51', 2.2)
    zone(44, y - 3, 302, 47, action)
  }

  function secretPanel(pet, y, h) {
    const mem = pet.secret
    const room = state.floors[pet.room].secrets
    const tabs = [{ key: 'nest', name: '筑小窝' }, { key: 'stash', name: '藏零食' }, { key: 'habits', name: '习惯手记' }]
    panelTabs(46, y, 298, tabs, secretTab, key => { secretTab = key }, true)
    const body = y + 36
    const roomName = rooms[pet.room].name
    const footer = y + h + 12
    const heading = (text, color = ink) => label(text, 195, body + 12, 13, color, 'center', true, 293)
    const hint = text => label(text, 195, y + h - 13, 12, '#836353', 'center', false, 294)
    if (secretTab === 'nest') {
      const site = secrets.nestSite(state, pet, model.layoutFor(state, pet.room))
      const id = site || Object.keys(room.nests).find(id => room.nests[id].builders.includes(pet.id))
      const nest = room.nests[id]
      const built = nest ? nest.layers.length : 0
      const place = id ? roomName + ' · ' + model.pieceName(id) : '先在' + roomName + '放个纸箱窝吧'
      heading(place + (id ? '   ' + built + ' / ' + secrets.layers + ' 层' : ''))
      const preview = id && h >= 203
      const row = preview ? y + h - 65 : body + (h - 36) / 2
      if (preview) {
        const view = model.pieceView(id, 0)
        const width = Math.min(136, view.width, (h - 166) * (view.crop ? view.crop[2] / view.crop[3] : 1.3))
        const scale = width / view.width
        const foot = body + 24 + (row - 31 - body - 24 + width * (view.crop ? view.crop[3] / view.crop[2] : 0.76)) / 2
        oval(195, foot, width * 0.55, 5, '#86624720')
        sprite(id, 195, foot, width, view)
        if (nest) {
          const pad = secrets.nestPad(state, room, id, view)
          drawNest(nest, 195 + pad[0] * scale, foot - pad[1] * scale, scale * Math.min(1, view.width / 104))
        }
      }
      secrets.materials.forEach((mat, i) => {
        const x = 79 + i * 58
        const enabled = !!site && built + mem.materials.length < secrets.layers
        rect(x - 26, row - 25, 52, 51, 12, enabled ? '#ffefd3' : '#f2ece2', '#e0c5a1')
        drawCargo(mat, x, row - 8, 1.28)
        label(mat, x, row + 13, 11.5)
        zone(x - 26, row - 26, 52, 53, () => {
          if (!site) return toast('在房间里再放一个纸箱窝吧')
          if (!enabled) return toast('材料够啦，等它慢慢搬吧')
          if (secrets.provide(state, pet, mat)) toast('为' + pet.name + '放好了' + mat)
        })
      })
      const builders = nest && nest.builders.map(owner => state.rats.find(p => p.id === owner).name).join('、')
      hint(mem.materials.length ? '等着搬走 · ' + mem.materials.join('、') :
        built === secrets.layers ? builders + '的小窝 · 已完工' : '点选免费材料，好朋友也会一起搭窝')
    } else if (secretTab === 'stash') {
      const ids = model.snackIds.filter(id => !data.snacks[id].party && state.snacks[id])
      const cache = room.caches.find(c => c.petId === pet.id)
      const n = cache ? cache.items.length : 0
      heading(roomName + ' · 已藏 ' + n + ' / ' + secrets.capacity + '   待搬 ' + mem.snacks.length)
      const row = body + (h - 36) / 2
      if (h >= 210) {
        portrait(pet.coat, 195, (body + 12 + row) / 2, 19)
        const status = mem.snacks.length ? '篮子里有 ' + secrets.listFood(mem.snacks).join('、') : '零食会先放到篮子里，等它自己来取'
        label(status, 195, (row + y + h - 13) / 2, 12, ink, 'center', false, 288)
      }
      if (ids.length) {
        secretSnack = Math.min(secretSnack, ids.length - 1)
        const id = ids[secretSnack]
        drawSnackArt(id, 101, row, 37)
        label(secrets.foodName(id) + ' ×' + state.snacks[id], 163, row, 13, ink, 'center', true, 86)
        bookButton(210, row - 15, 78, '留一份', () => {
          if (state.guide && !state.guide.snack && id === 'sunflower' && state.snacks[id] === 1) return toast('最后一颗葵花籽留给鼠鼠手喂吧')
          if (n + mem.snacks.length >= secrets.capacity) return toast('先收回一些藏粮，或等它吃夜宵吧')
          if (secrets.provide(state, pet, id)) toast('已放进篮子，等' + pet.name + '来叼走')
          else toast('篮子满了，先等它搬走吧')
        }, true)
        for (const dir of [-1, 1]) {
          const x = dir > 0 ? 322 : 66
          label(dir > 0 ? '›' : '‹', x, row, 21, ids.length > 1 ? ink : '#d2bcaa')
          zone(x - 17, row - 22, 34, 44, () => { secretSnack = (secretSnack + dir + ids.length) % ids.length })
        }
      } else label('去商店买些零食，留给它慢慢藏', 195, row, 13)
      hint(n ? '长按并挪开家具找小金库，夜里它会去偷吃' : '食盆有余粮时，鼠鼠也会自己囤主粮')
      if (mem.snacks.length) {
        button(45, footer, 140, '收回待搬零食', () => { secrets.recall(state, pet); toast('已退回仓库') })
        button(196, footer, 142, '去' + roomName + '看看', () => focusRat(pet.id))
        return
      }
    } else {
      const keys = Object.keys(mem.notes).sort((a, b) => mem.notes[b].days - mem.notes[a].days)
      const rows = Math.max(2, Math.floor((h - 88) / 24))
      label('按北京时间记录 · 每天每项最多一次', 195, body + 11, 12, '#806a5e')
      const pages = Math.max(1, Math.ceil(keys.length / rows))
      habitPage = Math.min(habitPage, pages - 1)
      if (!keys.length) {
        label('还在观察' + pet.name + '的生活习惯…', 195, body + 43, 13)
        portrait(pet.coat, 195, body + (h - 36) / 2, Math.min(30, Math.max(12, (h - 100) / 3)))
      }
      keys.slice(habitPage * rows, (habitPage + 1) * rows).forEach((key, i) => {
        const cy = body + 37 + i * 24
        const note = mem.notes[key]
        const done = secrets.learned(pet, key)
        const days = !done && key === 'feed' && state.daily.day - note.day > 1 ? 0 : note.days
        label(secrets.habitText(pet, key), 55, cy, 13, done ? '#49714b' : ink, 'left', done, 221)
        label(done ? '已发现' : days + '/3 天', 331, cy, 12, done ? '#49714b' : '#a56b42', 'right')
      })
      if (pages > 1) bookPager(y + h - 12, habitPage, pages, page => { habitPage = page })
      else hint('连续三天在同一处首次手喂，它就会记住这里')
    }
    rosterButton(footer, '去' + roomName + '看' + pet.name, () => focusRat(pet.id))
  }

  function rosterFriends(pet, y, h) {
    const friends = model.friendList(state, pet)
    if (!friends.length) {
      portrait(pet.coat, 195, y + h * 0.29, 30)
      label('给' + pet.name + '找个玩伴吧', 195, y + h * 0.57, 16)
      label('一起吃饭、理毛和贴贴睡都能增进感情', 195, y + h * 0.75, 12, '#806a5e', 'center', false)
      rosterButton(y + h + 12, '去看看花枝鼠', () => {
        shopCategory = 'rats'
        modal = 'shop'
      })
      return
    }

    const page = Math.max(0, friends.findIndex(entry => entry.pet.id === partnerId))
    const friend = friends[page]
    const partner = friend.pet
    partnerId = partner.id
    const i = state.rats.indexOf(pet)
    const j = state.rats.indexOf(partner)
    const roomA = model.petRoom(state, pet)
    const roomB = model.petRoom(state, partner)
    const apart = roomA !== roomB
    const compact = h < 221
    const center = y + (compact ? 23 : 36)
    for (const [rat, x] of [[pet, 130], [partner, 260]]) {
      portrait(rat.coat, x, center, compact ? 19 : 25)
      label(rat.name, x, center + (compact ? 31 : 41), 13)
    }
    icon(7, 195, center - 5, 32)
    label(friend.stage.name, 195, center + 19, 12, '#a05052')
    if (friends.length > 1) {
      for (const dir of [-1, 1]) {
        const x = 195 + 129 * dir
        oval(x, center + 5, 15, 15, '#f6e7d8')
        label(dir < 0 ? '‹' : '›', x, center + 4, 21)
        zone(x - 21, center - 16, 42, 42, () => {
          partnerId = friends[(page + dir + friends.length) % friends.length].pet.id
        })
      }
      label((page + 1) + '/' + friends.length, 324, center + 33, 10.5, '#806a5e')
    }
    const bar = center + (compact ? 48 : 68)
    const goal = friend.next || friend.stage
    const favorite = friend.points > 0 && friend.points === friends[0].points
    label('伙伴亲密度 ' + friend.points + ' / ' + goal.minPoints, 55, bar, 12, '#8d4c50', 'left')
    const next = friend.next ? '下阶段 · ' + goal.name : '亲密度已满'
    label(next, 335, bar, 11.5, '#70594d', 'right')
    meter(55, bar + 11, 280, friend.points / goal.minPoints, '#e19996')
    const detail = bar + (compact ? 32 : 43)
    const counts = [ ['理毛', friend.social_groom], ['贴贴睡', friend.cuddle_pile], ['同餐', friend.meal], ['派对', friend.party] ]
    label(counts.map(([name, count]) => name + ' ' + (count || 0)).join('   ·   '), 195, detail, 12, ink, 'center', true, 294)
    const location = apart ? rooms[roomA].name + ' → ' + rooms[roomB].name : '一起在' + rooms[roomA].name
    const infoY = detail + (y + h - detail) * 0.35
    label((favorite ? '最亲的伙伴  ·  ' : '') + location, 195, infoY, 12, '#547258')

    function invite(x, w, caption, activity, reason) {
      button(x, y + h + 12, w, caption, () => {
        const result = model.inviteFriend(state, i, j, activity, now)
        if (!result.ok) return toast(result.text)
        state.active = i
        reaction = null
        feedTray = null
        if (result.room !== state.room) switchRoom(result.room)
        else modal = null
        toast(activity === 'visit' ? pet.name + '出发去找' + partner.name + '啦' : pet.name + '和' + partner.name + '要一起' + caption + '啦')
      }, !reason)
    }
    const statusY = detail + (y + h - detail) * 0.74
    if (apart) {
      const reason = model.socialStatus(state, i, j, 'visit', now)
      label(reason || '让' + pet.name + '去' + rooms[roomB].name + '串门', 195, statusY, 12, ink)
      invite(75, 240, '去找' + partner.name, 'visit', reason)
    } else {
      const groom = model.socialStatus(state, i, j, 'social_groom', now)
      const cuddle = model.socialStatus(state, i, j, 'cuddle_pile', now)
      if (groom && groom === cuddle) label(groom, 195, statusY, 12, '#9c5a46')
      else {
        const stages = data.sim.friendStages
        const remaining = stages[stages.length - 1].minPoints - friend.points
        const groomGain = Math.min(remaining, data.sim.friendGroom)
        const cuddleGain = Math.min(remaining, data.sim.friendCuddle)
        label(groom || (groomGain ? '亲密度 +' + groomGain : '帮忙梳毛'), 117, statusY, 11.5, ink, 'center', true, 144)
        label(cuddle || (cuddleGain ? '亲密度 +' + cuddleGain : '一起打盹'), 273, statusY, 11.5, ink, 'center', true, 144)
      }
      invite(44, 146, '理毛', 'social_groom', groom)
      invite(200, 146, '贴贴睡', 'cuddle_pile', cuddle)
    }
  }

  function rosterTastes(pet, y, h) {
    // 口味在出生时就已生成，档案只读取这只鼠鼠实际尝过的食物。
    const liked = []
    const disliked = []
    function collect(ids, tastes, items, drawFood) {
      for (const id of ids) {
        const taste = tastes[id]
        const item = items[id]
        if (taste === 'favorite' || taste === 'like') liked.push({ item, drawFood })
        else if (taste === 'dislike') disliked.push({ item, drawFood })
      }
    }
    collect(pet.snackDiscovered, pet.snackTastes, data.snacks, drawSnackArt)
    collect(pet.dishDiscovered, pet.dishTastes, data.dishes, drawDishArt)

    if (!liked.length && !disliked.length) {
      const mid = y + h / 2
      rat(animationFrame(art.clips.happy, pet.coat, 0), 195, mid + 13, 65, false)
      label('喂它尝一尝，慢慢发现它的口味吧', 195, mid + 40, 14, '#826957', 'center', false)
      return
    }
    const both = liked.length && disliked.length
    if (both) line([[48, y + h / 2], [342, y + h / 2]], '#eadcc9', 1)
    if (liked.length) tasteRow('liked', liked, y + h * (both ? 0.25 : 0.5))
    if (disliked.length) tasteRow('disliked', disliked, y + h * (both ? 0.75 : 0.5))
  }

  function tasteRow(key, foods, cy) {
    const positive = key === 'liked'
    const pageSize = 4
    const pages = Math.ceil(foods.length / pageSize)
    const page = Math.min(tastePages[key], pages - 1)
    const titleY = cy - 41
    label(positive ? '喜欢吃' : '不喜欢吃', 48, titleY, 15, positive ? '#497154' : '#99594b', 'left')
    if (pages > 1) {
      label((page + 1) + ' / ' + pages, 292, titleY, 12, '#826957')
      for (const dir of [-1, 1]) {
        const x = 292 + dir * 42
        label(dir < 0 ? '‹' : '›', x, titleY, 22)
        zone(x - 20, titleY - 20, 40, 40, () => {
          tastePages[key] = (page + dir + pages) % pages
          messageEnd = 0
        })
      }
    }
    const start = page * pageSize
    foods.slice(start, start + pageSize).forEach(({ item, drawFood }, i) => {
      const x = 81 + i * 76
      drawFood(item.id, x, cy + 3, 50)
      label(item.shortName || item.name, x, cy + 42, 13, ink, 'center', false, 72)
      zone(x - 36, cy - 21, 72, 76, () => toast(item.name))
    })
  }

  function knownFansText(category, itemId) {
    const fans = []
    for (const pet of state.rats) {
      const disc = category === 'snack' ? pet.snackDiscovered : pet.dishDiscovered
      const tastes = category === 'snack' ? pet.snackTastes : pet.dishTastes
      if (disc && disc.includes(itemId) && (tastes[itemId] === 'favorite' || tastes[itemId] === 'like')) {
        fans.push((tastes[itemId] === 'favorite' ? '💖' : '💛') + pet.name)
      }
    }
    return fans.length ? fans.slice(0, 2).join(' ') : ''
  }

  function warehouseShop(category, sub = 'pack') {
    shopCategory = category
    shopFoodSub = sub
    furnitureTab = 'regular'
    modal = 'shop'
  }

  function warehouseKitchen() {
    if (!model.isKitchenUnlocked(state)) return
    if (state.room !== 1) switchRoom(1)
    openStove()
  }

  function warehouseBowl() {
    const loc = model.bowlRoom(state, 'foodBowl')
    if (loc < 0) {
      containerShop()
      toast('先在商店购买食盆吧')
      return
    }
    if (loc !== state.room) switchRoom(loc)
    modal = 'foodBowl'
  }

  function warehouseStock() {
    switch (warehouseTab) {
      case 'snack': return model.snackIds.filter(id => state.snacks[id] > 0)
      case 'ingredient': return model.ingredientIds.filter(id => state.ingredients[id] > 0)
      case 'food': return ['foodStock', ...model.dishIds.filter(id => state.dishes[id] > 0)]
      case 'misc': return Object.keys(state.miscStock).filter(id => state.miscStock[id] > 0)
      default: return Object.keys(state.storedFurniture).filter(id => state.storedFurniture[id] > 0)
    }
  }

  function warehouseItem(id) {
    if (id === 'foodStock') {
      return { kind: 'pack', id: 0, name: '袋装主粮', count: state.foodStock, note: '食盆补给',
        lines: ['放进食盆后，鼠鼠饿了会自动吃'], action: '前往食盆', use: warehouseBowl }
    }
    if (warehouseTab === 'ingredient') {
      const item = data.ingredients[id]
      return { kind: 'ingredient', id, name: item.name, count: state.ingredients[id], note: item.tags.join(' · '),
        lines: ['采购单价 ' + item.price + ' ' + currencyName(item), '在奶油灶台搭配食材制作鲜食'], action: '去厨房烹饪', use: warehouseKitchen }
    }
    if (warehouseTab === 'snack' || warehouseTab === 'food') {
      const snack = warehouseTab === 'snack'
      const kind = snack ? 'snack' : 'dish'
      const item = snack ? data.snacks[id] : data.dishes[id]
      const count = snack ? state.snacks[id] : state.dishes[id]
      const note = snack ? 'Lv.' + item.tier + ' · ' + item.tags[0] : '饱食 +' + item.food
      const lines = [item.tags.join(' · '), item.desc, '心情 +' + item.love + '   饱食 +' + item.food + '   健康 +' + item.health]
      const fans = knownFansText(kind, id)
      if (fans) lines.push('喜欢吃的鼠鼠  ' + fans)
      return { kind, id, name: item.name, count, note, lines, action: item.party ? '去摆拼盘' : '去投喂', use: () => openFeedTray(kind, id) }
    }
    const def = items[id]
    if (warehouseTab === 'misc') {
      const placed = model.roomPropCount(state)
      const full = placed >= data.sim.maxRoomProps
      return { kind: 'toy', id, name: def.name, count: state.miscStock[id], note: '可用 ' + def.durability + ' 次',
        lines: ['可放任意房间', '本房磨牙道具  ' + placed + ' / ' + data.sim.maxRoomProps],
        action: full ? '本房已满' : '取出摆放', use: full ? null : () => {
          const nextId = model.nextPropInstanceId(state, id)
          arrange(nextId, nextId)
        } }
    }
    const room = model.furnitureRoom(id)
    const sameRoom = room < 0 || room === state.room
    const kind = def.category === 'toy' ? 'toy' : 'furniture'
    return { kind, id, name: def.name, count: state.storedFurniture[id], note: room < 0 ? '全家共用' : rooms[room].name + '专属',
      lines: furnitureDescription(kind, id, def),
      action: sameRoom ? '取出摆放' : '去' + rooms[room].name + '摆放', use: () => {
        if (room >= state.unlocked) return toast('请先解锁' + rooms[room].name)
        if (!sameRoom) switchRoom(room)
        arrange(id, id)
      } }
  }

  function warehouseDetail(y) {
    const item = warehouseItem(warehouseSelection)
    rect(43, y + 64, 304, 135, 19, '#f8ead8')
    shopArt(item.kind, item.id, 195, y + 131, 110)
    label(item.name, 195, y + 224, 20)
    label(item.note + '   ·   库存 ' + item.count, 195, y + 250, 14, '#547258')
    item.lines.forEach((line, index) => {
      label(line, 195, y + 312 + (index - (item.lines.length - 1) / 2) * 24, 12.5, '#71594e', 'center', false)
    })
    button(84, y + 379, 222, item.action, item.use, Boolean(item.use))
    zone(100, y + 426, 190, 36, () => { modal = 'warehouse' })
    label('返回仓库', 195, y + 444, 14, '#75574a')
  }

  function warehousePanel(y) {
    const tabs = [
      { key: 'furniture', name: '家具' }, { key: 'ingredient', name: '食材' },
      { key: 'food', name: '食物' }, { key: 'snack', name: '零食' }, { key: 'misc', name: '杂项' }
    ]
    shopTabs(y + 55, tabs, warehouseTab, key => { warehouseTab = key; warehousePage = 0 }, true)
    const ids = warehouseStock()
    const pageSize = 9
    const totalPages = Math.max(1, Math.ceil(ids.length / pageSize))
    warehousePage = Math.min(warehousePage, totalPages - 1)
    const start = warehousePage * pageSize
    ids.slice(start, start + pageSize).forEach((id, index) => {
      const item = warehouseItem(id)
      const { mid, cy } = warehouseCard(item.kind, item.id, item, index, y + 98, 104)
      const count = '×' + item.count
      const width = Math.max(24, count.length * 7 + 8)
      rect(mid + 43 - width, cy + 5, width, 17, 8, '#f7e4be')
      label(count, mid + 43 - width / 2, cy + 14, 10.5, '#744723')
      label(item.note, mid, cy + 89, 11.5, '#547258')
      zone(mid - 48, cy, 96, 104, () => {
        warehouseSelection = id
        modal = 'warehouseDetail'
      })
    })
    if (!ids.length) {
      const empty = { furniture: '暂无待摆放的家具', ingredient: '还没有食材', snack: '还没有零食', misc: '还没有磨牙道具' }
      const picture = { furniture: 4, ingredient: 12, snack: 0, misc: 9 }
      const center = y + (warehouseTab === 'misc' ? 178 : 220)
      oval(195, center, 52, 52, '#faedd9')
      icon(picture[warehouseTab], 195, center, 80)
      label(empty[warehouseTab], 195, center + 79, 15, '#7a6357')
    }
    if (totalPages > 1) return drawWarehousePager(y + 444, totalPages)
    const actionY = y + (ids.length ? 442 : 335)
    if (warehouseTab === 'ingredient') {
      if (!model.isKitchenUnlocked(state)) return
      button(43, actionY, 146, '去买食材', () => warehouseShop('food', 'ingredient'))
      button(201, actionY, 146, '去厨房烹饪', warehouseKitchen)
    } else if (warehouseTab === 'food') {
      if (model.isKitchenUnlocked(state)) button(95, actionY, 200, '去奶油灶台做菜', warehouseKitchen)
    } else if (warehouseTab === 'misc') {
      warehouseSummary(y + 321)
    } else if (warehouseTab === 'snack') {
      button(95, actionY, 200, '去商店买零食', () => warehouseShop('food', 'snack'))
    } else {
      button(95, actionY, 200, '去商店买家具', () => warehouseShop('furniture'))
    }
  }

  function warehouseSummary(y) {
    const rareCount = new Set(state.rats.flatMap(pet => (pet.discovered || []).filter(id => data.behaviors[id] && data.behaviors[id].layer === 'rare'))).size
    const recipeCount = (state.recipesUnlocked || []).length
    const loveInfo = model.totalLoveInfo(state)
    rect(43, y, 304, 152, 15, '#e9f2e1', '#b8ceb1', 1.2)
    label('小家总账房 · 资产摘要', 195, y + 24, 14.5, '#415d44')
    label('硬币 ' + state.coins + '    ·    开心便便 ' + state.happyPoop, 62, y + 54, 12.5, ink, 'left', false, 268)
    label('食谱研发进度：' + recipeCount + ' / ' + model.signatureDishIds.length + ' 道招牌菜', 62, y + 78, 12.5, ink, 'left', false)
    label('已解锁 ' + loveInfo.tier + ' 档零食 · 按全家心情总分最高值解锁', 62, y + 102, 12.5, ink, 'left', false)
    label('已发现稀有行为种类：' + rareCount + ' / 4', 62, y + 126, 12.5, ink, 'left', false)
  }

  function drawWarehousePager(py, totalPages) {
    label((warehousePage + 1) + ' / ' + totalPages, 195, py + 14, 13, ink)
    button(72, py - 4, 86, '上一页', () => { warehousePage = (warehousePage - 1 + totalPages) % totalPages })
    button(232, py - 4, 86, '下一页', () => { warehousePage = (warehousePage + 1) % totalPages })
  }

  function stovePanel(y) {
    const tabs = [
      { key: 'free', name: '自由研发' },
      { key: 'batch', name: '食谱批量制作 (' + (state.recipesUnlocked || []).length + '/' + model.signatureDishIds.length + ')' }
    ]
    panelTabs(43, y + 57, 304, tabs, stoveTab, key => {
      stoveTab = key
      if (key === 'batch' && !batchDishId && state.recipesUnlocked && state.recipesUnlocked.length) {
        batchDishId = state.recipesUnlocked[0]
        batchQty = Math.max(1, Math.min(batchQty, model.maxCraftable(state, batchDishId) || 1))
      }
    })
    if (stoveTab === 'batch') return stoveBatchView(y)

    const slotLabels = ['必填食材 1', '必填食材 2', '选填食材 3']
    for (let i = 0; i < 3; i++) {
      const sx = 54 + i * 96
      const sy = y + 98
      const ingId = stoveSlots[i]
      rect(sx, sy, 86, 74, 14, ingId ? '#fdf5e4' : '#f2ece4', ingId ? '#c89b5d' : '#d2c2b2', 1.2)
      if (ingId) {
        drawIngredientArt(ingId, sx + 43, sy + 30, 38)
        label(data.ingredients[ingId].shortName, sx + 43, sy + 60, 11.5, ink)
        zone(sx, sy, 86, 74, () => {
          if (!stoveCooking) stoveSlots.splice(i, 1)
        })
      } else {
        label('+', sx + 43, sy + 28, 22, '#a89688')
        label(slotLabels[i], sx + 43, sy + 58, 10, '#968477', 'center', false)
      }
    }

    const cookingNow = stoveCooking && now < stoveCooking.end
    if (cookingNow) {
      const progress = 1 - (stoveCooking.end - now) / (data.sim.cookDurationMs || 1200)
      rect(43, y + 182, 304, 48, 14, '#fff1d4', '#d4a356', 1.2)
      for (let sIdx = 0; sIdx < 3; sIdx++) {
        const sx = 128 + sIdx * 66 + Math.sin(now / 150 + sIdx) * 4
        const sy = y + 206 - ((progress * 26 + sIdx * 8) % 24)
        oval(sx, sy, 6, 4, 'rgba(255,255,255,0.85)')
      }
      label('奶油灶台咕嘟咕嘟烹煮中…', 195, y + 206, 13.5, '#7a4e1c')
    } else {
      const canFire = stoveSlots.length >= 2
      button(43, y + 186, 198, canFire ? '开火烹饪（' + stoveSlots.length + '种食材）' : '请先放入 2~3 种食材', canFire ? () => {
        stoveCooking = { slots: stoveSlots.slice(), end: now + (data.sim.cookDurationMs || 1200) }
      } : null, canFire)
      button(250, y + 186, 97, '清空', () => { stoveSlots = [] }, stoveSlots.length > 0)
    }

    const clue = model.recipeHint(state)
    const match = model.matchRecipe(stoveSlots)
    rect(43, y + 229, 304, 24, 10, '#fff0cf')
    label(clue ? '今日食谱灵感  ·  ' + clue : '招牌菜已集齐！可切换到食谱批量制作', 195, y + 241, 12, '#86532b', 'center', true, 290)
    const hint = match && match.fallback ? '现在开火会做出家常小拌菜' : '点击食材放入灶台 · 不限顺序'
    label(hint, 195, y + 450, 11.5, match && match.fallback ? '#ab4c36' : '#7a6357')

    const usedCount = {}
    for (const id of stoveSlots) usedCount[id] = (usedCount[id] || 0) + 1
    model.ingredientIds.forEach((id, idx) => {
      const ing = data.ingredients[id]
      const col = idx % 4
      const rowIdx = Math.floor(idx / 4)
      const cx = 43 + col * 77
      const cy = y + 258 + rowIdx * 90
      const totalStock = (state.ingredients && state.ingredients[id]) || 0
      const avail = Math.max(0, totalStock - (usedCount[id] || 0))
      const canPick = avail > 0 && stoveSlots.length < 3 && !cookingNow && !stoveSlots.includes(id)
      rect(cx, cy, 72, 82, 12, avail > 0 ? '#f5ede4' : '#efeae4', canPick ? '#c8b19c' : '#dfd5cb', 1.1)
      drawIngredientArt(id, cx + 36, cy + 28, 34)
      label(ing.shortName, cx + 36, cy + 54, 11, avail > 0 ? ink : '#a09085')
      label('余 ' + avail, cx + 36, cy + 70, 10, avail > 0 ? '#547258' : '#a99a90', 'center', false)
      zone(cx, cy, 72, 82, () => {
        if (cookingNow) return
        if (stoveSlots.includes(id)) return toast('每道菜使用不同食材搭配哦')
        if (avail <= 0) return toast(ing.name + '库存不足，去商店「食物 → 食材」采买吧')
        if (stoveSlots.length >= 3) return toast('最多放入 3 种食材，点上方槽位可取下')
        stoveSlots.push(id)
      })
    })

    bookButton(105, y + 463, 180, '去商店补充食材', () => {
      shopCategory = 'food'
      shopFoodSub = 'ingredient'
      modal = 'shop'
    })
  }

  function stoveBatchView(y) {
    const unlocked = state.recipesUnlocked || []
    model.signatureDishIds.forEach((dishId, idx) => {
      const dish = data.dishes[dishId]
      const col = idx % 3
      const rowIdx = Math.floor(idx / 3)
      const cx = 43 + col * 103
      const cy = y + 96 + rowIdx * 66
      const isOpen = unlocked.includes(dishId)
      const selected = batchDishId === dishId
      const stock = (state.dishes && state.dishes[dishId]) || 0
      rect(cx, cy, 98, 60, 12, selected ? '#e4efdb' : (isOpen ? '#f5ede4' : '#efeae4'),
        selected ? '#63845e' : '#d6bdb0', selected ? 1.8 : 1)
      if (isOpen) {
        drawDishArt(dishId, cx + 24, cy + 28, 32)
        label(dish.shortName, cx + 44, cy + 22, 10.5, ink, 'left')
        label('存 ' + stock, cx + 44, cy + 41, 10, '#547258', 'left', false)
        zone(cx, cy, 98, 60, () => {
          batchDishId = dishId
          const maxC = model.maxCraftable(state, dishId)
          batchQty = maxC > 0 ? Math.min(Math.max(1, batchQty), maxC) : 1
        })
      } else {
        label('???', cx + 49, cy + 22, 13, '#9d8e84')
        label(dish.recipe.length + '种食材', cx + 49, cy + 42, 10, '#a6968c', 'center', false)
        zone(cx, cy, 98, 60, () => toast('在「自由研发」用 ' + dish.recipe.length + ' 种食材研发解锁！'))
      }
    })

    if (!batchDishId || !unlocked.includes(batchDishId)) {
      rect(43, y + 302, 304, 152, 14, '#f6efe4', '#d6bdb0', 1.1)
      label(unlocked.length ? '点击上方已解锁食谱即可批量制作' : '先在「自由研发」做出第 1 道招牌菜吧！', 195, y + 364, 13.5, '#7a6357')
      const goals = data.sim.recipeMilestones.map(entry => entry.count).join(' / ')
      label('研发 ' + goals + ' 道菜还有额外硬币奖励', 195, y + 394, 11.5, '#547258', 'center', false)
      return
    }

    const dish = data.dishes[batchDishId]
    const maxC = model.maxCraftable(state, batchDishId)
    if (maxC > 0 && batchQty > maxC) batchQty = maxC
    if (batchQty < 1) batchQty = 1
    rect(43, y + 298, 304, 184, 15, '#fdf7ea', '#d8c2a5', 1.2)
    drawDishArt(batchDishId, 76, y + 332, 42)
    label(dish.name, 106, y + 318, 15, ink, 'left')
    label('饱食+' + dish.food + ' 健康+' + dish.health + ' 心情+' + dish.love, 106, y + 338, 11, '#547258', 'left', false)
    const recipeText = dish.recipe.map(id => data.ingredients[id].shortName + '(' + ((state.ingredients && state.ingredients[id]) || 0) + ')').join(' + ')
    label('配方：' + recipeText, 55, y + 364, 11.5, '#7a6357', 'left', false)
    label('当前最多可做 ' + maxC + ' 份', 336, y + 364, 11.5, maxC > 0 ? '#547258' : '#b53c29', 'right')

    raised(55, y + 382, 34, 28, 12, '#f2e5d5')
    label('−', 72, y + 396, 16)
    zone(53, y + 380, 38, 32, () => { batchQty = Math.max(1, batchQty - 1) })
    label(batchQty + ' 份', 114, y + 396, 14)
    raised(138, y + 382, 34, 28, 12, '#f2e5d5')
    label('+', 155, y + 396, 16)
    zone(136, y + 380, 38, 32, () => { batchQty = Math.min(Math.max(1, maxC), batchQty + 1) })

    const quickBtns = [
      { text: '×1', val: 1 },
      { text: '×5', val: Math.min(5, Math.max(1, maxC)) },
      { text: 'MAX', val: Math.max(1, maxC) }
    ]
    quickBtns.forEach((btn, idx) => {
      const bx = 184 + idx * 52
      raised(bx, y + 382, 46, 28, 12, '#f5d9a8')
      label(btn.text, bx + 23, y + 396, 11.5)
      zone(bx, y + 380, 46, 32, () => { batchQty = btn.val })
    })

    button(55, y + 424, 280, maxC > 0 ? '批量制作 ' + dish.name + ' ×' + batchQty : '食材不足，先去买菜', maxC > 0 ? () => {
      const res = model.batchCook(state, batchDishId, batchQty, now)
      if (!res.ok) return toast(res.text)
      showRewards('批量制作完成', res)
      const nextMax = model.maxCraftable(state, batchDishId)
      batchQty = nextMax > 0 ? Math.min(batchQty, nextMax) : 1
    } : () => {
      shopCategory = 'food'
      shopFoodSub = 'ingredient'
      modal = 'shop'
    }, maxC > 0)
  }

  function roster() {
    const pet = state.rats.find(entry => entry.id === selectedRatId) || current()
    const h = rosterTab ? 440 : 394
    const y = (height + top - bottom - h) / 2
    if (!rosterTab) return rosterOverview(pet, y)

    zone(15, y, 360, h, () => {})
    raised(15, y, 360, h, 26)
    label('‹ 返回', 66, y + 28, 15, '#765742')
    zone(26, y + 6, 80, 44, () => {
      rosterTab = null
      messageEnd = 0
    })
    label(rosterTab === 'profile' ? '鼠鼠档案' : pet.name + '的档案', 195, y + 28, 18, ink, 'center', true, 181)
    closeButton(341, y + 28)
    rosterDetails(pet, y + 56, h - 120)
    if (now < messageEnd) {
      const width = Math.min(348, message.length * 14 + 34)
      rect(195 - width / 2, y + 11, width, 34, 17, '#655450f5')
      label(message, 195, y + 28, 13, paper, 'center', true, width - 22)
    }
  }

  function closeButton(x, y, onClose = () => { modal = null }) {
    raised(x - 17, y - 17, 34, 34, 17, '#efcec4')
    for (const d of [-1, 1]) line([[x - 6, y - 6 * d], [x + 6, y + 6 * d]], ink, 1.8)
    zone(x - 22, y - 22, 44, 44, onClose)
  }

  function resetBookPage() {
    bookPage = 0
    bookEntry = null
  }

  function entryTime(entry, full = false) {
    if (Number.isSafeInteger(entry.recordedAt) && Math.abs(entry.recordedAt) < 8.64e15 - 28800000) {
      const date = new Date(entry.recordedAt + 8 * 3600000)
      const pad = n => String(n).padStart(2, '0')
      const stamp = pad(date.getUTCMonth() + 1) + '/' + pad(date.getUTCDate()) + ' ' +
        pad(date.getUTCHours()) + ':' + pad(date.getUTCMinutes())
      return full ? '北京时间 ' + date.getUTCFullYear() + '/' + stamp : stamp
    }
    const hour = String(Math.floor(entry.minute / 60)).padStart(2, '0')
    const minute = String(entry.minute % 60).padStart(2, '0')
    return '游戏第' + entry.day + '天 ' + hour + ':' + minute
  }

  function memoryTag(entry, x, y) {
    const tag = model.memoryLabel(entry)
    const width = tag.length * 11 + 14
    rect(x, y, width, 19, 7, '#ffefd1', '#e3c191', 1)
    label(tag, x + width / 2, y + 10, 11, '#855233')
  }

  // 用当时的毛色、成长比例和动作重绘纪念照，照片随存档一起保存。
  function memoryPicture(entry, x, y, width, height) {
    const room = rooms[entry.room]
    const sheet = images[room.image]
    const sourceH = Math.min(sheet.height, sheet.width * height / width)
    const sourceW = sourceH * width / height
    const sourceY = Math.max(0, Math.min(sheet.height - sourceH, room.wallSeam - sourceH * 0.56))
    ctx.save()
    rect(x, y, width, height, 8, '#f9e3cb')
    ctx.clip()
    ctx.drawImage(sheet, (sheet.width - sourceW) / 2, sourceY, sourceW, sourceH, x, y, width, height)
    rect(x, y + height * 0.56, width, height * 0.44, 0, '#f5d9ba')
    const theme = model.themes[entry.theme]
    if (theme && theme.rug) rect(x, y, width, height * 0.56, 0, theme.wall)
    const rug = theme && theme.rug || room.rug
    oval(x + width / 2, y + height * 0.8, width * 0.45, height * 0.17, rug[0])
    oval(x + width / 2, y + height * 0.8, width * 0.42, height * 0.14, rug[2])
    if (entry.dish && data.dishes[entry.dish]) drawDishArt(entry.dish, x + width / 2, y + height * 0.62, height * 0.62)
    if (entry.prank) prankArt(entry.prank, x + width * 0.29, y + height * 0.8, height / 120)
    const count = entry.subjects.length
    const rows = Math.max(1, Math.ceil(count / 4))
    const columns = Math.ceil(count / rows)
    entry.subjects.forEach((p, i) => {
      const row = Math.floor(i / columns)
      const n = Math.min(columns, count - row * columns)
      const spacing = Math.min(width * 0.87 / n, height * 0.54)
      const cx = x + width / 2 + (i % columns - (n - 1) / 2) * spacing
      const feet = y + height * (0.88 - (rows - 1 - row) * 0.19)
      const clip = art.clips[p.pose]
      const frame = animationFrame(clip, p.coat, clip.ms * Math.floor(clip.frames.length / 2))
      const size = Math.min(height * 0.53, spacing * 1.1) * p.growth * clip.height
      oval(cx, feet, spacing * 0.39, height * 0.033, '#85573d35')
      rat(frame, cx, feet, Math.min(size, spacing * 1.35 * frame.crop[3] / frame.crop[2]), cx < x + width / 2, 1, 0, p.accessory)
    })
    ctx.restore()
  }

  function bookLines(text, x, y, perLine, lines, size) {
    const chars = Array.from(text)
    for (let i = 0; i < lines && i * perLine < chars.length; i++) {
      const start = i * perLine
      const cut = i === lines - 1 && chars.length > start + perLine
      const row = chars.slice(start, start + perLine - (cut ? 1 : 0)).join('')
      label(row + (cut ? '…' : ''), x, y + i * (size + 5), size, ink, 'left', false)
    }
  }

  function bookButton(x, y, width, caption, fn, active = false) {
    rect(x, y, width, 30, 14, active ? '#dcead1' : '#f8ebdb', active ? '#8aa278' : '#ddc6ac', 1)
    label(caption, x + width / 2, y + 15, 12.5, active ? '#436746' : ink)
    zone(x, y - 3, width, 36, fn)
  }

  function bookPager(y, page, total, go) {
    for (const dir of [-1, 1]) {
      const x = 195 + dir * 92
      label(dir < 0 ? '‹' : '›', x, y, 22, total > 1 ? ink : '#d6c8b5')
      if (total > 1) zone(x - 26, y - 19, 52, 38, () => go((page + dir + total) % total))
    }
    label((total ? page + 1 : 0) + ' / ' + total, 195, y, 13)
  }

  // 明信片只取照片快照。绘制同步完成后再导出，避免异步回调切换主画布。
  function drawPostcard(target, entry) {
    const screen = ctx
    ctx = target
    try {
      rect(0, 0, 500, 400, 0, '#fff7e6')
      for (let x = 4; x < 500; x += 18) {
        rect(x, 4, 13, 5, 1, x % 36 === 4 ? '#dd8772' : '#91b9b4')
      }
      label('养鼠鼠  ·  小家来信', 23, 36, 17, '#925544', 'left')
      label(entryTime(entry, true) + '  ·  ' + rooms[entry.room].name, 476, 36, 15, '#756255', 'right', false, 274)
      memoryPicture(entry, 22, 59, 456, 238)
      memoryTag(entry, 32, 69)
      label(entry.title, 24, 323, 20, ink, 'left', true, 370)
      bookLines(entry.text, 24, 353, 24, 2, 15)
      rect(416, 313, 62, 68, 4, '#f6e2c9', '#b58e74', 1.5)
      if (entry.subjects.length) portrait(entry.subjects[0].coat, 447, 340, 21)
      else icon(7, 447, 340, 34)
      label('鼠 鼠 邮 局', 447, 371, 10, '#925544')
    } finally {
      ctx = screen
    }
  }

  function bookDetail(entry, y, entries) {
    const index = entries.indexOf(entry)
    if (entry.photo) {
      rect(46, y + 99, 298, 189, 11, '#fffefa', '#dac4ae')
      memoryPicture(entry, 53, y + 106, 284, 175)
      bookButton(134, y + 419, 80, entry.starred ? '★ 已收藏' : '☆ 收藏', () => {
        entry.starred = !entry.starred
        if (bookTab === 'album' && bookStars && !entry.starred) bookEntry = null
      }, entry.starred)
      bookButton(220, y + 419, 125, platform.cloud ? '生成明信片分享' : '保存明信片', () => {
        if (!platform.postcard) return toast('请在游戏主页生成明信片')
        platform.postcard(entry.title, target => drawPostcard(target, entry), toast)
      }, true)
    } else {
      rect(46, y + 99, 298, 189, 11, '#f5e9d7')
      if (entry.subjects.length) portrait(entry.subjects[0].coat, 195, y + 189, 48)
      else label(rooms[entry.room].name, 195, y + 189, 20)
    }
    memoryTag(entry, 60, y + 113)
    label(entry.title, 195, y + 309, 18, ink, 'center', true, 282)
    label(entryTime(entry, true) + '  ·  ' + rooms[entry.room].name, 195, y + 333, 12, '#806755')
    bookLines(entry.text, 54, y + 357, 21, 3, 13)
    bookButton(45, y + 419, 83, '返回列表', () => { bookEntry = null })
    bookPager(y + 477, index, entries.length, page => {
      bookEntry = entries[page].id
      bookPage = Math.floor(page / 4)
    })
  }

  function journalPanel(y) {
    const album = bookTab === 'album'
    const tabs = [{ key: 'album', name: '回忆相册' }, { key: 'diary', name: '生活日记' }]
    panelTabs(45, y + 56, 300, tabs, bookTab, key => {
      bookTab = key
      resetBookPage()
    })
    const filter = state.rats[bookFilter - 1]
    const entries = state.journal.entries.filter(entry => {
      if (filter && !entry.subjects.some(p => p.id === filter.id)) return false
      if (bookHighlights && !model.isHighlight(entry)) return false
      return album ? entry.photo && (!bookStars || entry.starred) : entry.diary
    })
    const selected = entries.find(entry => entry.id === bookEntry)
    if (selected) return bookDetail(selected, y, entries)
    const pages = Math.ceil(entries.length / 4)
    bookPage = Math.max(0, Math.min(bookPage, pages - 1))
    bookButton(45, y + 96, 96, (filter ? filter.name : '全家') + ' ›', () => {
      bookFilter = (bookFilter + 1) % (state.rats.length + 1)
      resetBookPage()
    })
    bookButton(146, y + 96, 52, '精选', () => {
      bookHighlights = !bookHighlights
      bookStars = false
      resetBookPage()
    }, bookHighlights)
    if (album) {
      bookButton(203, y + 96, 66, '★ 收藏', () => {
        bookStars = !bookStars
        bookHighlights = false
        resetBookPage()
      }, bookStars)
      bookButton(274, y + 96, 71, '随手拍', () => {
        const poses = model.ratsInRoom(state).map(({ pet, index }) => petFrame(pet, index).pose)
        const result = model.takePhoto(state, poses)
        if (!result.entry) return toast(result.text)
        state.journal.unread = false
        bookStars = false
        bookHighlights = false
        bookFilter = 0
        bookPage = 0
        bookEntry = result.entry.id
      })
    } else label('共 ' + entries.length + ' 条', 331, y + 111, 13, '#806a5e', 'right')
    if (!entries.length) {
      portrait((filter || current()).coat, 195, y + 250, 36)
      const empty = bookHighlights ? '成长、初次体验和小秘密会收进精选' : '还没有记录，一起去玩吧'
      label(album && bookStars ? '打开照片，点星星收藏' : empty, 195, y + 324, 14)
    }
    entries.slice(bookPage * 4, bookPage * 4 + 4).forEach((entry, i) => {
      const open = () => { bookEntry = entry.id }
      if (album) {
        const x = 45 + i % 2 * 154
        const row = y + 138 + Math.floor(i / 2) * 158
        raised(x, row, 146, 149, 11, '#fffefa')
        memoryPicture(entry, x + 6, row + 6, 134, 91)
        memoryTag(entry, x + 10, row + 10)
        label(entry.title, x + 73, row + 113, 13.5, ink, 'center', true, 132)
        label(entryTime(entry), x + 73, row + 133, 11, '#886c57', 'center', false, 130)
        if (entry.starred) label('★', x + 125, row + 21, 19, '#b87429')
        zone(x, row, 146, 149, open)
      } else {
        const row = y + 138 + i * 79
        line([[56, row + 8], [56, row + 74]], '#dfc4a3', 1.5)
        oval(56, row + 12, 4, 4, entry.photo ? '#db8c7a' : '#99ac86')
        label(entryTime(entry), 68, row + 12, 11.5, '#846a57', 'left', false, 96)
        label(model.memoryLabel(entry) + ' · ' + entry.title, 332, row + 12, 12.5, '#507051', 'right', true, 162)
        bookLines(entry.text, 68, row + 38, 20, 2, 13)
        label('›', 340, row + 46, 18, outline)
        zone(43, row, 304, 76, open)
      }
    })
    bookPager(y + 477, bookPage, pages, page => { bookPage = page })
  }

  function themePanel() {
    zones = []
    const y = height - bottom - 160
    zone(0, 0, 390, height, () => { modal = null })
    zone(12, y, 366, 160, () => {})
    raised(12, y, 366, 160, 22)
    label(rooms[state.room].name + ' · 主题预览', 31, y + 24, 16, ink, 'left')
    icon('coins', 243, y + 23, 26)
    label(state.coins, 262, y + 24, 14, ink, 'left')
    closeButton(350, y + 24)
    const current = state.floors[state.room].theme || 'original'
    const owned = id => id === 'original' || state.themes.includes(id)
    ;['original', ...Object.keys(model.themes)].forEach((id, i) => {
      const x = 26 + 86 * i
      const theme = model.themes[id] || { name: '小家原色', rug: rooms[state.room].rug }
      const selected = id === previewTheme
      rect(x, y + 49, 79, 49, 12, theme.rug[0], selected ? ink : theme.rug[1], selected ? 2 : 1)
      label(theme.name, x + 39, y + 64, 12.5)
      label(current === id ? '使用中' : owned(id) ? '已拥有' : theme.price + ' 枚', x + 39, y + 83, 11.5, ink, 'center', false)
      zone(x, y + 47, 79, 53, () => { previewTheme = id })
    })
    label('购买后全家共用', 33, y + 128, 12, ink, 'left')
    const cost = owned(previewTheme) ? 0 : model.themes[previewTheme].price
    button(143, y + 110, 216, cost ? '购买并使用 · ' + cost + ' 枚' : '使用这个主题', () => {
      if (!model.applyTheme(state, previewTheme)) return toast('可用硬币不足，先攒一攒吧')
      modal = null
      toast(rooms[state.room].name + '换上了新装')
    }, model.canSpend(state, cost))
  }

  function walletPanel(y) {
    icon('coins', 68, y + 83, 34)
    label('硬币   ' + state.coins, 98, y + 84, 17, ink, 'left')
    label('每份掉落可领 ' + data.sim.rewardCoins + ' 枚硬币，用来买日常用品。', 52, y + 118, 14, ink, 'left', false, 286)
    icon(6, 68, y + 166, 38)
    label('开心便便   ' + state.happyPoop, 98, y + 167, 17, ink, 'left')
    label('可兑换稀有家具和食材。完成每日目标、', 52, y + 200, 14, ink, 'left', false)
    label('首次发现稀有行为都能获得 1 枚。', 52, y + 223, 14, ink, 'left', false)
    const goal = model.goldPerHappyPoop
    label('再收集 ' + (goal - state.goldProgress) + ' 份硬币，额外获得 1 枚', 52, y + 260, 14, '#547258', 'left')
    label(state.goldProgress + ' / ' + goal, 336, y + 260, 14, '#547258', 'right')
    meter(52, y + 279, 284, state.goldProgress / goal, '#89b18a')
    button(65, y + 313, 260, '返回商店', () => { modal = 'shop' })
  }

  function dialog() {
    if (modal === 'themes') return themePanel()
    ctx.fillStyle = '#443c488c'
    ctx.fillRect(0, 0, 390, height)
    zones = []
    const close = () => {
      if (modal === 'wallet') modal = 'shop'
      else if (modal === 'journal') modal = journalReturn
      else if (['dress', 'marks', 'bond', 'feelings'].includes(modal)) modal = 'roster'
      else if (modal === 'warehouseDetail') modal = 'warehouse'
      else modal = null
    }
    zone(0, 0, 390, height, close)
    if (modal === 'roster') return roster()

    const titles = {
      clock: '小家的时间',
      feelings: '读懂鼠鼠的感情',
      starter: '小家第一餐',
      daily: '今日小目标',
      achievements: '小家成就',
      bond: '我们的羁绊',
      dress: '成长与装扮',
      marks: '行为印记',
      shop: '商店',
      wallet: '我的钱包',
      warehouse: '小家仓库',
      warehouseDetail: '物品详情',
      wishes: '鼠鼠心愿',
      journal: '鼠鼠回忆录',
      stove: '奶油灶台 · 烹饪工坊',
      rooms: '我的小家',
      welcomeBack: '欢迎回家',
      unlock: '解锁' + rooms[targetRoom].name
    }
    const h = {
      clock: 394,
      feelings: 394,
      starter: 282,
      daily: 382,
      achievements: 394,
      bond: 480,
      dress: 392,
      marks: 370,
      shop: Math.max(540, Math.min(664, height - top - bottom - 12)),
      wallet: 370,
      warehouse: 500,
      warehouseDetail: 474,
      wishes: 436,
      journal: 500,
      stove: 500,
      foodBowl: 302,
      waterBowl: 302,
      litterBox: 254,
      rooms: platform.cloud ? 426 : 382,
      welcomeBack: 392,
      unlock: 370
    }[modal]
    const y = Math.max(top, (height + top - bottom - h) / 2)

    zone(26, y, 338, h, () => {})
    raised(26, y, 338, h, 25)
    if (modal === 'shop' && now < messageEnd) {
      label(message, 173, y + 35, 13, '#6f5036', 'center', true, 250)
    } else {
      label(titles[modal] || model.containerStyle(state, modal).name, 195, y + 35, 22)
    }
    closeButton(328, y + 33, close)

    if (modal === 'clock') clockPanel(y)
    if (modal === 'feelings') feelingsPanel(y)
    if (modal === 'starter') starterPanel(y)
    if (modal === 'daily') dailyPanel(y)
    if (modal === 'achievements') achievementsPanel(y)
    if (modal === 'bond') bondPanel(y)
    if (modal === 'dress') dressPanel(y)
    if (modal === 'marks') marksPanel(y)
    if (modal === 'rooms') roomList(y)
    if (modal === 'welcomeBack') welcomeBackPanel(y)
    if (modal === 'shop') shop(y, h)
    if (modal === 'wallet') walletPanel(y)
    if (modal === 'warehouse') warehousePanel(y)
    if (modal === 'warehouseDetail') warehouseDetail(y)
    if (modal === 'wishes') wishPanel(y)
    if (modal === 'journal') journalPanel(y)
    if (modal === 'stove') stovePanel(y)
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

  function drawRug(theme) {
    const [base, rim, thread] = theme ? theme.rug : rooms[state.room].rug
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

  // 墙地受环境光影响最明显，家具和鼠鼠只叠一层较轻的色调。
  function shadeRoom(light, strength) {
    if (!light || !light.ambientTint) return
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = strength
    ctx.fillStyle = light.ambientTint
    ctx.fillRect(0, 0, 390, height)
    ctx.restore()
  }

  function glow(x, y, rx, ry, color, opacity) {
    if (opacity <= 0) return
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    ctx.globalAlpha *= opacity
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    gradient.addColorStop(0, color)
    gradient.addColorStop(0.45, color + '84')
    gradient.addColorStop(1, color + '00')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  function drawLampPool({ x, y, scale }, strength) {
    glow(x, y, 103 * scale, 37 * scale, '#ffbd63', 0.72 * strength)
    glow(x, y - 6 * scale, 58 * scale, 19 * scale, '#fff1b1', 0.64 * strength)
  }

  function drawLampShade({ x, y, h, scale, view }, strength) {
    // 正面用道具图标，侧面与背面用家具图集。灯罩中心相对落脚点略有不同。
    const cy = y - h * (view.turn === 0 ? 0.82 : 0.81)
    glow(x, cy, 130 * scale, 119 * scale, '#ffad45', 0.52 * strength)
    glow(x, cy, 55 * scale, 50 * scale, '#ffcd68', 0.78 * strength)
    glow(x, cy, 29 * scale, 17 * scale, '#fffcce', strength)
  }

  // 以原画窗洞左上角为锚点，避开窗帘和窗台上的花瓶。
  const windowArt = {
    living: [827, 394, 255, 287],
    kitchen: [850, 289, 255, 263],
    bedroom: [860, 422, 255, 296]
  }
  const stars = [[24, 19, 0.8], [32, 7, 1.6], [40, 23, 1], [57, 11, 0.7],
    [20, 32, 1.8], [29, 42, 0.9], [52, 35, 1.7], [64, 41, 0.8], [36, 32, 0.6]]

  function drawWindowLight(light, roomId, wallY, scale, theme) {
    const { dawn, dusk, moonlight } = light
    if (!windowArt[roomId] || (!theme && dawn + dusk + moonlight === 0)) return
    const [left, windowTop, w, h] = windowArt[roomId]
    const y = wallY + windowTop * scale
    const scaleY = h * scale / 90
    // 短屏上让日月落在房间牌下方，仍在窗台上方。
    const minY = Math.min(54, (top + headerHeight + 14 - y) / scaleY)
    ctx.save()
    ctx.translate(left * scale, y)
    ctx.scale(w * scale / 80, scaleY)
    glow(40, 44, 185, 146, '#adcfff', 0.41 * moonlight)
    glow(40, 46, 148, 132, '#fff4bc', 0.29 * dawn + 0.54 * dusk)
    ctx.beginPath()
    ctx.moveTo(0, 90)
    ctx.lineTo(0, 55)
    ctx.quadraticCurveTo(20, 32, 22, 2.5)
    ctx.quadraticCurveTo(40, -2, 58, 2.5)
    ctx.quadraticCurveTo(60, 38, 80, 60)
    ctx.lineTo(74, 80)
    ctx.lineTo(49, 81)
    ctx.lineTo(30, 83)
    ctx.lineTo(0, 83)
    ctx.clip()
    if (dawn + dusk > 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, 70)
      sky.addColorStop(0, '#aa84c3')
      sky.addColorStop(0.48, '#ff9074')
      sky.addColorStop(1, '#ffe99924')
      ctx.globalAlpha = 0.55 * dawn + 0.89 * dusk
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 80, 82)
      const sunY = Math.max(minY, 27 + 10 * dusk + 28 * moonlight)
      ctx.globalAlpha *= Math.max(0, 1 - moonlight * 2)
      glow(42, sunY, 29, 26, '#ffe173', 1)
      oval(42, sunY, 8, 8, '#fff9d4')
    }
    if (moonlight > 0) {
      const sky = ctx.createLinearGradient(0, 0, 0, 79)
      sky.addColorStop(0, '#182655')
      sky.addColorStop(0.4, '#384d91')
      sky.addColorStop(0.76, '#8886cd99')
      sky.addColorStop(1, '#5960b000')
      ctx.globalAlpha = moonlight
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 80, 80)
      // 日轮落下后，月牙和星光再浮现。
      ctx.globalAlpha = Math.max(0, moonlight * 2 - 1)
      ctx.save()
      ctx.translate(0, Math.max(0, minY - 16))
      glow(46, 16, 21, 21, '#fff5ce', 0.36)
      ctx.beginPath()
      ctx.arc(46, 16, 7.8, 0.42, 4.85)
      ctx.bezierCurveTo(42, 14, 47, 21, 53.1, 19.2)
      ctx.fillStyle = '#fff4b8'
      ctx.fill()
      ctx.restore()
      for (const [x, y, r] of stars) {
        if (Math.hypot(x - 46, y - Math.max(16, minY)) < 10) continue
        ctx.globalAlpha = moonlight * (0.72 + 0.27 * Math.sin(now / 910 + x))
        oval(x, y, 0.6, r, '#fffbd8')
        if (r > 1) oval(x, y, r, 0.5, '#fffbd8')
      }
    }
    if (theme) {
      ctx.globalAlpha = 0.94
      for (let i = 0; i < 17; i++) {
        const x = (i * 29) % 78 + Math.sin(now / 900 + i) * 5
        const y = (i * 37 + now / 95) % 88
        if (theme === model.themes.frost) oval(x, y, 1.5, 1.5, theme.accent)
        else {
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(now / 680 + i)
          oval(0, 0, 1.6, 3.4, theme.accent)
          ctx.restore()
        }
      }
    }
    ctx.restore()
  }

  function drawBeams(light) {
    const warmth = light.dawn + light.dusk
    const reach = 0.60 + warmth * 0.21 + light.moonlight * 0.1
    const shift = 104 + warmth * 93 + light.moonlight * 44
    const endY = groundPoint(195, reach)[1]
    const ray = ctx.createLinearGradient(0, floorLine, 0, endY)
    const color = [255 - 65 * light.moonlight, 252 - 29 * light.moonlight, 212 + 43 * light.moonlight]
      .map(value => Math.round(value).toString(16)).join('')
    ray.addColorStop(0, '#' + color + '00')
    ray.addColorStop(0.18, '#' + color + 'a0')
    ray.addColorStop(0.73, '#' + color)
    ray.addColorStop(1, '#' + color + '68')
    ctx.save()
    ctx.globalAlpha = (0.30 + 0.25 * warmth) * light.sunbeamAlpha + 0.19 * light.moonlight
    for (const x of [282, 360]) {
      polygon([groundPoint(x, 0), groundPoint(x + 71, 0),
        groundPoint(x + 71 - shift, reach), groundPoint(x - shift, reach)], ray)
    }
    ctx.restore()
  }

  // 按三个房间的踢脚线裁切墙面，家具、地毯和木地板使用同一透视。
  function drawRoom(light) {
    const roomDef = rooms[state.room]
    const room = images[roomDef.image]
    const seam = roomDef.wallSeam
    const wall = 245
    const objects = (seam - wall) * 390 / room.width
    const start = floorLine - objects
    ctx.drawImage(room, 0, 0, room.width, wall, 0, 0, 390, start + 0.6)
    ctx.drawImage(room, 0, wall, room.width, seam - wall, 0, start, 390, objects + 0.6)
    const theme = model.themes[modal === 'themes' ? previewTheme : state.floors[state.room].theme]
    if (theme) {
      rect(0, 0, 390, floorLine, 0, theme.wall)
      ctx.save()
      ctx.globalAlpha = 0.48
      for (let row = 0; row < floorLine - 30; row += 33) {
        for (let x = row % 2 ? 8 : 28; x < 390; x += 40) {
          if (row > start && x > 250 && x < 350) continue
          oval(x, row, 1.1, 3.2, theme.accent)
          oval(x, row, 2.7, 1.1, theme.accent)
        }
      }
      ctx.restore()
    }
    drawBoards()
    drawRug(theme)
    if (light) {
      shadeRoom(light, 0.87)
      if (light.moonlight > 0) {
        const shade = ctx.createRadialGradient(215, floorLine, 80, 215, floorLine, height * 0.62)
        shade.addColorStop(0, '#1e164500')
        shade.addColorStop(1, '#171338a6')
        ctx.save()
        ctx.globalAlpha = light.moonlight
        ctx.fillStyle = shade
        ctx.fillRect(0, 0, 390, height)
        ctx.restore()
      }
      const scale = 390 / room.width
      drawWindowLight(light, roomDef.id, start - wall * scale, scale, theme)
      drawBeams(light)
      return
    }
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
    if (stoveCooking && now >= stoveCooking.end) {
      const slots = stoveCooking.slots
      stoveCooking = null
      const res = model.cook(state, slots, now)
      if (res.ok) {
        stoveSlots = []
        if (res.newRecipe) {
          warehouseBadge = true
          batchDishId = res.dish.id
        }
        showRewards(res.newRecipe ? '解锁新食谱' : '料理出锅啦', { dish: res.dish, coins: res.recipeMilestone && res.recipeMilestone.coins })
        persist()
      } else {
        toast(res.text)
      }
    }
    if (now - lastSave > 5000) persist()
    zones = []
    const timeInfo = model.timeInfo(state)
    const light = data.sim.enableDayNightLighting ? timeInfo : null
    drawRoom(light)
    drawScene(light)
    if (modal !== 'shop' && modal !== 'wallet') shopIndex = 0
    if (edit) {
      editorControls()
    } else if (modal) {
      dialog()
    } else {
      header(timeInfo)
      controls()
    }
    if (rewardQueue.length) return rewardPanel(rewardQueue[0])
    if (modal === 'wishes') return
    if (wishNotice && now < wishNotice.end && !modal && !edit) {
      const y = feedTray ? height - bottom - 175 : dock - 28
      raised(37, y - 18, 316, 36, 18, '#ffe8e0', '#c26e652a')
      icon(7, 60, y, 25)
      label(wishNotice.text, 204, y, 13, '#854c45', 'center', true, 258)
    }
    if (modal === 'roster') return
    const showBanner = !edit && modal !== 'journal' && rareBanner && now < rareBanner.end
    const noticeY = top + (modal ? 22 : edit ? 107 : 204)
    if (showBanner) {
      const bannerY = noticeY
      raised(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b4755')
      rect(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b47', 1.5)
      label(rareBanner.text, 195, bannerY + 1, 13, '#6b471b', 'center', true, 320)
    }
    if (modal !== 'shop' && now < messageEnd) {
      const w = Math.min(366, message.length * 14 + 34)
      const y = modal ? height - bottom - 25 : noticeY + (showBanner ? 46 : 0)
      rect(195 - w / 2, y - 18, w, 36, 18, '#655450ee')
      label(message, 195, y, 13, paper, 'center', true, w - 22)
    }
  }
  return { resize, draw, hit, tap, move, release, persist }
}

// 游戏和调试页共用姿势、换帧和形变计算，预览时只需要传入动作与时间。
function createRatAnimator(art) {
  const jumpHeight = 42
  const popcornPeak = 0.58
  const favoriteDelay = 1200

  function frameIndex(clip, elapsed) {
    const step = Math.floor(Math.max(0, elapsed) / clip.ms)
    const count = clip.frames.length
    return clip.mode === 'once' ? Math.min(step, count - 1) : step % count
  }

  function animationFrame(clip, coat, elapsed) {
    return art.frames[clip.frames[frameIndex(clip, elapsed)]][coat]
  }

  function sample(motion, now, index, feedback = null, feedbackMs = 0, wakeMs = null) {
    const { walking, serving, idle, idleMs, behavior } = motion
    const drinking = serving === 'water'
    const eating = serving === 'food'
    let pose = 'stand'
    let tilt = 0
    let bounce = 1 + Math.sin(now / 420 + index) * 0.018
    let elapsed = motion.behaviorMs === undefined ? (idleMs || 0) : motion.behaviorMs
    let arc = motion.arc || 0
    let reach = 0
    let roll = 0
    if (motion.jumping) {
      pose = 'jump'
      elapsed = motion.jumpMs
      bounce = 0.83 + arc * 0.24
      tilt = motion.tilt
    } else if (walking) {
      pose = behavior === 'snack_beg' || behavior === 'flee_hide' ? 'run' : 'walk'
      elapsed = motion.walkMs
    } else if (drinking) {
      pose = 'drink'
      bounce = 0.89 + 0.08 * Math.sin(now / 115)
    } else if (eating) {
      pose = 'eat'
      bounce = 1 + 0.035 * Math.sin(now / 85)
    } else if (motion.extra && motion.extra.squatting) {
      pose = 'lie'
    } else if (behavior === 'hand_feed_snack' || behavior === 'hand_feed_dish' || behavior === 'party_feast') {
      const taste = motion.extra && motion.extra.taste
      if (taste === 'dislike') {
        pose = 'taste_dislike'
        const phase = Math.min(elapsed / art.clips[pose].ms, 2)
        tilt = -0.045 * Math.sin(Math.PI * phase)
        bounce = 1
      } else if (taste === 'favorite' && elapsed >= favoriteDelay) {
        pose = 'taste_love'
        elapsed -= favoriteDelay
        bounce = 1 - 0.035 * Math.sin(Math.PI * elapsed / art.clips[pose].ms)
      } else if (behavior === 'hand_feed_dish') {
        // 食盘和鼠鼠画在同一帧，保持盘沿贴地。
        pose = behavior
        bounce = 1
      } else if (behavior === 'hand_feed_snack') {
        pose = behavior
        bounce = 1 + 0.025 * Math.sin(Math.PI * elapsed / art.clips[pose].ms)
      } else {
        pose = behavior
        bounce = 1 + 0.04 * Math.sin(now / 85)
      }
    } else if (behavior === 'snack_beg') {
      pose = motion.extra && motion.extra.cookWatch ? 'cook_watch' : 'snack_beg'
      bounce = 1 + 0.03 * Math.sin(now / 130)
    } else if (wakeMs !== null) {
      pose = 'sleep_wake'
      elapsed = wakeMs
      bounce = 1 + 0.025 * Math.sin(Math.PI * elapsed / art.clips[pose].ms)
    } else if (behavior === 'chew_decoy') {
      pose = behavior
      const bite = Math.sin(Math.PI * elapsed / art.clips[pose].ms)
      bounce = 1 + 0.045 * bite
      tilt = 0.045 * bite
    } else if (behavior === 'play_ball') {
      pose = behavior
      const clip = art.clips[pose]
      const cycle = clip.ms * clip.frames.length
      // 最后一轮落地后停在推球姿势，球回到摆放点。
      const end = Math.floor(motion.behaviorDuration / cycle) * cycle
      if (elapsed >= end) elapsed = 0
      const phase = elapsed % cycle / cycle
      const push = Math.sin(Math.PI * phase) ** 2
      roll = 12 * push
      reach = 7 * push
      const flight = Math.max(0, phase * 2 - 1)
      arc = 0.24 * 4 * flight * (1 - flight)
      bounce = 1
    } else if (behavior === 'flee_hide') {
      pose = behavior
      const flight = Math.min(elapsed / art.clips[pose].ms, 1)
      arc = 0.28 * 4 * flight * (1 - flight)
      bounce = 1
    } else if (behavior === 'peek_out' || behavior === 'peekaboo') {
      pose = behavior
      const phase = Math.PI * elapsed / art.clips[pose].ms
      reach = pose === 'peek_out' ? 4 * (1 - Math.cos(phase)) : 0
      bounce = 1 - 0.018 * Math.sin(phase)
    } else if (behavior === 'boggle' || behavior === 'tail_wag') {
      // 眼球、下颌和尾尖由图集单独驱动，保持身体稳定。
      pose = behavior
      bounce = 1
    } else if (behavior === 'belly_sleep') {
      // 轻摸时保留仰躺姿势，梦话和爱心仍由反馈层绘制。
      pose = behavior
      bounce = 1 - 0.025 * Math.sin(Math.PI * elapsed / art.clips[pose].ms)
    } else if (behavior === 'popcorn') {
      pose = behavior
      const clip = art.clips[pose]
      const cycle = clip.ms * clip.frames.length
      // 首尾各一拍贴地。剩余时间不够完整一跳时保持落地帧。
      const repeats = clip.mode === 'once' ? 1 : Math.max(1, Math.floor(motion.behaviorDuration / cycle))
      elapsed = Math.min(elapsed, repeats * cycle - 1)
      const airMs = cycle - 2 * clip.ms
      const flight = airMs > 0 ? (elapsed % cycle - clip.ms) / airMs : 0
      if (flight > 0 && flight < 1) arc = popcornPeak * 4 * flight * (1 - flight)
      bounce = 1
    } else if (feedback && feedback.sleepPet && (idle === 'nap' || behavior === 'nap_floor' || behavior === 'cuddle_pile')) {
      pose = 'sleep_pet'
      elapsed = feedbackMs
      bounce = 1 - 0.03 * Math.sin(Math.PI * elapsed / art.clips[pose].ms)
    } else if (behavior === 'use_litter') {
      pose = behavior
      const phase = Math.min(elapsed / art.clips[pose].ms, art.clips[pose].frames.length)
      bounce = 1 - 0.045 * Math.sin(Math.PI * phase)
    } else if (behavior === 'nap_floor') {
      pose = elapsed < 650 ? 'lie' : 'sleep'
      if (pose === 'sleep') elapsed -= 650
    } else if (idle === 'nap') {
      const longFurnitureNap = behavior === 'nap_furniture' || Boolean(motion.furniture)
      pose = idleMs >= 650 && (longFurnitureNap || idleMs < 3340) ? 'sleep' : 'lie'
      if (pose === 'sleep') elapsed -= 650
      bounce = 1 + 0.045 * Math.sin(idleMs / 225)
    } else if (behavior === 'social_groom') {
      const stroke = Math.sin(elapsed / 115)
      if (motion.partnerRole === 'receiver') {
        pose = 'social_groom_receive'
        bounce = 0.96 + stroke * 0.025
      } else {
        pose = 'social_groom'
        reach = 3 + stroke * 2
        tilt = 0.12 + stroke * 0.07
      }
    } else if (behavior && art.clips[behavior]) {
      pose = behavior
    } else if (feedback && feedback.pose !== undefined) {
      pose = feedback.pose === 1 ? 'happy' : feedback.pose === 3 ? 'eat' : 'stand'
      elapsed = feedbackMs + (feedback.taste ? 400 : 0)
    } else if (idle === 'groom' && idleMs >= 240 && idleMs < 3640) {
      const stroke = (idleMs - 240) % 1120
      const washing = stroke >= 440 && stroke < 910
      const nod = washing ? Math.sin((stroke - 440) / 38) : Math.sin(stroke / 54)
      pose = washing ? 'wash' : 'lick'
      elapsed = washing ? stroke - 440 : stroke >= 910 ? stroke - 910 : stroke
      bounce = 0.98 + 0.035 * nod
      tilt = (washing ? -0.08 : -0.035) + nod * 0.045
    } else if (idle === 'sniff' && idleMs > 400 && idleMs < 3350) {
      const sniff = (idleMs - 400) % 1450
      if (sniff < 980) {
        pose = 'happy'
        elapsed = sniff
        bounce = 1 + 0.04 * Math.sin(Math.PI * sniff / 980)
        tilt = 0.035 * Math.sin(sniff / 52)
      }
    }
    if (motion.under) {
      if (!walking && !['peekaboo', 'peek_out', 'sleep'].includes(pose)) pose = 'lie'
      bounce *= 0.65
      arc = 0
    }
    const lift = walking ? Math.abs(Math.sin(now / 90 + index)) * (motion.under ? 1 : 3) : 0
    // 摇尾帧后爪落在第 90 行，底部 38 像素留给扫向前景的尾尖。
    const groundOffset = pose === 'tail_wag' ? 38 / 128 : 0
    return { pose, elapsed, bounce, tilt, arc, lift, groundOffset, reach, roll }
  }

  return { sample, frameIndex, animationFrame, jumpHeight, popcornPeak, favoriteDelay }
}

if (typeof module !== 'undefined') module.exports = createGame

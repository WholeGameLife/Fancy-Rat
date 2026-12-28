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
  let wishIndex = 0
  let wishNotice = null
  let returnSummary = null
  let bookTab = 'album'
  let bookFilter = 0
  let bookPage = 0
  let bookEntry = null
  let bookStars = false
  let rosterPage = 0
  let rosterTab = 'stats'
  let partnerId = null
  let rosterTasteSub = 'snack'
  let shopCategory = 'furniture'
  let limitedShop = false
  let shopSelection = null
  let shopFoodSub = 'pack'
  let shopSnackTier = 1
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
    const completed = state.rats.map(pet => pet.wish.completed)
    fn(x, y)
    const granted = state.rats.filter((pet, i) => pet.wish.completed > completed[i])
    if (granted.length) {
      if (granted.some(pet => pet.wish.kind === 'follow')) messageEnd = 0
      const who = granted.length === 1 ? granted[0].name : granted.length + ' 只鼠鼠'
      const bond = granted.length === 1 ? '羁绊' : '各自羁绊'
      const totalCoins = granted.reduce((sum, pet) => sum + ((pet.wish.lastReward && pet.wish.lastReward.coins) || data.sim.wishCoins), 0)
      const bondGain = (granted[0].wish.lastReward && granted[0].wish.lastReward.bond) || data.sim.wishBond
      wishNotice = {
        text: who + '圆梦啦！  +' + totalCoins + ' 枚 · ' + bond + ' +' + bondGain,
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

  function showRareBanner(event) {
    if (!event) return
    rareBanner = {
      text: '发现稀有行为 · ' + event.petName + '「' + event.behaviorName + '」 +' + event.coins,
      end: now + 3800
    }
  }

  function showGoldenBanner(text, duration = 3800) {
    if (!text) return
    rareBanner = { text, end: now + duration }
  }

  function handleTierUnlock(tierUnlock) {
    if (!tierUnlock) return
    showGoldenBanner('永久解锁 Lv.' + tierUnlock.tier + ' 零食 · ' + tierUnlock.tierName + '！', 4200)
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

  function tick() {
    const event = model.advance(state, now)
    if (!event || edit || modal === 'roster' || modal === 'journal') return
    if (event.kind === 'rare') showRareBanner(event)
    if (event.kind === 'friendship') showFriendship(event)
    if (event.kind === 'snack_tier_unlock') handleTierUnlock(event)
    if (event.kind === 'rat_entered_room') toast(event.petName + '自己走进' + rooms[event.room].name + '啦～', 2200)
    if (event.kind === 'prop_used') toast(model.pieceName(event.typeId) + '啃完啦，去玩具页再放一个吧')
    if (event.kind === 'explore_find') {
      toast(event.petName + (event.reward === 'gift' ? '探险叼回一枚金色便便！' : '探险找到 2 份小零食！'))
    }
    if (event.kind === 'litter_full') toast('鼠鼠厕所满啦，快点厕所收集清空吧！', 3000)
    if (event.kind === 'dirt') toast('点棕色便便打扫房间')
    if (event.kind === 'gift') toast('点金色便便，收下礼物吧！')
    if (event.kind === 'return') {
      if (event.seconds >= 120) {
        returnSummary = event
        modal = 'welcomeBack'
      } else {
        const bonus = event.newCoins > 0 ? '，攒了 ' + event.newCoins + ' 枚开心便便' : ''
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

  function label(text, x, y, size = 15, color = ink, align = 'center', bold = true, maxWidth) {
    ctx.fillStyle = color
    ctx.font = (bold ? '600 ' : '') + size + 'px "Nunito", "Microsoft YaHei", sans-serif'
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

  function drawBookIcon(x, y) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-0.12)
    rect(-12, -11, 24, 26, 4, '#fff4d9', outline)
    rect(-12, -14, 24, 26, 4, '#e9a28c', outline)
    line([[-7, -13], [-7, 11]], '#fff0d5', 1.5)
    rect(-3, -8, 11, 9, 2, paper, '#ba8270', 0.8)
    line([[0, -4], [5, -4]], '#bd8c76', 1)
    polygon([[2, 13], [2, 18], [4, 16], [6, 18], [6, 13]], '#83ab8c', '#72876c', 0.8)
    ctx.restore()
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

  function rat(region, x, y, h, flip, bounce = 1, tilt = 0) {
    const w = region.crop[2] * h / region.crop[3]
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(flip ? -1 : 1, bounce)
    if (tilt) ctx.rotate(tilt)
    drawRegion(region, -w / 2, -h, w, h)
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

  function openRoster() {
    selectedRatId = current().id
    partnerId = null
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

  function header(timeInfo) {
    const pet = current()
    const mid = top + 29
    const count = state.rats.filter(needsAttention).length
    raised(12, top, 366, 58, 27)
    for (const x of [139, 257]) line([[x, mid - 15], [x, mid + 15]], '#e6d3bd', 1.2)
    portrait(pet.coat, 43, mid, 23)
    label(pet.name, 74, mid - 9, 16, ink, 'left', true, 60)
    const room = model.petRoom(state, pet)
    const alert = needsAttention(pet)
    const subText = room === state.room ? status(pet) : '在' + rooms[room].name + (alert ? '·' + status(pet) : '')
    label(subText, 74, mid + 12, 12, alert ? '#af4434' : '#527255', 'left', false, 60)
    if (count) badge(60, mid - 17, count)
    zone(12, top, 127, 58, openRoster)

    timeIcon(169, mid - 9, timeInfo.period)
    label(timeInfo.formatted, 211, mid - 9, 17)
    label('第' + timeInfo.day + '天 · ' + timeInfo.periodTag, 198, mid + 12, 11.5, '#806758', 'center', false, 108)

    icon(6, 278, mid - 2, 39)
    label(state.coins, 312, mid, 16, '#81562f', 'center', true, 40)
    zone(257, top, 77, 58, () => { modal = 'shop' })
    oval(353, mid, 15, 15, '#f2e5d5')
    label('?', 353, mid + 1, 17, '#806758')
    zone(334, top, 44, 58, () => { modal = 'info'; messageEnd = 0 })
    roomSign()
  }

  function roomSign() {
    const y = top + 88
    for (const x of [119, 271]) rect(x - 3, y - 33, 6, 19, 3, '#cfaa87', outline, 1)
    raised(87, y - 19, 216, 38, 15, '#f9dfbc')
    for (const dir of [-1, 1]) {
      const x = 157 + dir * 50
      line([[x - dir * 2, y - 5], [x + dir * 3, y], [x - dir * 2, y + 5]], '#815d44', 2)
      zone(x - 20, y - 22, 40, 44, () => switchRoom((state.room + dir + rooms.length) % rooms.length))
    }
    icon(4, 140, y, 29)
    label(rooms[state.room].name, 170, y, 15, '#704e37')
    const alerts = model.roomAlerts(state)
    const otherAlerts = alerts.filter(entry => entry && entry.room !== state.room && entry.hasNotice)
    if (otherAlerts.length) {
      const urgent = otherAlerts.some(entry => entry.needsAttention)
      oval(195, y - 9, 4.5, 4.5, urgent ? '#d95340' : '#e1a83e')
    }
    zone(127, y - 22, 60, 44, () => { modal = 'rooms' })
    line([[227, y - 10], [227, y + 10]], '#d5ac88', 1.3)
    ctx.save()
    ctx.translate(246, y)
    ctx.rotate(0.68)
    rect(-3, -10, 6, 15, 1.5, '#eda78c', '#946451', 1)
    line([[-2, -6], [2, -6]], paper, 1.3)
    polygon([[-3, 5], [3, 5], [0, 10]], paper, '#946451', 1)
    ctx.restore()
    label('布置', 274, y, 13.5, '#775642')
    zone(227, y - 22, 76, 44, () => arrange())
  }

  function openJournal() {
    modal = 'journal'
    bookFilter = 0
    bookStars = false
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
          title: '去小铺', hint: '这份零食吃完了，可以去小铺补货',
          run: () => {
            shopCategory = 'food'
            shopFoodSub = 'snack'
            shopSnackTier = data.snacks[itemId].tier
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
    if (food && !state.foodStock) {
      return { title: '去买粮', hint: '库存用完啦，先买一袋主粮', run: () => {
        shopCategory = 'food'
        shopFoodSub = 'pack'
        modal = 'shop'
      } }
    }
    return {
      title: food ? '去添粮' : '去添水',
      hint: '点' + rooms[room].name + '的' + items[id].name + (food ? '添加食物' : '加满清水'),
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
      icon(6, 111, y + 278, 25)
      label('+' + reward.coins + ' 枚', 146, y + 278, 14)
      icon(7, 209, y + 278, 25)
      label('羁绊 +' + reward.bond, 255, y + 278, 14)
      raised(48, y + 305, 112, 36, 16, rerollCd ? '#efe6db' : '#f6e4cf')
      label(rerollCd ? '换愿 ' + rerollCd + 's' : '换个心愿', 104, y + 324, 13.5, rerollCd ? '#9c8a7e' : ink)
      zone(48, y + 301, 112, 44, () => {
        if (rerollCd) return toast('刚换过心愿，' + rerollCd + ' 秒后再试吧')
        model.changeWish(state, wishIndex)
      })
      button(173, y + 305, 169, action.title, action.run)
    }
    const page = count > 1 ? (wishIndex + 1) + ' / ' + count + '   ·   ' : ''
    label(page + (remaining ? '圆梦奖励已到账' : '美食心愿奖励加倍 · 首次免费换愿'), 195, y + 366, 12, '#806a5e', 'center', false)
  }

  function needsAttention(pet) {
    return stats.some(([key]) => model.needsCare(pet, key))
  }


  function controls() {
    if (feedTray) return drawFeedTray()
    const y = dock + 14
    raised(12, y, 366, 70, 25)
    const pending = state.rats.filter(rat => !rat.wish.remaining).length
    icon(7, 51, y + 24, 41)
    if (pending) badge(67, y + 13, pending)
    drawBookIcon(119, y + 24)
    if (state.journal.unread) badge(134, y + 11)
    icon(5, 271, y + 24, 38)
    drawCrateDockIcon(339, y + 24)
    if (warehouseBadge) badge(354, y + 11)

    // 投喂居中，图标上提，文字与两侧入口对齐。
    oval(195, y + 14, 31, 31, outline)
    oval(195, y + 14, 30, 30, paper)
    rect(162, y + 1, 66, 45, 0, paper)
    oval(195, y + 14, 26, 26, '#fbdba2')
    drawBowl('food', 195, y + 27, 37, 0, true)
    label('投喂', 195, y + 54, 14.5, '#87522a')
    zone(153, y - 17, 84, 87, () => openFeedTray())
    for (const [x, title, action] of [
      [51, '心愿', openWishes], [119, '回忆录', openJournal],
      [271, '商店', () => { modal = 'shop' }],
      [339, '仓库', () => {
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
    panelTabs(26, ty + 10, 294, tabs, feedTray.tab, key => openFeedTray(key))
    closeButton(350, ty + 25, () => { feedTray = null })

    const ids = ownedFeedIds(feedTray.tab)
    if (!ids.length) {
      const snack = feedTray.tab === 'snack'
      icon(snack ? 12 : 0, 55, ty + 92, 49)
      label(snack ? '还没有零食' : '还没有手作食物', 90, ty + 81, 15, ink, 'left')
      label(snack ? '给鼠鼠挑点小零嘴吧' : '去厨房做一份正餐吧', 90, ty + 105, 12, '#856c5e', 'left', false)
      const action = snack ? '去买零食' : model.isKitchenUnlocked(state) ? '去做菜' : '解锁厨房'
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
      hint = curItem.name + '（好感+' + curItem.love + '）· 点鼠手喂 / 点地板逗鼠'
    }
    label(hint, 195, ty + 132, 11.5, '#547258', 'center', false, 342)
  }

  // 布置只编辑已有家具和仓库取出的物品。
  function arrange(selected, fromStorage = null) {
    const layout = model.layoutFor(state)
    if (fromStorage) layout[fromStorage] = model.suggest(layout, fromStorage)
    edit = { layout, selected: selected || rooms[state.room].furniture[0], fromStorage }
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
    edit = null
    if (placedFromStorage) {
      toast('已从仓库取出并摆好' + model.pieceName(placedFromStorage))
    } else {
      toast('已摆好家具')
    }
  }

  function openStove() {
    if (!model.isKitchenUnlocked(state)) {
      targetRoom = 1
      modal = 'unlock'
      return
    }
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

  function drawBowl(kind, x, y, width, turn, filled = state.bowls[kind].amount > 0) {
    const food = kind === 'food'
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

  // 裁切框和垫料落点使用同一坐标系。朝右时连同落点一起镜像。
  const litterViews = [
    { crop: [10, 330, 512, 320], spots: [[-12, -18], [8, -17], [-1, -20], [16, -20], [-6, -14], [4, -14]] },
    { crop: [562, 316, 474, 334], spots: [[-8, -20], [6, -22], [-17, -19], [0, -20], [-12, -17], [12, -23]] },
    { crop: [1083, 365, 512, 285], spots: [[-6, -26], [5, -26], [0, -28], [-8, -28], [8, -28], [0, -25]] }
  ]

  function drawLitterBox(x, y, width, turn) {
    const { crop, spots } = litterViews[turn === 3 ? 1 : turn]
    const h = 64 * crop[3] / crop[2]
    ctx.save()
    ctx.translate(x, y)
    ctx.scale((turn === 3 ? -1 : 1) * width / 64, width / 64)
    drawRegion({ sheet: 'litter', crop }, -32, -h, 64, h)
    const gold = Math.min(state.litter.rewards, 3)
    const count = Math.min(state.litter.dirt + gold, spots.length)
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
    drawRegion({ sheet, crop }, -width / 2, -h, width, h)
    ctx.restore()
  }

  function drawScene(light) {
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
    const lamp = light && light.lampGlow > 0 && scene.find(piece => piece.id === 'lamp')
    if (lamp) drawLampPool(lamp, light.lampGlow)
    if (edit) {
      zone(0, floorLine - 8, 390, dock - floorLine, place)
      scene.sort((a, b) => Number(a.id === edit.selected) - Number(b.id === edit.selected) || a.y - b.y)
      for (const piece of scene) drawPiece(piece, false, light)
      shadeRoom(light, 0.25)
      return
    }
    zone(0, floorLine, 390, dock - floorLine, tapRoomFloor)
    const drops = floorDrops(scene)
    for (const drop of drops) {
      if (!drop.covered) scene.push(drop)
    }
    state.rats.forEach((pet, index) => {
      if (model.petRoom(state, pet) === state.room) scene.push(petFrame(pet, index))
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
        const faded = !obj.bowl && !obj.litter && targets.some(back =>
          back.coverId !== obj.id &&
          Math.abs(obj.x - back.x) < (obj.width + back.width) * 0.4 &&
          obj.y - obj.h < back.y - back.h * 0.18)
        drawPiece(obj, faded, light)
        if (obj.bowl || obj.litter) targets.push(obj)
      }
    }
    const bowls = targets.filter(obj => obj.bowl || obj.litter)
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

  function drawPiece(piece, faded, light) {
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
    if (id === 'lamp' && light && light.lampGlow > 0) drawLampShade(piece, light.lampGlow)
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
    if (!edit && id === 'stove' && state.room === 1) {
      zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, () => openStove(), faded)
      return
    }
    zone(x - width / 2 - 2, y - h - 3, width + 4, h + 10, (px, py) => startDrag(id, px, py), faded)
  }

  function editorControls() {
    const { layout, selected, fromStorage } = edit
    const ids = Object.keys(layout)
    const valid = ids.every(id => model.fits(layout, id, layout[id]))
    const name = model.pieceName(selected)
    raised(57, top + 6, 276, 72, 18)
    const direction = ['正面', '朝左', '背面', '朝右'][layout[selected].turn]
    label(rooms[state.room].name + '布置 · ' + name + ' · ' + direction, 195, top + 29, 17)
    label(valid ? '拖动家具，或选中后点地板摆放' : '家具挤在一起了，请挪开一点',
      195, top + 56, 14, valid ? ink : '#b53c29')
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
      zone(x - slot / 2, dock, slot, 40, () => { edit.selected = id })
    })
    if (showStoreBtn) {
      const stowCheck = model.canStorePiece(state, selected)
      raised(226, dock + 4, 60, 32, 15, stowCheck.ok ? '#f6e4c8' : '#ece7df')
      label('收纳', 256, dock + 21, 13, stowCheck.ok ? ink : '#9d8d83')
      zone(224, dock - 2, 64, 41, () => {
        const check = model.canStorePiece(state, selected)
        if (!check.ok) return toast(check.reason)
        const stored = model.storePiece(state, selected, state.room, now)
        if (!stored.ok) return toast(stored.reason)
        delete edit.layout[selected]
        const remain = Object.keys(edit.layout)
        edit.selected = remain[0] || rooms[state.room].furniture[0]
        warehouseBadge = true
        toast('已将 ' + stored.name + ' 收进仓库！')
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
    const rIdx = model.petRoom(state, pet)
    if (state.floors[rIdx].dirt >= data.sim.maxRoomDirt) return '帮我扫一扫吧～'
    if (!pet.wish.remaining && (pet.age < 14 || pet.age % 24 < 5)) return wishLine(pet)
    if (pet.age % 24 < 5) {
      const trait = data.traits[pet.traits && pet.traits.primary]
      if (trait && trait.idleLines && trait.idleLines.length) {
        return trait.idleLines[Math.floor(pet.age / 24) % trait.idleLines.length]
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
      if (res.rareEvent) showRareBanner(res.rareEvent)
      if (res.tierUnlock) handleTierUnlock(res.tierUnlock)
      if (res.milestones && res.milestones.length) handleFeedMilestones(res.milestones)
      const discoverTag = res.newlyDiscovered ? ' · 口味图鉴解锁！' : ''
      toast(state.rats[index].name + ' ' + tasteIcon + tasteLabel + '（好感+' + res.loveGain + '）' + discoverTag, 2400)
      const left = ownedFeedIds(tab)
      if (!left.includes(itemId)) feedTray.itemId = left[0] || null
      return
    }
    reaction = model.interactRat(state, index, now)
    if (!reaction) return
    if (reaction.rareEvent) showRareBanner(reaction.rareEvent)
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

  function petFrame(pet, index) {
    const motion = model.ratMotion(state, index, now)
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
    const order = hiding ? -1 : motion.onLitter ? 4 : (index === state.active ? 2 : 1)
    return {
      index, x, y, floorY, scale, arc, width, h, pose, region, tilt, right, bounce, lift, groundOffset,
      targetId: motion.targetId, coverId: hiding ? motion.targetId : null, roll,
      walking, serving, reacting, partnerReacting, order, behavior,
      bubbleText: motion.bubble, partnerRole: motion.partnerRole,
      onFurniture: !!motion.furniture,
      onLitter: !!motion.onLitter
    }
  }

  function drawPet(frame, overlays) {
    const { index, x, y, width, h, pose, right, bounce, walking, serving, reacting, partnerReacting, behavior, bubbleText } = frame
    const pet = state.rats[index]
    const lift = frame.lift
    oval(x, y + (frame.arc * jumpHeight - 3) * frame.scale, width * (0.43 - frame.arc * 0.18),
      (frame.onFurniture ? 4 : 7) * frame.scale, '#6e4c622c')
    rat(frame.region, x, y - lift + h * frame.groundOffset, h, right, bounce, frame.tilt)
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

  function shopTabs(y, tabs, active, select, main = false) {
    panelTabs(43, y, 304, tabs, active, select, !main)
  }

  function shopClock(minute) {
    return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  }

  function saleHours(sale) {
    return shopClock(sale.start) + ' – ' + (sale.start > sale.end ? '次日 ' : '') + shopClock(sale.end)
  }

  function shopArt(kind, id, x, y, size) {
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
    sprite(id, x, y + size * offset, size)
  }

  function shopItem(kind, id) {
    if (kind === 'rats') {
      const profile = profiles[id]
      const pet = state.rats.find(rat => rat.starter === id)
      return { ...profile, pet, price: model.adoptionPrice(state), status: pet ? '照顾中' : '',
        blocked: !pet && state.rats.length >= data.sim.maxRats ? '家庭已满' : '' }
    }
    if (kind === 'pack') return data.economy.foodPacks[id]
    if (kind === 'ingredient') return { ...data.ingredients[id], blocked: model.isKitchenUnlocked(state) ? '' : '需解锁厨房' }
    if (kind === 'snack') {
      const snack = data.snacks[id]
      return { ...snack, blocked: snack.tier > state.unlockedSnackTier ? 'Lv.' + snack.tier + ' 解锁' : '' }
    }
    const item = items[id]
    const owned = id in state.owned
    const room = model.furnitureRoom(id)
    let blocked = ''
    if (room >= state.unlocked) blocked = '需解锁' + rooms[room].name
    else if (!model.onSale(state, id)) blocked = shopClock(item.sale.start) + ' 开售'
    const status = owned ? (state.storedFurniture[id] ? '已入库' : '已拥有') : ''
    return { ...item, room, status, blocked: owned ? '' : blocked }
  }

  function itemCard(kind, id, item, index, y, cardHeight) {
    const x = 43 + index % 3 * 104
    const cy = y + Math.floor(index / 3) * (cardHeight + 9)
    const mid = x + 48
    const size = Math.min(64, cardHeight - 54)
    const bg = item.status ? '#eff4e7' : item.blocked ? '#f3eee8' : '#fff6e7'
    rect(x, cy + 2, 96, cardHeight, 15, '#a97e5822')
    rect(x, cy, 96, cardHeight, 15, bg, item.status ? '#babfa2' : '#dec6b3', 1)
    shopArt(kind, id, mid, cy + (cardHeight - 43) / 2, size)
    label(item.name, mid, cy + cardHeight - 36, item.name.length > 6 ? 11.5 : 12.5)
    return { mid, cy }
  }

  function shopGrid(kind, ids, y, cardHeight = 140) {
    ids.forEach((id, index) => {
      const item = shopItem(kind, id)
      const { mid, cy } = itemCard(kind, id, item, index, y, cardHeight)
      if (kind === 'furniture' && (id === 'foodBowl' || id === 'waterBowl') && !item.status) {
        rect(mid - 44, cy + 4, 34, 15, 7, '#e97a63')
        label('必备', mid - 27, cy + 12, 9.5, '#fffdf9')
      }
      const note = item.status || item.blocked
      if (note) {
        label(note, mid, cy + cardHeight - 15, 11.5, item.status ? '#50724e' : '#96644c')
      } else {
        rect(mid - 28, cy + cardHeight - 24, 56, 18, 9, '#f7e4be')
        icon(6, mid - 11, cy + cardHeight - 15, 18)
        label(item.price, mid + 8, cy + cardHeight - 14, 12, '#744723')
      }
      zone(mid - 48, cy, 96, cardHeight, () => {
        shopSelection = { kind, id }
        modal = 'shopDetail'
      })
    })
  }

  function shop(y) {
    icon(6, 56, y + 34, 24)
    label(state.coins, 72, y + 35, 14, ink, 'left')
    shopTabs(y + 55, data.economy.shopTabs, shopCategory, key => { shopCategory = key }, true)
    if (shopCategory === 'furniture') {
      shopTabs(y + 95, [{ key: false, name: '常驻家具' }, { key: true, name: '限时家具' }],
        limitedShop, key => { limitedShop = key })
      if (limitedShop) {
        const ids = Object.keys(items).filter(id => items[id].sale)
          .sort((a, b) => items[a].sale.start - items[b].sale.start)
        label('游戏时间  ' + shopClock(state.clock.minute) + '   ·   每日开放', 195, y + 150, 13, '#95583a')
        shopGrid('furniture', ids, y + 171, 123)
        if (!ids.length) label('暂无限时家具', 195, y + 234, 14, '#806c61')
        label('限时购买，拥有后可永久使用', 195, y + 454, 12, '#806c61')
      } else {
        const ids = rooms[state.room].furniture.filter(id => !items[id].sale)
        shopGrid('furniture', ids, y + 136, 90)
        const comfort = model.roomComfort(state)
        const bonus = comfort.giftReduce ? '产便加速 ' + comfort.giftReduce + ' 秒' : '满 ' + data.sim.comfortGiftStep + ' 加速产便'
        label('温馨度 ' + comfort.total + '  ·  ' + bonus, 195, y + 438, 12, '#547258')
      }
      button(117, y + 466, 156, '去其他房间', () => { modal = 'rooms' })
      return
    }
    if (shopCategory === 'toy') {
      shopGrid('toy', data.economy.toyShopItems, y + 104, 104)
      label('本房磨牙道具  ' + model.roomPropCount(state) + ' / ' + data.sim.maxRoomProps, 195, y + 454, 14, '#547258')
      label('球类存入仓库「家具」，磨牙道具存入「杂项」', 195, y + 480, 12, '#806c61')
      return
    }
    if (shopCategory === 'rats') {
      shopGrid('rats', profiles.map((_, i) => i), y + 104, 144)
      label('家庭成员  ' + state.rats.length + ' / ' + data.sim.maxRats, 195, y + 447, 13, '#547258')
      return
    }
    shopTabs(y + 95, [{ key: 'pack', name: '主粮' }, { key: 'snack', name: '零食' }, { key: 'ingredient', name: '食材' }],
      shopFoodSub, key => { shopFoodSub = key })
    if (shopFoodSub === 'pack') {
      shopGrid('pack', data.economy.foodPacks.map((_, i) => i), y + 139)
      label('主粮库存  ' + state.foodStock + ' 份', 195, y + 314, 14, '#547258')
      label('点食盆装入主粮，鼠鼠饿了会自动吃', 195, y + 339, 12, '#806c61')
    } else if (shopFoodSub === 'ingredient') {
      shopGrid('ingredient', model.ingredientIds, y + 136, 99)
      if (model.isKitchenUnlocked(state)) {
        button(95, y + 462, 200, '前往厨房烹饪', () => {
          if (state.room !== 1) switchRoom(1)
          openStove()
        })
      } else {
        button(95, y + 462, 200, '解锁厨房  ' + rooms[1].price + ' 枚', () => switchRoom(1))
      }
    } else {
      const info = model.totalLoveInfo(state)
      const progress = info.nextTier ? '下档需 ' + info.nextTier.loveRequired : '已全部解锁'
      label('家庭好感 ' + info.current + '  ·  历史最高 ' + info.peak + '  ·  ' + progress, 195, y + 146, 12, '#805a46')
      shopTabs(y + 163, data.snackTiers.map(t => ({ key: t.tier, name: 'Lv.' + t.tier })),
        shopSnackTier, key => { shopSnackTier = key })
      const tier = data.snackTiers[shopSnackTier - 1]
      const condition = info.tier >= tier.tier ? '永久开放' : '总好感达 ' + tier.loveRequired + ' 解锁'
      label(tier.name + '  ·  ' + condition, 195, y + 213, 12, '#547258')
      shopGrid('snack', model.snackIds.filter(id => data.snacks[id].tier === shopSnackTier), y + 233)
      if (info.warmBonus) label('温馨氛围加成  +1', 195, y + 402, 12, '#95583a')
    }
  }

  function shopDescription(kind, id, item) {
    if (kind === 'rats') {
      const pet = item.pet
      return [item.coat + '毛色  ·  ' + item.trait + '性格',
        pet ? pet.name + '正在' + rooms[model.petRoom(state, pet)].name : '领养后入住' + rooms[state.room].name,
        '家庭成员  ' + state.rats.length + ' / ' + data.sim.maxRats]
    }
    if (kind === 'pack') return ['每袋 ' + item.amount + ' 份主粮', '装入食盆后，鼠鼠饿了会自动吃', '主粮库存 ' + state.foodStock + ' 份']
    if (kind === 'ingredient') return [item.tags.join(' · '), '在厨房的奶油灶台制作鲜食', '库存 ' + (state.ingredients[id] || 0) + ' 份']
    if (kind === 'snack') {
      const unlock = data.snackTiers[item.tier - 1].loveRequired
      return [item.tags.join(' · '), item.desc,
        '好感 +' + item.love + '   饱食 +' + item.food + '   羁绊 +' + item.bond,
        item.blocked ? '家庭总好感达到 ' + unlock + ' 后永久解锁' : '库存 ' + (state.snacks[id] || 0) + ' 份']
    }
    if (item.repeatable) {
      return [item.tags.includes('cover') ? '可以躲藏，也能啃咬解压' : '啃咬解压，提升健康和好感',
        '可使用 ' + item.durability + ' 次  ·  本房已放 ' + model.roomPropCount(state, id) + ' 个',
        '购买后存入仓库「杂项」  ·  库存 ' + (state.miscStock[id] || 0)]
    }
    const location = item.shared ? model.sharedRoom(state, id) : item.room
    let where = item.bowl || item.litter ? '全家共用，购买后自动放在' + rooms[state.room].name : '购买后存入仓库，可随时取出摆放'
    if (item.status) where = state.storedFurniture[id] || location < 0 ? '已在仓库中' : '已摆在' + rooms[location].name
    if (item.bowl) {
      const bowl = state.bowls[item.bowl]
      return [item.bowl === 'food' ? '装入主粮后供鼠鼠自动进食' : '加满免费清水后供鼠鼠自动饮水',
        '同时可用 ' + model.bowlSeats[bowl.level] + ' 只  ·  余量 ' + bowl.amount + ' / ' + model.bowlCaps[bowl.level], where]
    }
    if (item.litter) return ['引导鼠鼠定点如厕，可收集便便和升级', '容量 ' + model.litterCount(state) + ' / ' + model.litterCapacity(state), where]
    if (kind === 'toy') {
      const bonus = data.furniture[id].playBonus
      return ['全家共用的永久玩具',
        '玩球后好感 +' + bonus.love + '   健康 +' + bonus.health + '   羁绊 +' + bonus.bond, where]
    }
    const lines = [rooms[item.room].name + '专属  ·  温馨度 +' + item.comfort]
    if (item.sale) lines.push('每日 ' + saleHours(item.sale) + '  ·  现在 ' + shopClock(state.clock.minute))
    if (id === 'lamp') lines.push('入夜后洒下暖光，照亮床边')
    else if (id === 'stove') lines.push('在厨房研发食谱、烹饪鲜食')
    else lines.push(item.tags.includes('rest') ? '鼠鼠可以在上面小睡' : '供鼠鼠探索的房间装饰')
    lines.push(where)
    return lines
  }

  function shopPurchase(kind, id, qty) {
    // 点击前已推进游戏时钟，再读一次开售状态，防止详情跨过停售时间。
    const item = shopItem(kind, id)
    if (item.blocked || item.status) return
    const missing = item.price * qty - state.coins
    if (missing > 0) return toast('开心便便还差 ' + missing + ' 枚')
    if (kind === 'rats') {
      if (!model.adopt(state, id)) return toast('暂时无法领养')
      modal = null
      reaction = null
      return toast('欢迎回家，' + item.name)
    }
    if (item.bowl || item.litter) {
      if (!model.buyContainer(state, id, now)) return toast('请先在「布置」中腾出空位')
      return toast('已将' + item.name + '放在' + rooms[state.room].name)
    }
    if (kind === 'pack') {
      if (model.buyFood(state, item.amount)) toast('买到 ' + item.amount + ' 份主粮')
      return
    }
    let bought
    if (kind === 'snack') bought = model.buySnack(state, id, qty)
    else if (kind === 'ingredient') bought = model.buyIngredient(state, id, qty)
    else bought = model.buyToStorage(state, id)
    if (!bought) return toast('暂时无法购买')
    warehouseBadge = true
    toast(item.name + ' ×' + qty + ' 已存入仓库')
  }

  function shopDetail(y) {
    const { kind, id } = shopSelection
    const item = shopItem(kind, id)
    icon(6, 56, y + 34, 24)
    label(state.coins, 72, y + 35, 14, ink, 'left')
    rect(43, y + 64, 304, 135, 19, '#f8ead8')
    shopArt(kind, id, 195, y + 131, 110)
    label(item.name, 195, y + 224, 20)
    const price = item.price ? (kind === 'rats' ? '领养 ' : '单价 ') + item.price + ' 枚' : '随房附送'
    label(price, 195, y + 250, 14, '#945529')
    const lines = shopDescription(kind, id, item)
    lines.forEach((text, index) => {
      label(text, 195, y + 312 + (index - (lines.length - 1) / 2) * 24, 12.5, '#71594e', 'center', false)
    })
    const byPack = kind === 'snack' || kind === 'ingredient'
    if (item.pet) {
      button(84, y + 379, 222, '去照顾' + item.pet.name, () => focusRat(item.pet.id))
    } else if (item.status || item.blocked) {
      button(84, y + 379, 222, item.status || item.blocked, null, false)
    } else if (byPack) {
      for (const qty of [1, 5]) {
        const cost = item.price * qty
        button(qty === 1 ? 43 : 199, y + 379, 148, '买 ' + qty + ' 份  ' + cost + ' 枚',
          () => shopPurchase(kind, id, qty), state.coins >= cost)
      }
    } else {
      const action = kind === 'rats' ? '领养' : '购买'
      button(84, y + 379, 222, action + '  ' + item.price + ' 枚', () => shopPurchase(kind, id, 1), state.coins >= item.price)
    }
    zone(100, y + 426, 190, 36, () => { modal = 'shop' })
    label('返回商店', 195, y + 444, 14, '#75574a')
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
    meter(136, y + 100, 186, Math.min(1, bowl.amount / capacity), food ? '#edb37a' : '#83bdd6')
    label('可同时' + (food ? '进食 ' : '饮水 ') + seats + ' 只' + next, 136, y + 127, 13, '#547258', 'left')
    label(food ? '食物库存 ' + state.foodStock + ' 份 · 商店购买' : '清水免费', 51, y + 169, 14, ink, 'left')
    label('拥有 ' + state.coins + ' 枚', 338, y + 169, 14, ink, 'right')
    const full = bowl.amount >= capacity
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
        if (info.totalRewards > 0) tags.push('金便×' + info.totalRewards)
        if (info.emptyFood) tags.push('食盆空')
        if (info.emptyWater) tags.push('水盆空')
        if (tags.length) {
          const urgent = info.needsAttention
          label(tags.slice(0, 2).join(' · '), 172, row + 64, 10.5, urgent ? '#b53c29' : '#945529', 'center', false)
        }
      }
      const action = index === state.room ? '在这里' : locked ? '解锁 ' + room.price : '前往'
      button(216, row + 20, 117, action, () => switchRoom(index), index !== state.room)
    })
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
    if (summary.totalPendingCoins > 0) {
      const extra = summary.newCoins > 0 ? '（本次新产 +' + summary.newCoins + '）' : ''
      rows.push({ icon: 6, text: '待收开心便便 +' + summary.totalPendingCoins + ' 枚' + extra, color: '#8f521f' })
    } else {
      rows.push({ icon: 6, text: '鼠鼠们睡得很香，快去摸摸它们吧', color: '#775c50' })
    }
    if (summary.mealsEaten > 0) {
      rows.push({ icon: 0, text: '自觉干饭 ' + summary.mealsEaten + ' 份主粮', color: '#547258' })
    }
    if (summary.grew && summary.grew.length) {
      const names = summary.grew.map(entry => entry.name + '长成' + entry.stage).join('、')
      rows.push({ icon: 7, text: names + '啦！', color: '#a04d46' })
    }
    if (summary.depletedProps > 0) {
      rows.push({ icon: 3, text: '啃完了 ' + summary.depletedProps + ' 件磨牙道具', color: '#85654e' })
    }
    if (rows.length < 2) {
      rows.push({ icon: 7, text: '离线期间已开启低代谢与整洁保护', color: '#547258' })
    }
    const visible = rows.slice(0, 4)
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
      button(172, y + 308, 172, '去收开心便便', () => {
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
    label('离线最多结算 4 小时 · 升级厕所可囤更多金便', 195, y + 368, 11.5, '#806a5e', 'center', false)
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
    rat(animationFrame(art.clips.happy, pet.coat, 0), 87, y + 138, 80, false)
    label(pet.name + ' · ' + model.stage(pet) + '花枝鼠', 153, y + 84, 18, ink, 'left')
    label(coatInfo.name + ' · ' + model.traitLabel(pet) + ' · ' + model.bondStage(pet), 153, y + 114, 13, ink, 'left', false)
    const hints = [
      [2, '点鼠鼠摸摸它，点底栏「投喂」逗鼠喂零食/鲜食。', '每只鼠口味自由随机，信息栏可查看饮食喜好！'],
      [6, '提升家庭总好感永久解锁 Lv.1~Lv.5 商店零食。', '解锁厨房点「奶油灶台」研发食谱与批量做菜！'],
      [0, '点底栏「仓库」统一管理家具、食材、食物与零食。', '布置模式可点「收纳」把家具收进仓库随时换装。'],
      [5, '睡觉时轻摸不吵醒，连点 2 下可轻轻叫醒！', '聪明鼠会躲猫猫，点中晃动尾巴有奖励。']
    ]
    hints.forEach(([pic, a, b], i) => {
      const row = y + 177 + i * 59
      icon(pic, 65, row + 6, 36)
      label(a, 91, row - 5, 12, ink, 'left')
      label(b, 91, row + 17, 12, ink, 'left', false)
    })
    label(saved ? '自动存档 · 离线最多结算 4 小时' : '设备存储不可用，本次进度无法保存', 195, y + 428, 13)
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

  function rosterCard(pet, x, y, h) {
    const selected = selectedRatId === pet.id
    const alert = needsAttention(pet)
    rect(x, y, 155, h, 15, selected ? '#e4efdb' : '#fff5df',
      selected ? '#63845e' : '#dfcdb8', selected ? 2 : 1)
    portrait(pet.coat, x + 33, y + h / 2, Math.min(24, h / 2 - 4))
    label(pet.name, x + 65, y + h / 2 - 10, 15, ink, 'left', true, pet === current() ? 58 : 82)
    label(alert ? status(pet) : model.traitLabel(pet), x + 65, y + h / 2 + 11, 12,
      alert ? '#ae4136' : '#507051', 'left')
    if (pet === current()) icon(7, x + 135, y + 18, 24)
    if (alert) {
      oval(x + 133, y + h / 2 + 11, 8, 8, '#d76254')
      label('!', x + 133, y + h / 2 + 12, 12, 'white')
    }
    zone(x, y, 155, h, () => {
      selectedRatId = pet.id
      partnerId = null
    })
  }

  function rosterDetails(y, h) {
    const pet = state.rats.find(entry => entry.id === selectedRatId) || current()
    const petIndex = state.rats.indexOf(pet)
    const isCurrent = pet === current()
    const coatInfo = data.coats[pet.coat] || data.coats[0]
    const summary = model.behaviorSummary(pet)
    const activity = model.ratStatusInfo(state, petIndex, now || state.time)
    rect(36, y, 318, h, 19, '#fffefa', '#e4d3bb')
    const tabs = [
      { key: 'stats', name: '状态与印记' },
      { key: 'tastes', name: '饮食喜好' },
      { key: 'friends', name: '伙伴关系' }
    ]
    panelTabs(45, y + 5, 300, tabs, rosterTab, key => { rosterTab = key })

    if (rosterTab === 'friends') return rosterFriends(pet, y + 38, h - 38)
    if (rosterTab === 'tastes') {
      rosterTastes(pet, y + 38, h - 38)
      const caption = (isCurrent ? '继续照顾' : '切换到') + pet.name
      button(75, y + h + 12, 240, caption, () => focusRat(pet.id), true)
      return
    }

    const bodyTop = y + 36
    const bodyH = h - 36
    const statsArea = Math.max(76, bodyH - 134)
    const rowHeight = statsArea / 4
    portrait(pet.coat, 70, bodyTop + 30, 21)
    label(pet.name, 102, bodyTop + 18, 17, ink, 'left', true, 55)
    const bondText = model.bondStage(pet)
    const bondEffect = model.bondBonus(pet)
    rect(162, bodyTop + 8, 72, 20, 10, '#f7e7d6')
    label(bondText, 198, bodyTop + 18, 10.5)
    zone(162, bodyTop + 6, 72, 24, () => toast(bondText + '（羁绊 ' + (pet.bond || 0) + '）：' + bondEffect.label, 2800))
    if (pet.generation > 0) {
      rect(240, bodyTop + 8, 30, 20, 10, '#dce8f5')
      label('G' + (pet.generation + 1), 255, bodyTop + 18, 10.5, '#4c6582')
    }
    if (isCurrent) label('照顾中', 320, bodyTop + 18, 11.5, '#527051')
    const petRoomName = rooms[model.petRoom(state, pet)].name
    label(model.stage(pet) + ' · ' + coatInfo.name + ' · ' + model.traitLabel(pet) + ' · 在' + petRoomName, 102, bodyTop + 39, 11.5, '#84695c', 'left')
    label(activity.label + ' · 精力 ' + activity.energy, 102, bodyTop + 56, 11,
      activity.sleeping ? '#5a6f92' : '#527051', 'left', false)
    line([[51, bodyTop + 68], [339, bodyTop + 68]], '#efe3cf', 1)
    stats.forEach(([key, name, pic, color], i) => {
      const cy = bodyTop + 72 + (i + 0.5) * rowHeight
      const danger = model.needsCare(pet, key)
      icon(pic, 64, cy, Math.min(20, rowHeight))
      label(name, 96, cy + 1, 12.5)
      meter(124, cy - 4, 166, pet[key] / 100, danger ? '#e98b77' : color)
      label(Math.round(pet[key]), 332, cy + 1, 12.5, danger ? '#ad3c2a' : ink, 'right')
    })

    const badgeTop = bodyTop + 75 + statsArea
    line([[51, badgeTop], [339, badgeTop]], '#efe3cf', 1)
    label('行为印记 · 稀有 ' + summary.discoveredRare.length + '/' + summary.totalRare +
      ' · 性格 ' + summary.discoveredTraits.length, 52, badgeTop + 13, 10.5, '#7a6357', 'left')
    summary.rareList.forEach((def, idx) => {
      const unlocked = pet.discovered && pet.discovered.includes(def.id)
      const bx = 50 + idx * 73
      const by = badgeTop + 24
      rect(bx, by, 68, 22, 11, unlocked ? '#f8e2ad' : '#f1ebe2', unlocked ? '#c79b47' : '#d8c8b6', 1)
      label(unlocked ? def.name : '???', bx + 34, by + 11, 10, unlocked ? '#6c491d' : '#9c8a7e')
      zone(bx, by - 2, 68, 26, () => toast(def.name + '：' + def.hint, 2800))
    })

    const caption = (isCurrent ? '继续照顾' : '切换到') + pet.name
    button(75, y + h + 12, 240, caption, () => focusRat(pet.id), true)
  }

  function rosterFriends(pet, y, h) {
    const friends = model.friendList(state, pet)
    if (!friends.length) {
      portrait(pet.coat, 195, y + h * 0.29, 30)
      label('给' + pet.name + '找个玩伴吧', 195, y + h * 0.57, 16)
      label('一起吃饭、理毛和贴贴睡都能增进感情', 195, y + h * 0.75, 12, '#806a5e', 'center', false)
      button(75, y + h + 12, 240, '去看看花枝鼠', () => {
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
    label('亲密度 ' + friend.points + ' / ' + goal.minPoints, 55, bar, 12, '#8d4c50', 'left')
    const next = friend.next ? '下阶段 · ' + goal.name : '亲密度已满'
    label(next, 335, bar, 11.5, '#70594d', 'right')
    meter(55, bar + 11, 280, friend.points / goal.minPoints, '#e19996')
    const detail = bar + (compact ? 32 : 43)
    const counts = [ ['理毛', friend.social_groom], ['贴贴睡', friend.cuddle_pile], ['同餐', friend.meal], ['派对', friend.party] ]
    label(counts.map(([name, count]) => name + ' ' + (count || 0)).join('   ·   '), 195, detail, 12, ink)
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
        label(groom || (groomGain ? '亲密度 +' + groomGain : '帮忙梳毛'), 117, statusY, 11.5, ink)
        label(cuddle || (cuddleGain ? '亲密度 +' + cuddleGain : '一起打盹'), 273, statusY, 11.5, ink)
      }
      invite(44, 146, '理毛', 'social_groom', groom)
      invite(200, 146, '贴贴睡', 'cuddle_pile', cuddle)
    }
  }

  function rosterTastes(pet, y, h) {
    const snackSum = model.tasteSummary(pet, 'snack')
    const dishSum = model.tasteSummary(pet, 'dish')
    const kitchenOpen = model.isKitchenUnlocked(state)
    const subTabs = [
      { key: 'snack', name: '零食喜好 (' + snackSum.found + '/' + snackSum.total + ')' },
      { key: 'dish', name: '食物喜好 (' + dishSum.found + '/' + dishSum.total + ')' }
    ]
    subTabs.forEach((entry, idx) => {
      const sx = 48 + idx * 149
      const active = rosterTasteSub === entry.key
      const locked = entry.key === 'dish' && !kitchenOpen
      rect(sx, y + 2, 145, 22, 11, active ? '#f6d8a8' : (locked ? '#ece7e1' : '#f5ede4'),
        active ? '#c18f4c' : '#d6bdb0', 1)
      label(entry.name, sx + 72.5, y + 13, 10.5, active ? '#6a461c' : (locked ? '#9d8e84' : ink))
      zone(sx, y, 145, 26, () => {
        if (locked) toast('解锁厨房后开启鲜食食物喜好图鉴！')
        else rosterTasteSub = entry.key
      })
    })

    const isSnack = rosterTasteSub === 'snack'
    const activeSum = isSnack ? snackSum : dishSum
    const c = activeSum.counts
    const statLine = '已探明 💖' + c.favorite + '  💛' + c.like + '  🤍' + c.neutral + '  💦' + c.dislike
    label(statLine, 52, y + 36, 11, '#7a6357', 'left')
    if (activeSum.title) {
      rect(246, y + 26, 94, 20, 10, '#fae6b8', '#c79b47', 1)
      label(activeSum.title, 293, y + 36, 10, '#6c491d')
    }

    const ids = isSnack ? model.snackIds : model.signatureDishIds
    const discovered = isSnack ? (pet.snackDiscovered || []) : (pet.dishDiscovered || [])
    const tastes = isSnack ? (pet.snackTastes || {}) : (pet.dishTastes || {})
    const cols = 5
    const cellW = 56
    const rows = Math.ceil(ids.length / cols)
    const cellH = Math.min(54, Math.floor((h - 70) / rows) - 6)
    ids.forEach((id, idx) => {
      const col = idx % cols
      const rowIdx = Math.floor(idx / cols)
      const cx = 48 + col * 60
      const cy = y + 50 + rowIdx * (cellH + 6)
      const found = discovered.includes(id)
      const taste = found ? tastes[id] : null
      const cfg = taste ? data.sim.tasteMultipliers[taste] : null
      const item = isSnack ? data.snacks[id] : data.dishes[id]
      rect(cx, cy, cellW, cellH, 10, found ? cfg.bg : '#f2ece4', found ? cfg.border : '#d8c9b8', 1.1)
      if (found) {
        label(cfg.icon, cx + cellW / 2, cy + cellH * 0.29, 13)
        label(item.shortName || item.name, cx + cellW / 2, cy + cellH * 0.74, 9.5, cfg.text)
        zone(cx, cy, cellW, cellH, () => toast(item.name + '：' + cfg.icon + ' ' + cfg.label + '（' + item.tags.join('·') + '）', 2400))
      } else {
        label('?', cx + cellW / 2, cy + cellH * 0.32, 15, '#a59387')
        label('未知', cx + cellW / 2, cy + cellH * 0.75, 9, '#a59387', 'center', false)
        zone(cx, cy, cellW, cellH, () => toast('喂给 ' + pet.name + ' 即可揭晓喜好！', 1800))
      }
    })

    const clueY = y + h - 15
    if (activeSum.clue) {
      label(activeSum.clue, 195, clueY, 10.5, '#547258')
    } else {
      label('羁绊达 25（渐渐熟悉）解锁未发现最爱的风味线索', 195, clueY, 10.5, '#8c7567', 'center', false)
    }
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
    limitedShop = false
    modal = 'shop'
  }

  function warehouseKitchen() {
    if (!model.isKitchenUnlocked(state)) {
      targetRoom = 1
      modal = 'unlock'
      return
    }
    if (state.room !== 1) switchRoom(1)
    openStove()
  }

  function warehouseBowl() {
    const loc = model.bowlRoom(state, 'foodBowl')
    if (loc < 0) {
      warehouseShop('furniture')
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
        lines: ['采购单价 ' + item.price + ' 枚', '在奶油灶台搭配食材制作鲜食'], action: '去厨房烹饪', use: warehouseKitchen }
    }
    if (warehouseTab === 'snack' || warehouseTab === 'food') {
      const snack = warehouseTab === 'snack'
      const kind = snack ? 'snack' : 'dish'
      const item = snack ? data.snacks[id] : data.dishes[id]
      const count = snack ? state.snacks[id] : state.dishes[id]
      const note = snack ? 'Lv.' + item.tier + ' · ' + item.tags[0] : '饱食 +' + item.food
      const lines = [item.tags.join(' · '), item.desc, '好感 +' + item.love + '   饱食 +' + item.food + '   健康 +' + item.health]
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
      lines: shopDescription(kind, id, shopItem(kind, id)).slice(0, -1),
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
      const { mid, cy } = itemCard(item.kind, item.id, item, index, y + 98, 104)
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
      button(43, actionY, 146, '去买食材', () => warehouseShop('food', 'ingredient'))
      button(201, actionY, 146, model.isKitchenUnlocked(state) ? '去厨房烹饪' : '解锁厨房(' + rooms[1].price + '枚)', warehouseKitchen)
    } else if (warehouseTab === 'food') {
      button(95, actionY, 200, model.isKitchenUnlocked(state) ? '去奶油灶台做菜' : '解锁厨房开启烹饪', warehouseKitchen)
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
    label('开心便便余额：' + state.coins + ' 枚', 62, y + 54, 12.5, ink, 'left', false)
    label('食谱研发进度：' + recipeCount + ' / ' + model.signatureDishIds.length + ' 道招牌菜', 62, y + 78, 12.5, ink, 'left', false)
    label('零食最高解锁：Lv.' + loveInfo.tier + '（历史最高总好感 ' + loveInfo.peak + '）', 62, y + 102, 12.5, ink, 'left', false)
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

    label('点击仓库食材放入灶台（不限顺序 · 零失败保底）', 195, y + 244, 11, '#7a6357', 'center', false)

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

    button(105, y + 444, 180, '去商店补充食材', () => {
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
      label('研发 ' + goals + ' 道菜还有额外开心便便奖励', 195, y + 394, 11.5, '#547258', 'center', false)
      return
    }

    const dish = data.dishes[batchDishId]
    const maxC = model.maxCraftable(state, batchDishId)
    if (maxC > 0 && batchQty > maxC) batchQty = maxC
    if (batchQty < 1) batchQty = 1
    rect(43, y + 298, 304, 184, 15, '#fdf7ea', '#d8c2a5', 1.2)
    drawDishArt(batchDishId, 76, y + 332, 42)
    label(dish.name, 106, y + 318, 15, ink, 'left')
    label('饱食+' + dish.food + ' 健康+' + dish.health + ' 好感+' + dish.love, 106, y + 338, 11, '#547258', 'left', false)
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
      toast('批量制作完成！获得 ' + res.dish.name + ' ×' + res.count, 2600)
      const nextMax = model.maxCraftable(state, batchDishId)
      batchQty = nextMax > 0 ? Math.min(batchQty, nextMax) : 1
    } : () => {
      shopCategory = 'food'
      shopFoodSub = 'ingredient'
      modal = 'shop'
    }, maxC > 0)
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

  function closeButton(x, y, onClose = () => { modal = null }) {
    raised(x - 17, y - 17, 34, 34, 17, '#efcec4')
    for (const d of [-1, 1]) line([[x - 6, y - 6 * d], [x + 6, y + 6 * d]], ink, 1.8)
    zone(x - 22, y - 22, 44, 44, onClose)
  }

  function resetBookPage() {
    bookPage = 0
    bookEntry = null
  }

  function entryTime(entry) {
    const hour = String(Math.floor(entry.minute / 60)).padStart(2, '0')
    const minute = String(entry.minute % 60).padStart(2, '0')
    return '第' + entry.day + '天 ' + hour + ':' + minute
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
    oval(x + width / 2, y + height * 0.8, width * 0.45, height * 0.17, room.rug[0])
    oval(x + width / 2, y + height * 0.8, width * 0.42, height * 0.14, room.rug[2])
    if (entry.dish && data.dishes[entry.dish]) drawDishArt(entry.dish, x + width / 2, y + height * 0.62, height * 0.62)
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
      rat(frame, cx, feet, Math.min(size, spacing * 1.35 * frame.crop[3] / frame.crop[2]), cx < x + width / 2)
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

  function bookDetail(entry, y, entries) {
    const index = entries.indexOf(entry)
    if (entry.photo) {
      rect(46, y + 99, 298, 189, 11, '#fffefa', '#dac4ae')
      memoryPicture(entry, 53, y + 106, 284, 175)
      bookButton(211, y + 419, 128, entry.starred ? '★ 已收藏' : '☆ 收藏', () => {
        entry.starred = !entry.starred
        if (bookTab === 'album' && bookStars && !entry.starred) bookEntry = null
      }, entry.starred)
    } else {
      rect(46, y + 99, 298, 189, 11, '#f5e9d7')
      if (entry.subjects.length) portrait(entry.subjects[0].coat, 195, y + 189, 48)
      else label(rooms[entry.room].name, 195, y + 189, 20)
    }
    label(entry.title, 195, y + 309, 18)
    label(entryTime(entry) + '  ·  ' + rooms[entry.room].name, 195, y + 333, 12, '#806755')
    bookLines(entry.text, 54, y + 357, 21, 3, 13)
    bookButton(51, y + 419, 128, '返回列表', () => { bookEntry = null })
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
      return album ? entry.photo && (!bookStars || entry.starred) : entry.diary
    })
    const selected = entries.find(entry => entry.id === bookEntry)
    if (selected) return bookDetail(selected, y, entries)
    const pages = Math.ceil(entries.length / 4)
    bookPage = Math.max(0, Math.min(bookPage, pages - 1))
    bookButton(45, y + 96, 143, (filter ? filter.name : '全家') + '  ›', () => {
      bookFilter = (bookFilter + 1) % (state.rats.length + 1)
      resetBookPage()
    })
    if (album) {
      bookButton(195, y + 96, 73, '★ 收藏', () => { bookStars = !bookStars; resetBookPage() }, bookStars)
      bookButton(274, y + 96, 71, '随手拍', () => {
        const poses = model.ratsInRoom(state).map(({ pet, index }) => petFrame(pet, index).pose)
        const result = model.takePhoto(state, poses)
        if (!result.entry) return toast(result.text)
        state.journal.unread = false
        bookStars = false
        bookFilter = 0
        bookPage = 0
        bookEntry = result.entry.id
      })
    } else label('共 ' + entries.length + ' 条', 331, y + 111, 13, '#806a5e', 'right')
    if (!entries.length) {
      portrait((filter || current()).coat, 195, y + 250, 36)
      label(album && bookStars ? '打开照片，点星星收藏' : '还没有记录，一起去玩吧', 195, y + 324, 14)
    }
    entries.slice(bookPage * 4, bookPage * 4 + 4).forEach((entry, i) => {
      const open = () => { bookEntry = entry.id }
      if (album) {
        const x = 45 + i % 2 * 154
        const row = y + 138 + Math.floor(i / 2) * 158
        raised(x, row, 146, 149, 11, '#fffefa')
        memoryPicture(entry, x + 6, row + 6, 134, 91)
        label(entry.title, x + 73, row + 113, 13.5)
        label(entryTime(entry), x + 73, row + 133, 11, '#886c57', 'center', false)
        if (entry.starred) label('★', x + 125, row + 21, 19, '#b87429')
        zone(x, row, 146, 149, open)
      } else {
        const row = y + 138 + i * 79
        line([[56, row + 8], [56, row + 74]], '#dfc4a3', 1.5)
        oval(56, row + 12, 4, 4, entry.photo ? '#db8c7a' : '#99ac86')
        label(entryTime(entry), 68, row + 12, 11.5, '#846a57', 'left')
        label(entry.title, 332, row + 12, 12.5, '#507051', 'right')
        bookLines(entry.text, 68, row + 38, 20, 2, 13)
        label('›', 340, row + 46, 18, outline)
        zone(43, row, 304, 76, open)
      }
    })
    bookPager(y + 477, bookPage, pages, page => { bookPage = page })
  }

  function dialog() {
    ctx.fillStyle = '#443c488c'
    ctx.fillRect(0, 0, 390, height)
    zones = []
    const close = () => {
      if (modal === 'shopDetail') modal = 'shop'
      else if (modal === 'warehouseDetail') modal = 'warehouse'
      else modal = null
    }
    zone(0, 0, 390, height, close)
    if (modal === 'roster') return roster()

    const titles = {
      shop: rooms[state.room].name + '小铺',
      shopDetail: shopCategory === 'rats' ? '领养详情' : '商品详情',
      warehouse: '小家仓库',
      warehouseDetail: '物品详情',
      wishes: '鼠鼠心愿',
      journal: '鼠鼠回忆录',
      stove: '奶油灶台 · 烹饪工坊',
      info: '照顾指南',
      rooms: '我的小家',
      welcomeBack: '欢迎回家',
      unlock: '解锁' + rooms[targetRoom].name
    }
    const h = {
      shop: 514,
      shopDetail: 474,
      warehouse: 500,
      warehouseDetail: 474,
      wishes: 390,
      journal: 500,
      stove: 500,
      foodBowl: 254,
      waterBowl: 254,
      litterBox: 254,
      info: 463,
      rooms: 356,
      welcomeBack: 392,
      unlock: 370
    }[modal]
    const y = Math.max(top, (height + top - bottom - h) / 2)

    zone(26, y, 338, h, () => {})
    raised(26, y, 338, h, 25)
    label(titles[modal] || items[modal].name, 195, y + 35, 22)
    closeButton(328, y + 33, close)

    if (modal === 'info') info(y)
    if (modal === 'rooms') roomList(y)
    if (modal === 'welcomeBack') welcomeBackPanel(y)
    if (modal === 'shop') shop(y)
    if (modal === 'shopDetail') shopDetail(y)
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

  function drawWindowLight(light, roomId, wallY, scale) {
    const { dawn, dusk, moonlight } = light
    if (!windowArt[roomId] || dawn + dusk + moonlight === 0) return
    const [left, windowTop, w, h] = windowArt[roomId]
    const y = wallY + windowTop * scale
    const scaleY = h * scale / 90
    // 短屏上让日月落在房间牌下方，仍在窗台上方。
    const minY = Math.min(54, (top + 119 - y) / scaleY)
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
    drawBoards()
    drawRug()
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
      drawWindowLight(light, roomDef.id, start - wall * scale, scale)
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
    if (stoveCooking && now >= stoveCooking.end) {
      const slots = stoveCooking.slots
      stoveCooking = null
      const res = model.cook(state, slots, now)
      if (res.ok) {
        stoveSlots = []
        if (res.newRecipe) {
          warehouseBadge = true
          batchDishId = res.dish.id
          const msText = res.recipeMilestone ? ' · 食谱奖励 +' + res.recipeMilestone.coins : ''
          showGoldenBanner('解锁新食谱：' + res.dish.name + '！' + msText, 4000)
        }
        toast('出锅啦！获得 ' + res.dish.name + ' ×1，已存入仓库', 2600)
        persist()
      } else {
        toast(res.text)
      }
    }
    tick()
    if (now - lastSave > 5000) persist()
    zones = []
    const timeInfo = model.timeInfo(state)
    const light = data.sim.enableDayNightLighting ? timeInfo : null
    drawRoom(light)
    drawScene(light)
    if (edit) {
      editorControls()
    } else if (modal) {
      dialog()
    } else {
      header(timeInfo)
      controls()
    }
    if (modal === 'wishes') return
    if (wishNotice && now < wishNotice.end && !modal && !edit) {
      const y = feedTray ? height - bottom - 175 : dock - 28
      raised(37, y - 18, 316, 36, 18, '#ffe8e0', '#c26e652a')
      icon(7, 60, y, 25)
      label(wishNotice.text, 204, y, 13, '#854c45')
    }
    const showBanner = modal !== 'journal' && rareBanner && now < rareBanner.end
    const noticeY = top + (modal ? 22 : edit ? 107 : 136)
    if (showBanner) {
      const bannerY = noticeY
      raised(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b4755')
      rect(22, bannerY - 20, 346, 40, 20, '#fff3cf', '#c79b47', 1.5)
      label(rareBanner.text, 195, bannerY + 1, 13, '#6b471b', 'center', true, 320)
    }
    if (now < messageEnd) {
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
    const lift = walking ? Math.abs(Math.sin(now / 90 + index)) * 3 : 0
    // 摇尾帧后爪落在第 90 行，底部 38 像素留给扫向前景的尾尖。
    const groundOffset = pose === 'tail_wag' ? 38 / 128 : 0
    return { pose, elapsed, bounce, tilt, arc, lift, groundOffset, reach, roll }
  }

  return { sample, frameIndex, animationFrame, jumpHeight, popcornPeak, favoriteDelay }
}

if (typeof module !== 'undefined') module.exports = createGame

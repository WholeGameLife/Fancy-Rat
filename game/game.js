'use strict'

// 微信小游戏使用首个 Canvas 上屏，网页预览复用同一套绘制与输入。
;(function boot() {
  const wechat = typeof wx !== 'undefined' && typeof wx.createCanvas === 'function'
  const canvas = wechat ? wx.createCanvas() : document.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const model = wechat ? require('./model.js')() : createModel()
  const start = wechat ? require('./play.js') : createGame
  const key = 'rat-home-v1'
  let game
  let visible = true
  let lastFrame = 0
  let finger = null
  let unit

  function resize() {
    const info = wechat ? (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()) : null
    const width = wechat ? info.windowWidth : canvas.clientWidth
    const height = wechat ? info.windowHeight : canvas.clientHeight
    const ratio = Math.min(3, wechat ? info.pixelRatio : Math.max(2, window.devicePixelRatio))
    unit = width / 390
    const capsule = wechat && wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
    const top = capsule ? capsule.bottom + 4 : (info && info.statusBarHeight) || 0
    const bottom = info && info.safeArea ? Math.max(0, height - info.safeArea.bottom) : 0
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.scale(canvas.width / 390, canvas.width / 390)
    game.resize(height / unit, top / unit, bottom / unit)
  }

  function save(state) {
    try {
      const data = JSON.stringify(state)
      if (wechat) wx.setStorageSync(key, data)
      else localStorage.setItem(key, data)
    } catch (error) {
      console.warn('本地保存失败', error)
      return false
    }
    return true
  }

  function load() {
    try {
      return wechat ? wx.getStorageSync(key) : localStorage.getItem(key)
    } catch (error) {
      console.warn('本地存档不可用', error)
    }
  }

  function frame() {
    if (!visible) return
    const now = Date.now()
    if (now - lastFrame >= 32 || now < lastFrame) {
      game.draw(now)
      lastFrame = now
    }
    requestAnimationFrame(frame)
  }

  function hide() {
    finger = null
    game.release(true)
    visible = false
    game.persist()
  }

  function show() {
    if (visible) return
    visible = true
    frame()
  }

  function postcard(title, paint, notify) {
    try {
      const card = wechat ? wx.createCanvas() : document.createElement('canvas')
      card.width = 1000
      card.height = 800
      const target = card.getContext('2d')
      target.scale(2, 2)
      paint(target)
      if (wechat) {
        card.toTempFilePath({
          fileType: 'png',
          success: ({ tempFilePath }) => {
            if (!wx.shareAppMessage) return notify('当前微信版本暂不支持分享')
            wx.shareAppMessage({ title: '养鼠鼠 · ' + title, imageUrl: tempFilePath })
          },
          fail: () => notify('生成明信片失败，请稍后再试')
        })
      } else {
        const link = document.createElement('a')
        link.download = '小家来信-' + title + '.png'
        link.href = card.toDataURL('image/png')
        link.click()
      }
    } catch (error) {
      notify(error.name === 'SecurityError' ? '请通过本地 HTTP 服务打开网页后再保存' : '当前设备无法导出明信片')
    }
  }

  function run(images) {
    const platform = { postcard, makeCanvas: () => wechat ? wx.createCanvas() : document.createElement('canvas') }
    if (wechat) {
      platform.cloud = require('./cloud.js')(wx, model, raw => {
        const restored = model.restore(raw, Date.now(), true)
        if (!restored || !save(restored)) return false
        finger = null
        game = start(ctx, images, model, JSON.stringify(restored), save, platform)
        resize()
        return true
      })
    }
    game = start(ctx, images, model, load(), save, platform)
    resize()
    if (wechat) {
      wx.onTouchStart(event => {
        const touch = event.touches[0]
        if (!touch || finger !== null) return
        finger = touch.identifier
        game.tap(touch.clientX / unit, touch.clientY / unit)
      })
      wx.onTouchMove(event => {
        const touch = event.touches.find(t => t.identifier === finger)
        if (touch) game.move(touch.clientX / unit, touch.clientY / unit)
      })
      wx.onTouchEnd(event => {
        const touch = event.changedTouches.find(t => t.identifier === finger)
        if (!touch) return
        game.move(touch.clientX / unit, touch.clientY / unit)
        game.release()
        finger = null
      })
      wx.onTouchCancel(() => {
        game.release(true)
        finger = null
      })
      wx.onHide(hide)
      wx.onShow(show)
      if (wx.onWindowResize) wx.onWindowResize(resize)
    } else {
      const point = event => {
        const rect = canvas.getBoundingClientRect()
        const unit = rect.width / 390
        return [(event.clientX - rect.left) / unit, (event.clientY - rect.top) / unit]
      }
      canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || finger !== null) return
        finger = event.pointerId
        canvas.setPointerCapture(finger)
        game.tap(...point(event))
      })
      canvas.addEventListener('pointerup', event => {
        if (event.pointerId !== finger) return
        game.move(...point(event))
        game.release()
        finger = null
      })
      canvas.addEventListener('lostpointercapture', event => {
        if (event.pointerId !== finger) return
        game.release(true)
        finger = null
      })
      canvas.addEventListener('pointermove', event => {
        if (event.pointerId === finger) game.move(...point(event))
        canvas.style.cursor = game.hit(...point(event)) ? 'pointer' : 'default'
      })
      window.addEventListener('resize', resize)
      window.addEventListener('pagehide', hide)
      window.addEventListener('pageshow', show)
      document.addEventListener('visibilitychange', () => document.hidden ? hide() : show())
    }
    frame()
  }

  function image(path) {
    return new Promise((resolve, reject) => {
      const bitmap = wechat ? wx.createImage() : new Image()
      bitmap.onload = () => resolve(bitmap)
      bitmap.onerror = () => reject(new Error('素材加载失败 ' + path))
      bitmap.src = (wechat ? '' : 'game/') + 'assets/' + path
    })
  }

  function loadFurniture() {
    if (!wechat || !wx.loadSubpackage) return Promise.resolve()
    return new Promise((resolve, reject) => {
      wx.loadSubpackage({ name: 'furniture', success: resolve, fail: reject })
    })
  }

  async function loadImages() {
    const furniture = loadFurniture()
    const images = {}
    await Promise.all(Object.entries(model.data.art.assets).map(async ([id, asset]) => {
      if (asset.path.startsWith('furniture/')) await furniture
      images[id] = await image(asset.path)
    }))
    return images
  }

  if (wechat && wx.showLoading) wx.showLoading({ title: '正在布置小家' })
  loadImages().then(run).catch(error => {
    console.error(error)
    ctx.fillStyle = '#744320'
    ctx.font = '14px sans-serif'
    ctx.fillText('小家加载失败，请重新打开游戏', 14, 65)
  }).then(() => {
    if (wechat && wx.hideLoading) wx.hideLoading()
  })
})()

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

  function run(images) {
    game = start(ctx, images, model, load(), save)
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

  const assets = [
    'living.jpg', 'kitchen.jpg', 'bedroom.jpg', 'rat.png', 'items.png', 'pieces.png',
    'side.png', 'back.png', 'friends.png', 'idle.png'
  ]
  Promise.all(assets.map(image)).then(bitmaps => {
    const images = {}
    assets.forEach((path, i) => { images[path.split('.')[0]] = bitmaps[i] })
    run(images)
  }).catch(error => {
    console.error(error)
    ctx.fillStyle = '#744320'
    ctx.font = '14px sans-serif'
    ctx.fillText('小家加载失败，请重新打开游戏', 14, 65)
  })
})()

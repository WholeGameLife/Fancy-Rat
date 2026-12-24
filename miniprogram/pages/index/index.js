'use strict';

const { FancyRatGameEngine, STORAGE_KEY } = require('../../engine/gameEngine.js');
const { FancyRatSceneRenderer, createTextureLoader } = require('../../engine/sceneRenderer.js');
const GameHud = require('../../engine/gameHud.js');

Page({
  data: { controls: [], markers: [] },

  onLoad() {
    this.engine = new FancyRatGameEngine(this.loadState());
    this.renderer = new FancyRatSceneRenderer(this.engine);
    this.hud = new GameHud(this.engine, this.renderer, () => this.saveState());
    const device = wx.getDeviceInfo ? wx.getDeviceInfo() : wx.getSystemInfoSync();
    if (device.platform === 'devtools') {
      this.hud.extraSetting = { label: '调试工具', tap: () => this.showDebugTools() };
    }
    this.pinchDist = 0;
    this.rafId = null;
  },

  onReady() {
    this.initCanvas();
  },

  onShow() {
    const app = getApp();
    if (app && app.globalData && app.globalData.lastHideAt) {
      this.engine.settleOfflineSince(app.globalData.lastHideAt, Date.now());
      app.globalData.lastHideAt = 0;
      this.hud.changed = true;
    }
    this.visible = true;
    if (this.canvas) this.startLoop();
  },

  onHide() {
    this.visible = false;
    this.stopLoop();
    this.onCanvasTouchCancel();
    this.saveState();
  },

  onResize() {
    if (this.canvas) this.initCanvas();
  },

  onUnload() {
    this.visible = false;
    this.stopLoop();
    this.saveState();
  },

  loadState() {
    try {
      const raw = wx.getStorageSync(STORAGE_KEY);
      if (raw && Array.isArray(raw.rooms) && raw.rooms.length) return raw;
    } catch (err) {
      console.warn('读取存档失败', err);
    }
    return null;
  },

  saveState() {
    try {
      this.engine.state.lastSettledAt = Date.now();
      wx.setStorageSync(STORAGE_KEY, this.engine.state);
    } catch (err) {
      console.warn('保存进度失败', err);
    }
  },

  initCanvas() {
    const query = wx.createSelectorQuery();
    query.select('#sceneCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res || !res[0] || !res[0].node) return;
      this.stopLoop();
      const { node: canvas, width, height } = res[0];
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
      const safe = win.safeArea || { top: 24, bottom: height };
      const top = Math.max(safe.top + 6, menu && menu.bottom ? menu.bottom + 6 : 60);
      const bottom = Math.max(12, height - safe.bottom + 4);
      const dpr = Math.min(win.pixelRatio || 2, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      if (this.canvas !== canvas) {
        this.renderer.texture = createTextureLoader(() => canvas.createImage(), '/assets/ui/');
        this.canvas = canvas;
      }
      this.ctx = canvas.getContext('2d');
      this.ctx.scale(dpr, dpr);
      this.hud.resize(width, height, top, bottom);
      this.startLoop();
    });
  },

  startLoop() {
    if (!this.visible || this.rafId !== null) return;
    let last = Date.now();
    let lastMarkerUpdate = 0;
    const frame = () => {
      const now = Date.now();
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
      last = now;
      this.engine.tick(dt);
      this.renderer.render(this.ctx, dt);
      this.syncControls();
      // Send moving bubbles independently of the much larger static interface.
      if (now - lastMarkerUpdate >= 32) {
        const markers = this.hud.markers();
        const key = JSON.stringify(markers);
        if (this.markerKey !== key) {
          this.markerKey = key;
          this.setData({ markers });
        }
        lastMarkerUpdate = now;
      }
      this.rafId = this.canvas.requestAnimationFrame(frame);
    };
    this.rafId = this.canvas.requestAnimationFrame(frame);
  },

  stopLoop() {
    if (this.rafId !== null) this.canvas.cancelAnimationFrame(this.rafId);
    this.rafId = null;
  },

  syncControls() {
    if (this.hud.refresh()) this.setData({ controls: this.hud.controls });
  },

  onControlTap(e) {
    this.hud.tap(e.currentTarget.dataset.id);
    this.syncControls();
  },

  onCanvasTouchStart(e) {
    const { touches } = e;
    if (touches.length === 1) {
      this.renderer.beginGesture(touches[0].clientX, touches[0].clientY);
    } else {
      this.onCanvasTouchCancel();
      this.onCanvasTouchMove(e);
    }
  },

  onCanvasTouchMove(e) {
    const { touches } = e;
    if (touches.length === 1) {
      this.renderer.moveGesture(touches[0].clientX, touches[0].clientY);
    } else if (touches.length >= 2) {
      this.renderer.cancelGesture();
      const dist = Math.hypot(touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY);
      if (this.pinchDist > 10 && dist > 10) this.renderer.zoomBy(dist / this.pinchDist);
      this.pinchDist = dist;
    }
  },

  onCanvasTouchCancel() {
    this.pinchDist = 0;
    this.renderer.cancelGesture();
  },

  onCanvasTouchEnd(e) {
    const point = e.changedTouches && e.changedTouches[0];
    if (!point || this.pinchDist || e.touches.length) return this.onCanvasTouchCancel();
    this.hud.handleSceneHit(this.renderer.endGesture(point.clientX, point.clientY));
    this.syncControls();
  },

  showDebugTools() {
    wx.showActionSheet({
      itemList: ['补充 500 便便并升一星', '重置新手体验'],
      success: ({ tapIndex }) => {
        if (tapIndex === 0) {
          this.engine.state.happyPoop += 500;
          this.engine.addHouseExp(this.engine.state.houseExpMax);
        } else {
          this.engine = new FancyRatGameEngine();
          this.renderer.engine = this.engine;
          this.hud.engine = this.engine;
          this.renderer.focusOnRoom('living', true);
        }
        this.hud.close();
        this.saveState();
        this.syncControls();
      }
    });
  }
});

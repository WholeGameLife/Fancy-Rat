const Theme = require('../../engine/theme.js');
const EngineMod = require('../../engine/gameEngine.js');
const RendererMod = require('../../engine/sceneRenderer.js');

Page({
  data: {
    hudTopPx: 88,
    hudBottomPx: 22,
    drawerCollapsed: false,
    activeModal: '',
    modalTitle: '',
    hud: {
      houseLevel: 1,
      houseExpPct: 35,
      happyPoopText: '160',
      hourlyRateText: '140/时',
      ratCountText: '1/6',
      roomCountText: '1/3',
      nutTokenText: '16',
      lifeMode: 'caged',
      lifeModeLabel: '关笼',
      atmosphere: 'day',
      liveFeed: [],
      quest: { title: '加载中...', progress: 0, target: 1, claimable: false },
      hasReportBadge: true,
      hasCheckInBadge: true,
      codexCountText: '1/6'
    },
    catalog: Theme.FURNITURE_CATALOG,
    ratViews: [],
    recruitCandidates: [],
    codexList: [],
    offlineReport: {},
    pendingRoom: null
  },

  onLoad() {
    this.computeSafeArea();
    const saved = this.loadState();
    this.engine = new EngineMod.FancyRatGameEngine(saved);
    this.renderer = new RendererMod.FancyRatSceneRenderer(this.engine);
    this.touchState = {
      dragging: false,
      moved: false,
      lastX: 0,
      lastY: 0,
      pinchDist: 0
    };
    this.rafId = null;
    this.lastFrameTs = Date.now();
    this.hudSyncTimer = 0;
    this.syncHudData();
  },

  onReady() {
    this.initCanvas();
  },

  onShow() {
    const app = getApp();
    if (app && app.globalData && app.globalData.lastHideAt && this.engine) {
      this.engine.settleOfflineSince(app.globalData.lastHideAt, Date.now());
      app.globalData.lastHideAt = 0;
      this.syncHudData();
    }
  },

  onHide() {
    this.saveState();
  },

  onUnload() {
    this.saveState();
    if (this.canvas && this.rafId) {
      this.canvas.cancelAnimationFrame(this.rafId);
    }
  },

  computeSafeArea() {
    try {
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const menu = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null;
      const safeTop = (win.safeArea && win.safeArea.top) ? win.safeArea.top : 24;
      const capsuleBottom = (menu && menu.bottom) ? menu.bottom : (safeTop + 36);
      const hudTopPx = Math.max(safeTop + 8, capsuleBottom + 10);
      const safeBottomInset = win.safeArea ? Math.max(0, win.windowHeight - win.safeArea.bottom) : 0;
      const hudBottomPx = Math.max(14, safeBottomInset + 10);
      this.setData({ hudTopPx, hudBottomPx });
    } catch (err) {
      this.setData({ hudTopPx: 92, hudBottomPx: 22 });
    }
  },

  loadState() {
    try {
      const raw = wx.getStorageSync(EngineMod.STORAGE_KEY);
      if (raw && typeof raw === 'object' && Array.isArray(raw.rooms)) {
        return raw;
      }
    } catch (err) {
      // ignore corrupted storage
    }
    return null;
  },

  saveState() {
    if (!this.engine) return;
    try {
      wx.setStorageSync(EngineMod.STORAGE_KEY, this.engine.state);
    } catch (err) {
      // ignore storage quota
    }
  },

  initCanvas() {
    const query = wx.createSelectorQuery();
    query.select('#sceneCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const width = res[0].width;
      const height = res[0].height;
      const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      const dpr = Math.min(win.pixelRatio || 2, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      this.canvas = canvas;
      this.ctx = ctx;
      this.renderer.resize(width, height);
      this.lastFrameTs = Date.now();

      const loop = () => {
        const now = Date.now();
        const dt = Math.min((now - this.lastFrameTs) / 1000, 0.1);
        this.lastFrameTs = now;
        this.engine.tick(dt);
        this.renderer.render(this.ctx, dt);

        this.hudSyncTimer += dt;
        if (this.hudSyncTimer >= 0.45) {
          this.hudSyncTimer = 0;
          this.syncHudData();
        }
        this.rafId = this.canvas.requestAnimationFrame(loop);
      };
      this.rafId = this.canvas.requestAnimationFrame(loop);
    });
  },

  syncHudData() {
    if (!this.engine) return;
    const hud = this.engine.getHudSnapshot();
    const ratViews = this.engine.state.rats.map((r) => {
      const tpl = this.engine.getTemplate(r.templateId);
      return {
        ratId: r.ratId,
        name: tpl.name,
        personalityTag: tpl.personalityTag,
        bodyColor: tpl.bodyColor,
        satiety: Math.round(r.satiety),
        water: Math.round(r.water),
        affection: Math.round(r.affection),
        health: Math.round(r.health)
      };
    });
    const ownedIds = new Set(this.engine.state.rats.map((r) => r.templateId));
    const recruitCandidates = Theme.RAT_TEMPLATES.filter((t) => !ownedIds.has(t.id));
    const codexList = Theme.CODEX_BEHAVIORS.map((b) => ({
      ...b,
      unlocked: this.engine.state.discoveredBehaviors.indexOf(b.id) !== -1
    }));

    this.setData({
      hud,
      ratViews,
      recruitCandidates,
      codexList,
      offlineReport: this.engine.state.offlineReport || {}
    });
  },

  onCanvasTouchStart(e) {
    const touches = e.touches || [];
    if (touches.length === 1) {
      this.touchState.dragging = true;
      this.touchState.moved = false;
      this.touchState.lastX = touches[0].clientX;
      this.touchState.lastY = touches[0].clientY;
      this.touchState.pinchDist = 0;
    } else if (touches.length >= 2) {
      this.touchState.dragging = false;
      this.touchState.moved = true;
      this.touchState.pinchDist = Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
      );
    }
  },

  onCanvasTouchMove(e) {
    const touches = e.touches || [];
    if (touches.length === 1 && this.touchState.dragging) {
      const dx = touches[0].clientX - this.touchState.lastX;
      const dy = touches[0].clientY - this.touchState.lastY;
      if (Math.hypot(dx, dy) > 4) this.touchState.moved = true;
      this.renderer.panBy(dx, dy);
      this.touchState.lastX = touches[0].clientX;
      this.touchState.lastY = touches[0].clientY;
    } else if (touches.length >= 2) {
      const dist = Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
      );
      if (this.touchState.pinchDist > 10 && dist > 10) {
        this.renderer.zoomBy(dist / this.touchState.pinchDist);
      }
      this.touchState.pinchDist = dist;
    }
  },

  onCanvasTouchEnd(e) {
    const wasTap = !this.touchState.moved;
    const tapX = this.touchState.lastX;
    const tapY = this.touchState.lastY;
    this.touchState.dragging = false;
    this.touchState.pinchDist = 0;
    if (!wasTap || !this.renderer) return;

    const hit = this.renderer.hitTest(tapX, tapY);
    if (!hit) return;

    if (hit.type === 'poop') {
      this.engine.collectPoop(hit.poopId);
      this.syncHudData();
      this.saveState();
    } else if (hit.type === 'rat_bubble') {
      this.engine.careRat(hit.ratId, hit.bubbleType);
      this.syncHudData();
      this.saveState();
    } else if (hit.type === 'rat') {
      this.engine.careRat(hit.ratId, 'pet');
      this.syncHudData();
      this.saveState();
    } else if (hit.type === 'room_unlock') {
      const room = this.engine.getRoomById(hit.roomId);
      this.setData({
        pendingRoom: room,
        activeModal: 'unlock',
        modalTitle: '空间扩建确认'
      });
    } else if (hit.type === 'furniture') {
      const meta = this.engine.getCatalogItem(hit.itemId);
      wx.showToast({ title: meta.name + '（产率 +' + meta.rateBonus + '/时）', icon: 'none' });
    }
  },

  onFeedTap(e) {
    const ratId = e.currentTarget.dataset.ratId;
    const rat = this.engine.state.rats.find((r) => r.ratId === ratId) || this.engine.state.rats[0];
    if (rat) {
      const wg = this.engine.worldGridOf(rat.roomId, rat.x, rat.y);
      this.renderer.focusOnGrid(wg.gx, wg.gy);
    }
  },

  toggleDrawer() {
    this.setData({ drawerCollapsed: !this.data.drawerCollapsed });
  },

  onFabTap() {
    this.engine.cycleLifeMode();
    this.syncHudData();
    this.saveState();
  },

  onGoalTap() {
    const q = this.engine.getCurrentQuest();
    if (q.claimable) {
      const res = this.engine.claimCurrentQuest();
      if (res.ok) {
        wx.showToast({ title: '领取 +' + res.rewardPoop + ' 便便!', icon: 'none' });
        this.syncHudData();
        this.saveState();
      }
    } else if (q.type === 'buy_furniture') {
      this.openModal({ currentTarget: { dataset: { modal: 'shop' } } });
    } else if (q.type === 'unlock_room') {
      const wheel = this.engine.getRoomById('wheel_room');
      const wg = this.engine.worldGridOf(wheel.id, wheel.cols / 2, wheel.rows / 2);
      this.renderer.focusOnGrid(wg.gx, wg.gy);
    } else if (q.type === 'recruit_rat') {
      this.openModal({ currentTarget: { dataset: { modal: 'rats' } } });
    } else {
      const rat = this.engine.state.rats[0];
      if (rat) {
        const wg = this.engine.worldGridOf(rat.roomId, rat.x, rat.y);
        this.renderer.focusOnGrid(wg.gx, wg.gy);
      }
    }
  },

  onCheckInTap() {
    const res = this.engine.claimDailyCheckIn();
    wx.showToast({ title: res.ok ? '签到成功 +120便便' : res.reason, icon: 'none' });
    this.syncHudData();
    this.saveState();
  },

  onCycleAtmosphere() {
    const order = ['day', 'dusk', 'night'];
    const next = order[(order.indexOf(this.engine.state.atmosphere) + 1) % order.length];
    this.engine.setAtmosphere(next);
    const label = Theme.ATMOSPHERES[next].label;
    wx.showToast({ title: '已切换：' + label, icon: 'none' });
    this.syncHudData();
  },

  openModal(e) {
    const modal = e.currentTarget.dataset.modal;
    const titles = {
      shop: '家具与零食商店',
      decor: '小屋装修与扩建',
      rats: '花枝鼠档案与招募',
      codex: '行为图鉴收集',
      report: '离线生活报告',
      settings: '小屋氛围与设置'
    };
    this.syncHudData();
    this.setData({
      activeModal: modal,
      modalTitle: titles[modal] || '小屋面板'
    });
  },

  closeModal() {
    this.setData({ activeModal: '', pendingRoom: null });
  },

  noop() {},

  onBuyFurniture(e) {
    const itemId = e.currentTarget.dataset.itemId;
    const res = this.engine.buyAndPlaceFurniture(itemId);
    if (!res.ok) {
      wx.showToast({ title: res.reason, icon: 'none' });
      return;
    }
    wx.showToast({ title: '已摆放到小屋!', icon: 'none' });
    this.syncHudData();
    this.saveState();
    this.closeModal();
  },

  onCareRat(e) {
    const ratId = e.currentTarget.dataset.ratId;
    const act = e.currentTarget.dataset.act;
    this.engine.careRat(ratId, act);
    this.syncHudData();
    this.saveState();
  },

  onRecruitRat(e) {
    const tplId = e.currentTarget.dataset.tplId;
    const res = this.engine.recruitRat(tplId);
    if (!res.ok) {
      wx.showToast({ title: res.reason, icon: 'none' });
      return;
    }
    wx.showToast({ title: '新花枝鼠入住啦!', icon: 'none' });
    this.syncHudData();
    this.saveState();
    this.closeModal();
  },

  onClaimReport(e) {
    const isDouble = e.currentTarget.dataset.double === '1';
    const res = this.engine.claimOfflineReport(isDouble);
    wx.showToast({ title: res.ok ? ('到账 +' + res.amount + ' 便便!') : res.reason, icon: 'none' });
    this.syncHudData();
    this.saveState();
  },

  onConfirmUnlockRoom() {
    const room = this.data.pendingRoom;
    if (!room) return;
    const res = this.engine.unlockRoom(room.id);
    if (!res.ok) {
      wx.showToast({ title: res.reason, icon: 'none' });
      return;
    }
    wx.showToast({ title: '成功解锁 ' + room.name + '!', icon: 'none' });
    this.syncHudData();
    this.saveState();
    this.closeModal();
  },

  onSetAtmosphere(e) {
    const atm = e.currentTarget.dataset.atm;
    this.engine.setAtmosphere(atm);
    this.syncHudData();
  },

  onDebugGift() {
    this.engine.state.happyPoop += 500;
    this.engine.addHouseExp(this.engine.state.houseExpMax);
    wx.showToast({ title: '已发放验证资源!', icon: 'none' });
    this.syncHudData();
    this.saveState();
  },

  onResetProgress() {
    this.engine = new EngineMod.FancyRatGameEngine(EngineMod.createInitialState(Date.now()));
    this.renderer.engine = this.engine;
    this.saveState();
    this.syncHudData();
    this.closeModal();
    wx.showToast({ title: '已重置为首局状态', icon: 'none' });
  }
});

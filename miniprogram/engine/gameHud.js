(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./theme.js'));
  } else {
    root.GameHud = factory(root.FancyRatTheme);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Theme) {
  'use strict';

  const C = Theme.COLORS;
  const MUTED = '#795E48';
  const NAV = [
    ['furniture', 'chair', '家具'], ['codex', 'book', '图鉴'],
    ['rats', 'fancy/naitang', '鼠鼠'], ['rooms', 'roller', '装修']
  ];
  const CARE = [
    ['feed', 'carrot', '喂食', 'satiety', '饱食'], ['drink', 'drop', '饮水', 'water', '饮水'],
    ['pet', 'heart', '抚摸', 'affection', '好感'], ['clean', 'soap', '清洁', 'health', '健康']
  ];
  const BEHAVIORS = {
    bh_eat: 'food_bowl', bh_tube: 'paper_tube', bh_wheel: 'wheel_basic',
    bh_poop: 'poop', bh_sleep: 'cozy_nest', bh_bridge: 'wood_bridge'
  };

  // Each control is one hit area with local PNG layers and live text. The same
  // coordinates are used by the game sprites, browser buttons and WXML views.
  class Control {
    constructor(id, label, x, y, w, h) {
      this.id = id;
      this.label = label;
      this.x = Math.round(x);
      this.y = Math.round(y);
      this.w = Math.round(w);
      this.h = Math.round(h);
      this.parts = [];
    }

    place(offsetX, offsetY, scale) {
      // Keep the artwork fitted to the sheet while preserving the tap target.
      const width = Math.round(this.w * scale);
      const height = Math.round(this.h * scale);
      const minSide = this.interactive ? 44 : 0;
      const padX = Math.max(0, Math.floor((minSide - width) / 2));
      const padY = Math.max(0, Math.floor((minSide - height) / 2));
      this.x = Math.round(offsetX + this.x * scale) - padX;
      this.y = Math.round(offsetY + this.y * scale) - padY;
      this.w = Math.max(width, minSide);
      this.h = Math.max(height, minSide);
      for (const part of this.parts) {
        part.x = Math.round(part.x * scale) + padX;
        part.y = Math.round(part.y * scale) + padY;
        part.w = Math.round(part.w * scale);
        part.h = Math.round(part.h * scale);
        if (part.font) part.font = Math.round(part.font * scale);
      }
    }

    image(asset, cx, cy, w, h = w, opacity = 1) {
      this.parts.push({ asset, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2),
        w: Math.round(w), h: Math.round(h), opacity });
      return this;
    }

    base(asset, opacity = 1) {
      return this.image(asset, this.w / 2, this.h / 2, this.w, this.h, opacity);
    }

    text(value, cx, cy, width, size = 14, color = C.ink, weight = 700) {
      const str = String(value);
      const units = Array.from(str).reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.59 : 1), 0);
      const font = Math.min(Math.round(size), Math.floor(width / Math.max(1, units)));
      this.parts.push({ value: str, color, weight, font, x: Math.round(cx - width / 2),
        y: Math.round(cy - font), w: Math.round(width), h: font * 2, opacity: 1 });
      return this;
    }
  }

  class GameHud {
    constructor(engine, scene, save = () => {}) {
      this.engine = engine;
      this.scene = scene;
      this.save = save;
      this.controls = [];
      this.actions = new Map();
      this.panel = null;
      this.collapsed = false;
      this.showFeed = true;
      this.changed = true;
      this.nextUpdate = 0;
    }

    resize(width, height, top, bottom) {
      this.width = width;
      this.height = height;
      this.top = top;
      this.bottom = bottom;
      this.scale = Math.min(1.2, (width - 20) / 370, Math.max(0.85, (height - top - bottom) / 560));
      this.margin = Math.round(width >= 600 ? 22 : 11 * this.scale);
      const maxCountersWidth = (54 + 98 + 72 + 76 + 3 * 14) * this.scale;
      this.wide = this.margin + maxCountersWidth + 12 < width / 2 - 97 * this.scale;
      this.scene.resize(width, height, top + (this.wide ? 68 : 100) * this.scale, bottom + 121 * this.scale);
      this.changed = true;
    }

    control(id, label, x, y, w, h, action) {
      const item = new Control(id, label, x, y, w, h);
      if (action) {
        item.interactive = true;
        this.actions.set(id, action);
      }
      this.controls.push(item);
      return item;
    }

    contains(item, x, y) {
      return x >= item.x && y >= item.y && x < item.x + item.w && y < item.y + item.h;
    }

    hitTest(x, y) {
      for (let i = this.controls.length - 1; i >= 0; i--) {
        const c = this.controls[i];
        if ((c.interactive || c.id === 'paper') && this.contains(c, x, y)) return c;
      }
      return null;
    }

    tap(id) {
      const action = this.actions.get(id);
      if (action) {
        action();
        this.changed = true;
      }
    }

    // Rebuild stationary controls only when the snapshot or navigation changes.
    refresh(now = Date.now()) {
      if (this.message && now >= this.message.until) {
        this.message = null;
        this.changed = true;
      }
      if (this.roomId !== this.scene.activeRoomId || this.draft !== this.scene.placement) this.changed = true;
      if (!this.changed && now < this.nextUpdate) return false;
      this.nextUpdate = now + 180;
      const state = this.engine.state;
      const h = this.engine.getHudSnapshot();
      const stats = this.panel && this.panel.type === 'rat' && state.rats.find(r => r.templateId === this.panel.id);
      const signature = JSON.stringify([h, stats && CARE.map(c => Math.round(stats[c[3]]))]);
      if (!this.changed && signature === this.signature) return false;
      this.signature = signature;
      this.roomId = this.scene.activeRoomId;
      this.draft = this.scene.placement;
      this.changed = false;
      this.controls = [];
      this.actions.clear();
      if (this.scene.arranging || this.draft) {
        this.layoutControls();
      } else {
        this.status(h);
        this.shortcuts(h);
        this.dock(h);
      }
      if (this.panel) {
        this.actions.clear();
        for (const c of this.controls) c.interactive = false;
        this.modal(h);
      }
      if (this.message) {
        const w = Math.min(this.width - 30, Math.max(156, this.message.text.length * 14 + 32));
        const y = this.panel ? this.height - this.bottom - 42 : this.height - this.bottom - 174 * this.scale;
        this.control('toast', '', (this.width - w) / 2, y, w, 36)
          .base('notice', 0.96).text(this.message.text, w / 2, 18, w - 18, 13, C.uiCream);
      }
      return true;
    }

    // Moving callouts follow the renderer's live targets and disappear in transit.
    markers() {
      const result = [];
      if (this.scene.placement || this.scene.arranging) return result;
      for (const hit of this.scene.hitTargets) {
        const { type, x, y, w, h } = hit;
        if (type === 'rat_bubble') {
          const icon = { hungry: 'carrot', thirsty: 'drop', pet: 'heart' }[hit.bubbleType];
          result.push(new Control('bubble-' + hit.ratId, '', x, y, w, h).base('bubble')
            .image(icon || 'heart', w / 2, h * 0.44, w * 0.53));
        } else if (type === 'room_unlock') {
          const room = this.engine.getRoomById(hit.roomId);
          result.push(new Control('lock', '', x, y, w, h).base('pill')
            .image('lock', 28, 24, 24).text(room.requiredLevel + ' 星解锁', 87, 24, 86, 16));
        }
      }
      return result;
    }

    status(h) {
      const s = this.scale;
      const y = this.top;
      const pad = this.margin;
      const edge = this.width - pad;
      const gear = Math.max(44, 44 * s);
      const gap = Math.min(14 * s, (this.width - 2 * pad - 300 * s - gear) / 4);
      const size = Math.max(44, 54 * s);
      this.control('level', '小屋等级 ' + h.houseLevel, pad, y, size, size, () => this.open('home'))
        .base('badge').image('star', size / 2, 26 * s, 42 * s)
        .text(h.houseLevel, size / 2, 27 * s, 25 * s, 17 * s);
      let x = pad + size + gap;
      const resources = [
        ['poop', '开心便便', h.happyPoopText, 98, 'report'],
        ['nut', '坚果', h.nutTokenText, 72, 'home'],
        ['rat', '鼠鼠', h.ratCountText, 76, 'rats']
      ];
      for (const [icon, label, amount, width, target] of resources) {
        const w = width * s;
        const first = icon === 'poop';
        const cy = (first ? 15 : 24) * s;
        const counter = this.control(icon, label + ' ' + amount, x, y, w, size, () => this.open(target));
        counter.image(first ? 'pill' : 'counter', w / 2, cy, w, (first ? 30 : 33) * s)
          .image(icon, 19 * s, cy - s, (icon === 'rat' ? 25 : 20) * s)
          .text(amount, w / 2 + 11 * s, cy - s, w - 39 * s, (first ? 16 : 14) * s);
        if (first) {
          counter.image('honey', w / 2, 43 * s, w - 9 * s, 21 * s)
            .image('rate', 21 * s, 42 * s, 14 * s)
            .text(h.hourlyRateText, w / 2 + 9 * s, 42 * s, w - 39 * s, 12 * s);
        }
        x += w + gap;
      }
      this.control('settings', '设置', edge - gear, y, gear, size, () => this.open('settings'))
        .image('button', gear / 2, 25 * s, 41 * s, 43 * s)
        .image('settings', gear / 2, 24 * s, 25 * s);

      const room = this.engine.getRoomById(this.scene.activeRoomId);
      const cy = Math.round(y + (this.wide ? 25 * s : Math.max(68, 81 * s)));
      const center = Math.round(this.width / 2);
      const half = Math.round(97 * s);
      const hit = Math.max(44, Math.round(44 * s));
      this.control('location', '', center - half, cy - 17 * s, half * 2, 35 * s).base('selector');
      this.control('room', room.name, center - half + hit, cy - hit / 2, 2 * (half - hit), hit, () => this.open('rooms'))
        .image(room.unlocked ? 'house' : 'lock', half - hit - 41 * s, hit / 2 - s, 18 * s)
        .text(room.name, half - hit + 12 * s, hit / 2, 82 * s, 13 * s);
      for (const step of [-1, 1]) {
        const left = step < 0;
        this.control(left ? 'previous' : 'next', left ? '上一个房间' : '下一个房间',
          left ? center - half : center + half - hit, cy - hit / 2, hit, hit, () => this.scene.switchRoom(step))
          .image(left ? 'left' : 'right', hit / 2, hit / 2 - s, 14 * s);
      }
      const feed = h.liveFeed[0];
      if (feed && this.showFeed) {
        const fw = Math.min(this.width - pad * 2 - 60 * s, (45 + feed.text.length * 12.5) * s);
        const feedY = Math.max(cy + hit / 2 + 2, y + (this.wide ? 62 : 105) * s);
        const live = this.control('live', feed.text, pad, feedY, fw, 44, () => this.focusRat(feed.ratId));
        live.feedId = feed.id;
        live
          .image('notice', fw / 2, 22, fw, 30 * s, 0.88)
          .image('feed', 17 * s, 22, 18 * s)
          .text(feed.text, fw / 2 + 10 * s, 22, fw - 38 * s, 12.5 * s, C.uiCream, 500);
      }
    }

    shortcuts(h) {
      const s = this.scale;
      const slot = Math.max(44, Math.round(46 * s));
      const x = this.width - this.margin - slot;
      const y = this.top + 60 * s;
      const compact = this.collapsed;
      const entries = [
        ['report', '生活报告', 'report', h.hasReportBadge, () => this.open('report')],
        ['calendar', '每日签到', 'calendar', h.hasCheckInBadge, () => this.finish(this.engine.claimDailyCheckIn())],
        ['light', '切换时段', h.atmosphere, false, () => this.cycleTime()]
      ];
      const count = compact ? 0 : entries.length;
      this.control('tray', '', x, y, slot, (count + 1) * slot).base(compact ? 'button' : 'tray');
      for (let i = 0; i < count; i++) {
        const [id, label, icon, badge, tap] = entries[i];
        const btn = this.control(id, label, x, y + i * slot, slot, slot, tap)
          .image(icon, slot / 2, slot / 2, slot * 0.59);
        if (badge) btn.image('dot', slot - 8, 9, 10);
      }
      const toggle = this.control('drawer', compact ? '展开快捷栏' : '收起快捷栏', x, y + slot * count, slot, slot,
        () => { this.collapsed = !this.collapsed; });
      toggle.image(compact ? 'left' : 'right', slot / 2, slot / 2, 15 * s);
      if (compact && (h.hasReportBadge || h.hasCheckInBadge)) toggle.image('dot', slot - 5, 5, 10);
    }

    dock(h) {
      const s = this.scale;
      const base = this.height - this.bottom;
      const x = this.margin;
      const fab = 84 * s;
      const step = Math.min(70 * s, (this.width - x * 2 - fab - 9) / 4);
      const side = Math.min(60 * s, step - 6);
      const q = h.quest;
      if (!q.done) {
        const gw = 188 * s;
        const gh = Math.max(44, 44 * s);
        const goal = this.control('quest', q.title, x, base - 74 * s - gh, gw, gh, () => this.goal());
        goal.base(q.claimable ? 'sage' : 'cocoa', 0.95)
          .image(q.claimable ? 'calendar' : 'goal', 23 * s, gh / 2, 27 * s)
          .text(q.title, 83 * s, gh / 2, 84 * s, 14 * s, q.claimable ? C.ink : C.uiCream)
          .text(q.claimable ? '领取' : q.progress + '/' + q.target, 156 * s, gh / 2, 45 * s, 14 * s,
            q.claimable ? '#315533' : '#FFDF8F');
      }
      NAV.forEach(([id, icon, label], i) => {
        this.control(id, label, x + i * step, base - side * 1.08, side, side * 1.08, () => this.open(id))
          .base('button').image(icon, side / 2, side * 0.38, side * 0.58)
          .text(label, side / 2, side * 0.83, side - 6, 13 * s);
      });
      const next = h.lifeMode === 'caged' ? ['gold', 'gate', '放风'] :
        h.lifeMode === 'freeRoam' && this.engine.getSafeFacilityCount() >= 2 ? ['green', 'shield', '安全放风'] : ['badge', 'house', '回笼'];
      this.control('mode', next[2], this.width - x - fab, base - fab, fab, fab,
        () => this.finish(this.engine.cycleLifeMode()))
        .base(next[0]).image(next[1], fab / 2, 32 * s, 36 * s)
        .text(next[2], fab / 2, 59 * s, 64 * s, 14 * s);
    }

    open(type, id) {
      this.message = null;
      this.scene.cancelGesture();
      this.panel = { type, id };
      this.changed = true;
    }

    cancelLayout() {
      this.scene.cancelGesture();
      if (this.scene.placement) this.scene.placement = null;
      else this.scene.arranging = false;
      this.message = null;
      this.changed = true;
    }

    confirmLayout() {
      if (!this.scene.placement) return;
      const { instanceId, itemId, gridX, gridY } = this.scene.placement;
      const roomId = this.scene.activeRoomId;
      const result = instanceId
        ? this.engine.moveFurniture(instanceId, roomId, gridX, gridY)
        : this.engine.buyAndPlaceFurniture(itemId, roomId, gridX, gridY);
      if (this.finish(result)) this.cancelLayout();
    }

    layoutControls() {
      const s = this.scale;
      const center = this.width / 2;
      const room = this.engine.getRoomById(this.roomId);
      const draft = this.draft;
      const item = draft && this.engine.getCatalogItem(draft.itemId);
      const moving = draft?.instanceId;
      const title = item ? item.name + '  ' + item.footprint.width + '×' + item.footprint.height : room.name;
      this.control('layout-title', title, center - 135 * s, this.top, 270 * s, 50 * s)
        .base('pill').image(item ? item.id : 'roller', 33 * s, 25 * s, 32 * s)
        .text(title, 105 * s, 25 * s, 112 * s, 15 * s)
        .text('地板 ' + room.cols + '×' + room.rows, 209 * s, 25 * s, 84 * s, 13 * s, MUTED);

      const base = this.height - this.bottom;
      const check = draft && this.engine.validateFurniturePlacement(room.id, draft);
      let hint = '点选或拖动家具，调整位置';
      if (draft) {
        if (draft.full) hint = '空间不足，请先调整家具位置';
        else hint = check.ok ? '拖动家具，或点地板上的空格' : check.reason;
      }
      this.control('layout-hint', hint, center - 121 * s, base - 101 * s, 242 * s, 34 * s)
        .base('notice', 0.96).text(hint, 121 * s, 17 * s, 216 * s, 14 * s, C.uiCream);
      const y = base - 56 * s;
      const label = draft ? '取消' : '完成';
      this.control('cancel-layout', label, center - 148 * s, y, 108 * s, 50 * s, () => this.cancelLayout())
        .base('pill').text(label, 54 * s, 25 * s, 88 * s, 16 * s);
      if (!draft) {
        this.control('furniture', '添置家具', center - 30 * s, y, 178 * s, 50 * s, () => this.open('furniture'))
          .base('honey').image('chair', 42 * s, 24 * s, 25 * s).text('添置家具', 105 * s, 24 * s, 88 * s, 16 * s);
        return;
      }
      const confirm = moving ? '确认移动' : '确认购买';
      const button = this.control('confirm-layout', confirm, center - 30 * s, y, 178 * s, 50 * s,
        check.ok ? () => this.confirmLayout() : null).base(check.ok ? 'honey' : 'sage', check.ok ? 1 : 0.65);
      button.text(confirm, (moving ? 89 : 57) * s, 24 * s, 86 * s, 16 * s);
      if (!moving) button.image('poop', 111 * s, 24 * s, 20 * s).text(item.price, 138 * s, 24 * s, 39 * s, 15 * s);
    }

    close() {
      this.panel = null;
      this.changed = true;
    }

    notify(text) {
      this.message = { text, until: Date.now() + 1600 };
      this.changed = true;
    }

    finish(result) {
      this.changed = true;
      if (result.ok) this.save();
      else if (result.reason) this.notify(result.reason);
      return result.ok;
    }

    focusRat(id) {
      const rats = this.engine.state.rats;
      const rat = rats.find(r => r.ratId === id) || rats[0];
      if (rat) this.scene.focusOnRoom(rat.roomId);
    }

    handleSceneHit(hit) {
      if (!hit || this.panel || this.scene.placement || this.scene.arranging) return;
      if (hit.type === 'room_unlock') {
        this.open('unlock', hit.roomId);
      } else if (hit.type === 'furniture') {
        this.message = null;
        this.scene.startPlacement(hit.itemId, hit.instanceId);
      } else if (hit.type === 'poop') {
        this.finish(this.engine.collectPoop(hit.poopId));
      } else if (hit.type === 'rat' || hit.type === 'rat_bubble') {
        this.finish(this.engine.careRat(hit.ratId, hit.bubbleType || 'pet'));
      }
    }

    goal() {
      const q = this.engine.getCurrentQuest();
      if (q.claimable) return this.finish(this.engine.claimCurrentQuest());
      if (q.type === 'unlock_room') this.scene.focusOnRoom('wheel_room');
      if (q.type === 'buy_furniture') this.open('furniture');
      if (q.type === 'recruit_rat') this.open('rats');
      if (q.type === 'care') {
        this.focusRat();
        this.notify('轻点鼠鼠或头顶的气泡');
      }
      if (q.type === 'mode_roam') this.notify('轻点右下角切换放风模式');
    }

    setTime(id) {
      this.engine.setAtmosphere(id);
      this.save();
      this.changed = true;
    }

    cycleTime() {
      const times = Object.keys(Theme.ATMOSPHERES);
      const index = times.indexOf(this.engine.state.atmosphere);
      this.setTime(times[(index + 1) % times.length]);
    }

    // Sheets are composed in a 348-unit column then fitted to the safe area.
    modal(h) {
      this.control('dismiss', '关闭面板', 0, 0, this.width, this.height, () => this.close())
        .image('cocoa', this.width / 2, this.height / 2, this.width * 1.3, this.height * 1.5, 0.5);
      const start = this.controls.length;
      const { type, id } = this.panel;
      switch (type) {
        case 'home': this.home(h); break;
        case 'furniture': this.furniture(h); break;
        case 'item': this.item(this.engine.getCatalogItem(id)); break;
        case 'rats': this.rats(h); break;
        case 'rat': this.rat(this.engine.getTemplate(id)); break;
        case 'codex': this.codex(h); break;
        case 'behavior': this.behavior(Theme.CODEX_BEHAVIORS.find(b => b.id === id)); break;
        case 'rooms': this.rooms(h); break;
        case 'unlock': this.unlock(this.engine.getRoomById(id)); break;
        case 'report': this.report(h); break;
        case 'settings': this.settings(h); break;
      }
      const paper = this.controls[start];
      const available = this.height - this.top - this.bottom;
      const scale = Math.min(1.15, (this.width - 24) / paper.w, (available - 12) / paper.h);
      const x = (this.width - paper.w * scale) / 2;
      const y = this.top + (available - paper.h * scale) / 2;
      for (let i = start; i < this.controls.length; i++) this.controls[i].place(x, y, scale);
    }

    sheet(title, height, back) {
      const paper = this.control('paper', title, 0, 0, 348, height)
        .base(height > 316 ? 'panel' : 'short')
        .text(title, 174, 33, 238, 18);
      this.control('close', '关闭', 293, 10, 44, 44, () => this.close()).image('close', 22, 22, 15);
      if (back) {
        this.control('back', '返回', 11, 10, 44, 44, () => this.open(back)).image('left', 22, 22, 18);
      }
      return paper;
    }

    grid(title, caption, icon, cards) {
      const rows = Math.ceil(cards.length / 3);
      const paper = this.sheet(title, 98 + rows * 119);
      if (icon) paper.image(icon, 145, 63, 18);
      paper.text(caption, icon ? 187 : 174, 63, icon ? 62 : 280, 14, MUTED);
      cards.forEach((card, i) => {
        const x = 18 + 106 * (i % 3);
        const y = 86 + 119 * Math.floor(i / 3);
        const tile = this.control(card.id, card.name, x, y, 100, 111, card.tap).base('card')
          .image(card.icon, 50, 34, 49, 49, card.locked ? 0.36 : 1)
          .text(card.name, 50, 72, 94, 14);
        if (card.cost != null) {
          tile.image('poop', 34, 93, 15).text(card.cost, 60, 93, 37, 13, MUTED);
        } else {
          tile.text(card.detail, 50, 93, 94, 12, MUTED, 500);
        }
        if (card.locked) tile.image('lock', 80, 46, 18);
      });
    }

    action(label, y, tap, cost) {
      const btn = this.control('confirm', label, 76, y, 196, 46, tap)
        .base(tap ? 'honey' : 'sage');
      if (cost == null) btn.text(label, 98, 22, 162, 15);
      else btn.text(label, 62, 22, 85, 15).image('poop', 121, 21, 19).text(cost, 154, 22, 44, 15);
    }

    describe(paper, text, cy) {
      const lines = text.match(/.{1,20}/g) || [];
      lines.forEach((line, i) => {
        paper.text(line, 174, cy + (i - (lines.length - 1) / 2) * 22, 298, 14, MUTED, 500);
      });
    }

    home(h) {
      const state = this.engine.state;
      const paper = this.sheet('小屋概况', 312);
      paper.image('house', 87, 101, 70).image('star', 172, 83, 26)
        .text(h.houseLevel + ' 星小屋', 230, 84, 86, 16)
        .text('经验  ' + state.houseExp + ' / ' + state.houseExpMax, 218, 117, 180, 14, MUTED);
      const stats = [['poop', h.happyPoopText], ['rate', h.hourlyRateText], ['nut', h.nutTokenText]];
      stats.forEach(([icon, value], i) => {
        paper.image(icon, 73 + i * 101, 175, 28).text(value, 73 + i * 101, 205, 94, 14);
      });
      this.control('visit-rats', '鼠鼠', 21, 239, 148, 48, () => this.open('rats')).base('row')
        .image('rat', 28, 24, 32).text(h.ratCountText + ' · ' + h.lifeModeLabel, 92, 24, 98, 13);
      this.control('visit-rooms', '房间', 179, 239, 148, 48, () => this.open('rooms')).base('row')
        .image('roller', 29, 24, 26).text('房间  ' + h.roomCountText, 92, 24, 98, 13);
    }

    furniture(h) {
      const cards = Theme.FURNITURE_CATALOG.map(item => ({
        id: item.id, icon: item.id, name: item.name, cost: item.price,
        tap: () => this.open('item', item.id)
      }));
      this.grid('家具', h.happyPoopText, 'poop', cards);
    }

    item(item) {
      const room = this.engine.getRoomById(this.scene.activeRoomId);
      const target = room.unlocked ? room : this.engine.state.rooms.find(r => r.unlocked);
      const paper = this.sheet(item.name, 333, 'furniture');
      paper.image(item.id, 174, 108, 86).image('rate', 127, 171, 18)
        .text('产出 +' + item.rateBonus + '/时', 190, 171, 103, 14);
      this.describe(paper, item.desc, 211);
      const size = item.footprint.width + '×' + item.footprint.height;
      paper.text(target.name + ' · 占 ' + size + ' 格 · 确认后扣款', 174, 250, 280, 13, MUTED, 500);
      this.action('放置', 266, () => {
        if (this.engine.state.happyPoop < item.price) return this.notify('开心便便不足（需要 ' + item.price + '）');
        if (target.id !== this.scene.activeRoomId || this.scene.slide) this.scene.focusOnRoom(target.id, true);
        this.scene.startPlacement(item.id);
        this.close();
      }, item.price);
    }

    rats(h) {
      const cards = Theme.RAT_TEMPLATES.map(t => {
        const owned = this.engine.state.rats.some(r => r.templateId === t.id);
        return {
          id: t.id, icon: 'fancy/' + t.id, name: t.name, detail: '已入住', cost: owned ? null : t.recruitCost,
          tap: () => this.open('rat', t.id)
        };
      });
      this.grid('鼠鼠  ' + h.ratCountText, h.happyPoopText, 'poop', cards);
    }

    rat(tpl) {
      const rat = this.engine.state.rats.find(r => r.templateId === tpl.id);
      const paper = this.sheet(tpl.name, 310, 'rats');
      paper.image('fancy/' + tpl.id, 89, 103, 102, 95).text(tpl.personalityTag, 225, 87, 177, 14);
      if (!rat) {
        paper.text('待领养', 225, 120, 136, 13, MUTED, 500);
        this.describe(paper, tpl.clue, 188);
        this.action('领养', 238, () => {
          if (this.finish(this.engine.recruitRat(tpl.id))) this.close();
        }, tpl.recruitCost);
        return;
      }
      this.control('locate', '找到' + tpl.name, 159, 101, 132, 44, () => {
        this.focusRat(rat.ratId);
        this.close();
      }).image('selected', 66, 22, 113, 32).text('去看看', 66, 22, 95, 13);
      CARE.forEach(([id, icon, label, stat, statName], i) => {
        const x = 20 + 78 * i;
        const value = Math.round(rat[stat]);
        paper.text(statName, x + 37, 168, 70, 12, MUTED, 500).text(value, x + 37, 191, 69, 16);
        this.control(id, label, x + 3, 213, 67, 74, () => {
          this.focusRat(rat.ratId);
          if (this.finish(this.engine.careRat(rat.ratId, id))) this.close();
        }).base('button').image(icon, 34, 25, 32).text(label, 34, 55, 55, 13);
      });
    }

    codex(h) {
      const cards = Theme.CODEX_BEHAVIORS.map(b => {
        const found = this.engine.state.discoveredBehaviors.includes(b.id);
        return {
          id: b.id, icon: BEHAVIORS[b.id], name: found ? b.title : '查看线索',
          locked: !found, detail: b.ratName, tap: () => this.open('behavior', b.id)
        };
      });
      this.grid('行为图鉴', h.codexCountText, 'book', cards);
    }

    behavior(b) {
      const found = this.engine.state.discoveredBehaviors.includes(b.id);
      const paper = this.sheet(found ? b.title : '行为线索', 258, 'codex');
      paper.image(BEHAVIORS[b.id], 174, 102, 77)
        .image(found ? 'tick' : 'lock', 220, 124, 20)
        .text(b.ratName, 174, 161, 180, 14);
      this.describe(paper, b.hint, 205);
    }

    rooms(h) {
      this.sheet('小屋装修  ' + h.roomCountText, 322);
      this.engine.state.rooms.forEach((room, i) => {
        const icon = { living: 'house', wheel_room: 'wheel_basic', storage: 'storage_box' }[room.id];
        const row = this.control('room-' + room.id, room.name, 20, 61 + i * 82, 308, 73, () => {
          this.scene.focusOnRoom(room.id, true);
          if (!room.unlocked) return this.open('unlock', room.id);
          this.scene.arranging = true;
          this.close();
        });
        row.base('row').image(icon, 41, 36, 47).text(room.name, 128, 37, 118, 15);
        if (room.unlocked) {
          row.image('selected', 251, 37, 82, 37).text('布置', 251, 37, 70, 14);
        } else {
          row.image('lock', 226, 35, 19).text(room.requiredLevel + ' 星', 266, 37, 49, 14, MUTED);
        }
      });
    }

    unlock(room) {
      const paper = this.sheet('扩建' + room.name, 275, 'rooms');
      paper.image(room.id === 'wheel_room' ? 'wheel_basic' : 'storage_box', 174, 102, 80)
        .image('star', 96, 172, 22)
        .text('需要 ' + room.requiredLevel + ' 星 · 当前 ' + this.engine.state.houseLevel + ' 星', 192, 172, 165, 14);
      this.action('解锁', 206, () => {
        if (this.finish(this.engine.unlockRoom(room.id))) this.close();
      }, room.unlockCost);
    }

    report(h) {
      const rep = this.engine.state.offlineReport;
      if (!rep || rep.available === false) {
        this.sheet('生活报告', 182).image('report', 174, 91, 49).text('暂无离线记录', 174, 140, 180, 14, MUTED);
        return;
      }
      const paper = this.sheet('离线生活报告', 307);
      const favorite = Theme.FURNITURE_CATALOG.find(item => item.name === rep.favoriteFurniture);
      const stats = [['clock', rep.offlineMinutes + ' 分钟'], ['wheel_basic', rep.wheelMeters + ' 米'],
        [favorite ? favorite.id : 'chair', rep.favoriteFurniture]];
      stats.forEach(([icon, value], i) => {
        paper.image(icon, 71 + i * 103, 91, 45).text(value, 71 + i * 103, 134, 95, 14);
      });
      this.describe(paper, rep.highlightStory, 185);
      if (h.hasReportBadge) {
        this.action('领取', 237, () => {
          if (this.finish(this.engine.claimOfflineReport())) this.close();
        }, rep.baseReward);
      } else {
        this.action('已领取', 237);
      }
    }

    settings(h) {
      this.sheet('小屋设置', this.extraSetting ? 314 : 254);
      Object.values(Theme.ATMOSPHERES).forEach((time, i) => {
        const option = this.control(time.id, time.label, 18 + i * 106, 60, 100, 98, () => this.setTime(time.id));
        option.base('card').image(time.id, 50, 33, 40).text(time.label, 50, 75, 88, 13);
        if (h.atmosphere === time.id) option.image('tick', 83, 16, 15);
      });
      this.control('toggle-feed', '鼠鼠动态', 19, 172, 310, 56, () => { this.showFeed = !this.showFeed; })
        .base('row').image('feed', 32, 28, 25).text('鼠鼠动态', 98, 28, 93, 14)
        .image(this.showFeed ? 'selected' : 'counter', 256, 28, 77, 32)
        .text(this.showFeed ? '开启' : '关闭', 256, 28, 68, 13);
      if (this.extraSetting) {
        this.control('extra', this.extraSetting.label, 19, 235, 310, 56, this.extraSetting.tap)
          .base('row').text(this.extraSetting.label, 155, 28, 270, 14, MUTED);
      }
    }
  }

  return GameHud;
}));

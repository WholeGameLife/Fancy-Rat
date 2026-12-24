(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const theme = require('./theme.js');
    module.exports = factory(theme);
  } else {
    root.FancyRatRenderer = factory(root.FancyRatTheme);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Theme) {
  'use strict';

  const TILE_W = 96;
  const TILE_H = 52;
  const CELLS_PER_TILE = 2;
  const C = Theme.COLORS;

  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  // A WeChat page needs images created by its own canvas node.
  function createTextureLoader(createImage, basePath) {
    const cache = new Map();
    return function texture(name) {
      if (!cache.has(name)) {
        cache.set(name, null);
        const image = createImage();
        image.onload = () => cache.set(name, image);
        image.onerror = error => console.warn('加载素材失败', name, error);
        image.src = basePath + name + '.png';
      }
      return cache.get(name);
    };
  }

  const TAU = Math.PI * 2;
  const FURNITURE_SCALE = 1.22;
  const SPOUT_X = 12;
  const SPOUT_HEIGHT = 18;

  // 8 columns. The three gait cycles occupy 0–39, stationary poses 40–71.
  const FRAME_W = 208;
  const FRAME_H = 160;
  const RAT_SCALE = 0.65;
  const SIDE = { first: 0, count: 16, stride: 44.64, foot: 142 };
  const TOWARD = { first: 16, count: 12, stride: 33, foot: 136 };
  const AWAY = { first: 28, count: 12, stride: 31, foot: 136 };
  const CLIPS = {
    idle:  [40, 40, 41, 42, 41, 40, 40, 43, 40],
    sniff: [40, 43, 44, 45, 46, 47, 48, 47, 46, 48, 47, 46, 45, 44, 43, 40],
    rear:  [40, 42, 49, 50, 51, 52, 53, 54, 55, 56, 56, 55, 54, 55, 56, 55, 54, 53, 52, 51, 49, 42, 40],
    happy: [40, 41, 42, 49, 50, 51, 50, 49, 42, 42, 41, 40],
    drink: [41, 42, 42, 41, 40, 41, 42, 42, 41],
    eat:   [61, 62, 63, 64, 64, 63, 62, 63, 64, 63, 62],
    groom: [57, 57, 57, 58, 59, 60, 60, 59, 59, 58, 58, 57, 57],
    rest:  [65, 66, 67, 66],
    sleep: [68, 69, 70, 71, 70, 69]
  };
  const SIT_DOWN = [40, 42, 49, 52];
  const LIE_DOWN = [40, 43, 44, 45, 65, 66];

  function atProgress(frames, progress) {
    const index = Math.floor(progress * frames.length);
    return frames[Math.max(0, Math.min(frames.length - 1, index))];
  }

  function ratFrame(rat) {
    const age = rat.actionAge || 0;
    const left = Math.max(0, rat.actionTimer || 0);
    const clip = CLIPS[rat.action] || CLIPS.idle;
    const repeat = seconds => atProgress(clip, (age / seconds) % 1);
    switch (rat.action) {
      case 'eat':
        if (age < 0.45) return atProgress(SIT_DOWN, age / 0.45);
        return left < 0.18 ? 52 : repeat(1.05);
      case 'groom': {
        const intro = rat.afterSnack ? 0 : 0.45;
        if (age < intro) return atProgress(SIT_DOWN, age / intro);
        if (left < 0.45) return atProgress(SIT_DOWN, left / 0.45);
        // Fit whole strokes between sitting down and standing up, including after a snack.
        const duration = Math.max(0.001, age + left - intro - 0.45);
        const strokes = Math.max(1, Math.round(duration / 1.5));
        return atProgress(clip, ((age - intro) / duration * strokes) % 1);
      }
      case 'sleep':
        if (age < 0.8) return atProgress(LIE_DOWN, age / 0.8);
        return repeat(2.8);
      case 'rest':
        if (rat.waking && age < 0.45) return 68;
        if (!rat.waking && age < 0.65) return atProgress(LIE_DOWN, age / 0.65);
        if (left < 0.65) return atProgress(LIE_DOWN, left / 0.65);
        return repeat(2.2);
      case 'drink': return repeat(0.84);
      case 'sniff':
        if (rat.visit?.itemId === 'water_bottle') return atProgress(CLIPS.idle, age / Math.max(0.001, age + left));
        break;
    }
    return atProgress(clip, age / Math.max(0.001, age + left));
  }

  class FancyRatSceneRenderer {
    constructor(engine, texture) {
      this.engine = engine;
      this.texture = texture;
      this.time = 0;
      this.activeRoomId = 'living';
      this.hitTargets = [];
      this.arranging = false;
      this.placement = null;
      this.resize(375, 667);
    }

    resize(width, height, topInset = 0, bottomInset = 0) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.topInset = topInset;
      this.bottomInset = bottomInset;
      this.focusOnRoom(this.activeRoomId, true);
    }

    get roomIndex() {
      return this.engine.state.rooms.findIndex(room => room.id === this.activeRoomId);
    }

    neighbor(step) {
      const rooms = this.engine.state.rooms;
      return rooms[(this.roomIndex + step + rooms.length) % rooms.length];
    }

    focusOnRoom(id, immediate = false, direction = 0) {
      const target = this.engine.getRoomById(id);
      if (!target) return;
      const changed = target.id !== this.activeRoomId;
      if (changed) {
        this.arranging = false;
        this.placement = null;
      }
      this.gesture = null;
      this.hitTargets = [];
      if (!immediate && changed) {
        const step = direction || (this.neighbor(-1).id === target.id ? -1 : 1);
        this.slide = {
          from: this.activeRoomId, step, progress: 0,
          start: Math.max(0, -this.offset * step), scale: this.magnification
        };
      } else {
        this.slide = null;
      }
      this.offset = 0;
      this.activeRoomId = target.id;
      this.magnification = 1;
      if (changed && this.onRoomChange) this.onRoomChange(target, this.roomIndex);
    }

    switchRoom(step) {
      if (this.engine.state.rooms.length > 1) this.focusOnRoom(this.neighbor(step).id, false, step);
    }

    zoomBy(factor) {
      if (this.arranging || this.placement) return;
      this.magnification = Math.max(1, Math.min(1.5, this.magnification * factor));
    }

    startPlacement(itemId, instanceId = null) {
      const room = this.engine.getRoomById(this.activeRoomId);
      const original = this.engine.state.furniture.find(f => f.instanceId === instanceId);
      const { width, height } = this.engine.getCatalogItem(itemId).footprint;
      const gridX = Math.floor((room.cols - width) / 2);
      const gridY = Math.floor((room.rows - height) / 2);
      const spot = original || this.engine.nearestSpace(room, itemId, gridX, gridY);
      this.magnification = 1;
      this.placement = {
        itemId, instanceId, gridX: spot?.gridX ?? gridX, gridY: spot?.gridY ?? gridY, full: !spot
      };
      this.layoutRoom(room, this.magnification);
    }

    beginGesture(x, y) {
      if (this.slide) return;
      const g = { x, y, moved: false };
      this.gesture = g;
      const hit = this.hitTest(x, y);
      if (this.arranging && !this.placement && hit?.type === 'furniture') {
        this.startPlacement(hit.itemId, hit.instanceId);
      }
      const draft = this.placement;
      if (!draft) return;
      const cell = this.screenToFloor(x, y);
      const { width, height } = this.engine.getCatalogItem(draft.itemId).footprint;
      const onFootprint = cell.x >= draft.gridX && cell.x < draft.gridX + width &&
        cell.y >= draft.gridY && cell.y < draft.gridY + height;
      if (onFootprint || (hit?.type === 'furniture' && hit.instanceId === draft.instanceId)) {
        const center = this.engine.furnitureCenter(draft);
        const anchor = this.actorPosition(center.x, center.y);
        g.grab = { x: x - anchor.x, y: y - anchor.y };
      } else if (cell.x < 0 || cell.y < 0 || cell.x > this.camera.room.cols || cell.y > this.camera.room.rows) {
        this.gesture = null;
      }
    }

    moveGesture(x, y) {
      const g = this.gesture;
      if (!g) return;
      const dx = x - g.x;
      const dy = y - g.y;
      if (Math.hypot(dx, dy) > 8) g.moved = true;
      if (this.placement) {
        const point = this.screenToFloor(x - (g.grab?.x ?? 0), y - (g.grab?.y ?? 0));
        const { width, height } = this.engine.getCatalogItem(this.placement.itemId).footprint;
        const { cols, rows } = this.camera.room;
        const gridX = Math.max(0, Math.min(cols - width, Math.round(point.x - width / 2)));
        const gridY = Math.max(0, Math.min(rows - height, Math.round(point.y - height / 2)));
        if (gridX !== this.placement.gridX || gridY !== this.placement.gridY) {
          this.placement = { ...this.placement, gridX, gridY };
        }
        return;
      }
      if (this.arranging) return;
      const horizontal = g.moved && Math.abs(dx) > Math.abs(dy) * 1.25;
      this.offset = horizontal && this.engine.state.rooms.length > 1
        ? Math.max(-1, Math.min(1, dx / this.width)) : 0;
    }

    cancelGesture() {
      this.gesture = null;
      this.offset = 0;
    }

    endGesture(x, y) {
      const g = this.gesture;
      if (!g) return null;
      this.moveGesture(x, y);
      this.gesture = null;
      if (this.placement || this.arranging) return null;
      if (Math.abs(this.offset) * this.width >= Math.min(72, this.width * 0.14)) {
        this.switchRoom(this.offset < 0 ? 1 : -1);
      }
      return g.moved ? null : this.hitTest(x, y);
    }

    layoutRoom(room, scale = 1) {
      const w = this.width;
      const h = this.height;
      const playHeight = Math.max(1, h - this.topInset - this.bottomInset);
      const top = Math.min(this.topInset + playHeight * 0.23, h * 0.31);
      const availableHeight = Math.max(h * 0.2, h - this.bottomInset - 8 - top);
      const floorWidth = Math.min(w * 0.94, availableHeight / 0.28);
      const floorHeight = Math.min(availableHeight, floorWidth * (w < h ? 0.7 : TILE_H / TILE_W));
      const span = room.cols + room.rows;
      const halfW = floorWidth * CELLS_PER_TILE * scale / span;
      const halfH = floorHeight * CELLS_PER_TILE * scale / span;
      const centerY = top + (availableHeight - floorHeight) * 0.4 + floorHeight / 2;
      const rear = centerY - floorHeight * scale / 2;
      const zoom = Math.min(1.9, floorWidth / 400, Math.max(0.84, Math.sqrt(w * playHeight / 190000))) * scale;
      this.camera = { room, zoom, halfW, halfH, rear, centerY };
    }

    gridToScreen(gx, gy) {
      const { rear, halfW, halfH } = this.camera;
      return {
        x: this.width / 2 + (gx - gy) * halfW,
        y: rear + (gx + gy) * halfH
      };
    }

    actorPosition(x, y) {
      return this.gridToScreen(x / CELLS_PER_TILE, y / CELLS_PER_TILE);
    }

    screenToFloor(px, py) {
      const { rear, halfW, halfH } = this.camera;
      const across = (px - this.width / 2) * CELLS_PER_TILE / halfW;
      const depth = (py - rear) * CELLS_PER_TILE / halfH;
      return { x: (depth + across) / 2, y: (depth - across) / 2 };
    }

    ratAnchor(x, y, visit) {
      const pt = this.actorPosition(x, y);
      const { zoom, room } = this.camera;
      const margin = Math.min(this.width * 0.32, 66 * zoom);
      pt.x = Math.max(margin, Math.min(this.width - margin, pt.x));
      if (!visit || visit.itemId === 'cozy_nest') return pt;
      const item = this.engine.state.furniture.find(f => f.instanceId === visit.id && f.roomId === room.id);
      if (!item) return pt;
      const center = this.engine.furnitureCenter(item);
      const anchor = this.actorPosition(center.x, center.y);
      const gap = visit.itemId === 'water_bottle' ? SPOUT_X * FURNITURE_SCALE + 73 * RAT_SCALE : 53;
      return { x: anchor.x + visit.side * gap * zoom, y: anchor.y + 2 * zoom };
    }

    ratPosition(rat) {
      if (rat.action !== 'walk' || !rat.walkDistance) return this.ratAnchor(rat.x, rat.y, rat.visit);
      const remaining = Math.hypot(rat.targetX - rat.x, rat.targetY - rat.y);
      const progress = Math.max(0, 1 - remaining / rat.walkDistance);
      // Saves made before walk origins were recorded still have the total distance.
      const ratio = remaining > 0 ? rat.walkDistance / remaining : 0;
      const startX = rat.walkStartX ?? rat.targetX + (rat.x - rat.targetX) * ratio;
      const startY = rat.walkStartY ?? rat.targetY + (rat.y - rat.targetY) * ratio;
      const start = this.ratAnchor(startX, startY, rat.departure);
      const end = this.ratAnchor(rat.targetX, rat.targetY, rat.visit);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const depth = Math.abs(dy) > Math.abs(dx) * 0.55;
      const gait = depth ? (dy > 0 ? TOWARD : AWAY) : SIDE;
      const distance = (depth ? Math.hypot(dx, dy) : Math.abs(dx)) * progress;
      const phase = distance / (gait.stride * this.camera.zoom * RAT_SCALE);
      const frame = gait.first + Math.round(phase * gait.count) % gait.count;
      const facing = Math.abs(dx) < 0.01 ? rat.facing : Math.sign(dx);
      // The drawings already show the turn. Foreshorten steep paths around the foot anchor.
      const widthScale = depth ? 0.78 + 0.22 * Math.abs(dx) / Math.hypot(dx, dy) : 1;
      return { x: start.x + dx * progress, y: start.y + dy * progress, walk: { frame, facing, widthScale, gait } };
    }

    hitTest(sx, sy) {
      if (this.slide || this.offset) return null;
      for (let i = this.hitTargets.length - 1; i >= 0; i -= 1) {
        const t = this.hitTargets[i];
        if (this.arranging && t.type !== 'furniture') continue;
        if (sx >= t.x && sx <= t.x + t.w && sy >= t.y && sy <= t.y + t.h) return t;
      }
      return null;
    }

    render(ctx, dtSec) {
      const dt = Math.min(dtSec ?? 0.016, 0.1);
      this.time += dt;
      this.hitTargets = [];
      if (this.engine.pendingFocus) {
        this.focusOnRoom(this.engine.pendingFocus.roomId);
        this.engine.pendingFocus = null;
      }
      const room = this.engine.getRoomById(this.activeRoomId);
      if (this.slide) {
        const slide = this.slide;
        slide.progress = Math.min(1, slide.progress + dt / 0.28);
        const remaining = (1 - slide.start) * Math.pow(1 - slide.progress, 3);
        if (remaining > 0) {
          this.drawPage(ctx, this.engine.getRoomById(slide.from), slide.step * (remaining - 1), slide.scale);
          this.drawPage(ctx, room, slide.step * remaining);
          this.hitTargets = [];
          return;
        }
        this.slide = null;
      }
      if (!this.gesture) {
        this.offset *= Math.exp(-24 * dt);
        if (Math.abs(this.offset) < 0.001) this.offset = 0;
      }
      if (this.offset) {
        const step = this.offset < 0 ? 1 : -1;
        this.drawPage(ctx, this.neighbor(step), this.offset + step);
      }
      this.drawPage(ctx, room, this.offset, this.magnification);
      if (this.offset) this.hitTargets = [];
    }

    drawPage(ctx, room, offset, scale = 1) {
      this.layoutRoom(room, scale);
      ctx.save();
      ctx.translate(Math.round(offset * this.width), 0);
      ctx.beginPath();
      ctx.rect(0, 0, this.width, this.height);
      ctx.clip();
      this.drawRoomFloorAndBackWalls(ctx, room);
      if (room.unlocked) {
        if (this.placement) this.drawPlacementGrid(ctx, room);
        this.drawActors(ctx, room);
        this.drawParticles(ctx, room);
        this.drawFloatingTexts(ctx, room);
      } else {
        this.addRoomLock(room);
      }
      this.drawAtmosphere(ctx, room);
      ctx.restore();
    }

    floorLine(ctx, x1, y1, x2, y2) {
      const start = this.actorPosition(x1, y1);
      const end = this.actorPosition(x2, y2);
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
    }

    drawPlacementGrid(ctx, room) {
      ctx.save();
      ctx.beginPath();
      for (let col = 0; col <= room.cols; col++) this.floorLine(ctx, col, 0, col, room.rows);
      for (let row = 0; row <= room.rows; row++) this.floorLine(ctx, 0, row, room.cols, row);
      ctx.strokeStyle = 'rgba(255, 255, 240, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(64, 106, 96, 0.58)';
      ctx.lineWidth = 1;
      ctx.stroke();
      for (const f of this.engine.state.furniture) {
        if (f.roomId === room.id && f.instanceId !== this.placement.instanceId) {
          this.drawFootprint(ctx, f, 'occupied');
        }
      }
      ctx.restore();
    }

    drawFootprint(ctx, item, state) {
      const { gridX, gridY } = item;
      const { width, height } = this.engine.getCatalogItem(item.itemId).footprint;
      const occupied = state === 'occupied';
      const blocked = state === 'blocked';
      ctx.fillStyle = occupied ? 'rgba(100, 79, 56, 0.16)' : blocked ? '#FF9B84' : '#FFE181';
      ctx.strokeStyle = occupied ? 'rgba(104, 77, 52, 0.42)' : blocked ? '#AE3932' : '#AA671D';
      ctx.lineWidth = 1;
      for (let col = gridX; col < gridX + width; col++) {
        for (let row = gridY; row < gridY + height; row++) {
          const topLeft = this.actorPosition(col, row);
          const topRight = this.actorPosition(col + 1, row);
          const bottomRight = this.actorPosition(col + 1, row + 1);
          const bottomLeft = this.actorPosition(col, row + 1);
          ctx.beginPath();
          ctx.moveTo(topLeft.x, topLeft.y);
          ctx.lineTo(topRight.x, topRight.y);
          ctx.lineTo(bottomRight.x, bottomRight.y);
          ctx.lineTo(bottomLeft.x, bottomLeft.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      if (occupied) return;
      ctx.beginPath();
      this.floorLine(ctx, gridX, gridY, gridX + width, gridY);
      this.floorLine(ctx, gridX, gridY + height, gridX + width, gridY + height);
      this.floorLine(ctx, gridX, gridY, gridX, gridY + height);
      this.floorLine(ctx, gridX + width, gridY, gridX + width, gridY + height);
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    drawActors(ctx, room) {
      const actors = [];
      const add = (kind, data, x, y) => {
        if (data.roomId !== room.id) return;
        const pt = this.actorPosition(x, y);
        actors.push({ kind, data, x: pt.x, y: pt.y });
      };
      const draft = this.placement;
      for (const f of this.engine.state.furniture) {
        if (f.instanceId === draft?.instanceId) continue;
        const center = this.engine.furnitureCenter(f);
        add('furniture', f, center.x, center.y);
      }
      for (const drop of this.engine.state.poopDrops) add('poop', drop, drop.x, drop.y);
      for (const rat of this.engine.state.rats) {
        if (rat.roomId === room.id) actors.push({ kind: 'rat', data: rat, ...this.ratPosition(rat) });
      }
      actors.sort((a, b) => a.y - b.y);
      for (const actor of actors) {
        const { x, y, data, kind } = actor;
        ctx.save();
        if (draft) ctx.globalAlpha = kind === 'furniture' ? 0.8 : 0.42;
        if (kind === 'furniture') this.drawFurniture(ctx, x, y, data);
        else if (kind === 'poop') this.drawPoopDrop(ctx, x, y, data);
        else this.drawRat(ctx, x, y, data, actor.walk);
        ctx.restore();
      }
      if (draft) {
        const center = this.engine.furnitureCenter(draft);
        const anchor = this.actorPosition(center.x, center.y);
        const valid = this.engine.validateFurniturePlacement(room.id, draft).ok;
        ctx.save();
        this.drawFootprint(ctx, draft, valid ? 'selected' : 'blocked');
        ctx.globalAlpha = valid ? 0.92 : 0.65;
        this.drawFurniture(ctx, anchor.x, anchor.y, draft);
        ctx.restore();
      }
    }

    drawRoomFloorAndBackWalls(ctx, room) {
      const { zoom: z, rear, halfW, halfH, centerY } = this.camera;
      // Inverse-project the screen edges to bound the visible tile range.
      const side = this.width / (2 * halfW);
      const depth = (this.height - rear) / halfH;
      const gridEnd = Math.ceil(Math.max(side, (depth + side) / 2)) + 1;
      ctx.save();
      ctx.fillStyle = !room.unlocked ? C.floorLocked :
        (room.floorStyle === 'checker' ? C.floorTileA : C.floorWood);
      ctx.fillRect(0, 0, this.width, this.height);
      for (let gx = 0; gx < gridEnd; gx += 1) {
        for (let gy = 0; gy < gridEnd; gy += 1) {
          if (Math.abs(gx - gy) > side + 1 || gx + gy > depth) continue;
          const p0 = this.gridToScreen(gx, gy);
          const p1 = this.gridToScreen(gx + 1, gy);
          const p2 = this.gridToScreen(gx + 1, gy + 1);
          const p3 = this.gridToScreen(gx, gy + 1);
          if (!room.unlocked) {
            ctx.fillStyle = (gx + gy) % 2 === 0 ? C.floorLocked : C.floorLockedDark;
          } else if (room.floorStyle === 'checker') {
            ctx.fillStyle = (gx + gy) % 2 === 0 ? C.floorTileA : C.floorTileB;
          } else {
            ctx.fillStyle = (gy % 2 === 0) ? C.floorWood : '#D29E6E';
          }
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fill();

          if (room.unlocked && room.floorStyle === 'wood') {
            ctx.strokeStyle = 'rgba(90, 64, 50, 0.14)';
            ctx.lineWidth = Math.max(1, 1.2 * z);
            ctx.stroke();
          } else if (room.unlocked) {
            ctx.strokeStyle = 'rgba(90, 64, 50, 0.06)';
            ctx.lineWidth = Math.max(0.8, 1 * z);
            ctx.stroke();
          }
        }
      }

      const accent = { mint: C.wallMint, cream: '#F5CF85', coral: C.wallCoral }[room.wallAccent];
      if (room.unlocked) {
        const center = (centerY - rear) / (2 * halfH);
        const size = Math.min(center * 0.86, this.width * 0.46 / halfW, 4.5);
        const diamond = (radius) => {
          const left = this.gridToScreen(center - radius, center + radius);
          const top = this.gridToScreen(center - radius, center - radius);
          const right = this.gridToScreen(center + radius, center - radius);
          const bottom = this.gridToScreen(center + radius, center + radius);
          ctx.beginPath();
          ctx.moveTo(left.x, left.y);
          ctx.lineTo(top.x, top.y);
          ctx.lineTo(right.x, right.y);
          ctx.lineTo(bottom.x, bottom.y);
          ctx.closePath();
        };
        diamond(size);
        ctx.fillStyle = room.id === 'living' ? C.rugBg : accent;
        ctx.fill();
        ctx.strokeStyle = room.id === 'living' ? '#89B8B8' : C.trunk;
        ctx.lineWidth = 2.5 * z;
        ctx.stroke();
        diamond(size * 0.91);
        ctx.strokeStyle = C.rugStripe;
        ctx.lineWidth = 3 * z;
        ctx.stroke();
        diamond(size * 0.49);
        ctx.fillStyle = 'rgba(255, 248, 232, 0.38)';
        ctx.fill();
      } else {
        const c1 = this.actorPosition(room.cols * 0.22, room.rows * 0.28);
        const c2 = this.actorPosition(room.cols * 0.72, room.rows * 0.76);
        ctx.strokeStyle = '#6E6960';
        ctx.lineWidth = Math.max(1.4, 2 * z);
        ctx.beginPath();
        ctx.moveTo(c1.x - 18 * z, c1.y);
        ctx.lineTo(c1.x - 5 * z, c1.y + 8 * z);
        ctx.lineTo(c1.x + 10 * z, c1.y + 3 * z);
        ctx.stroke();
        ctx.fillStyle = '#E86A42';
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.6, 2.2 * z);
        ctx.beginPath();
        ctx.moveTo(c2.x, c2.y - 24 * z);
        ctx.lineTo(c2.x + 12 * z, c2.y + 4 * z);
        ctx.lineTo(c2.x - 12 * z, c2.y + 4 * z);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF8E8';
        ctx.fillRect(c2.x - 6 * z, c2.y - 11 * z, 12 * z, 5 * z);
      }

      // Mirror the two wall faces about the center seam. Local y=0 is
      // the floor joint, so all trim and frames share the tile slope.
      const span = this.width / 2 + 2;
      const rise = span * halfH / halfW;
      const trim = Math.min(42 * z, rear * 0.26);
      for (const direction of [-1, 1]) {
        ctx.save();
        ctx.translate(this.width / 2, rear);
        ctx.transform(direction, halfH / halfW, 0, 1, 0, 0);
        const left = direction < 0;
        ctx.fillStyle = room.unlocked ? (left ? C.wallCream : C.wallSide) : (left ? C.wallLocked : '#C9C3B8');
        ctx.fillRect(0, -rear - rise - 2, span, rear + rise + 2);
        ctx.fillStyle = room.unlocked ? accent : '#B4AFA5';
        ctx.fillRect(0, -trim, span, trim);
        ctx.fillStyle = 'rgba(90,64,50,0.08)';
        ctx.fillRect(0, 0, span, 12 * z);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.6, 2.3 * z);
        ctx.beginPath();
        ctx.moveTo(0, -trim);
        ctx.lineTo(span, -trim);
        ctx.moveTo(0, 0);
        ctx.lineTo(span, 0);
        ctx.stroke();
        if (room.unlocked) this.drawWallDetail(ctx, left, span, trim);
        ctx.restore();
      }
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.6, 2.3 * z);
      ctx.beginPath();
      ctx.moveTo(this.width / 2, 0);
      ctx.lineTo(this.width / 2, rear);
      ctx.stroke();
      ctx.restore();
    }

    drawWallDetail(ctx, left, span, trim) {
      const { zoom: z, rear } = this.camera;
      const unit = Math.min(z, span / 170, rear / 156);
      const x = span * 0.51;
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(unit, unit);
      ctx.lineWidth = 2.5;
      if (left) {
        const y = -trim / unit - 76;
        ctx.fillStyle = C.trunk;
        drawRoundRect(ctx, -44, y, 88, 68, 6);
        ctx.fill();
        ctx.stroke();
        const sky = { day: '#AFE1EB', dusk: '#F3B891', night: '#526B9E' };
        ctx.fillStyle = sky[this.engine.state.atmosphere];
        ctx.fillRect(-38, y + 6, 76, 56);
        ctx.fillStyle = C.uiCream;
        ctx.fillRect(-2, y + 6, 4, 56);
        ctx.fillRect(-38, y + 32, 76, 4);
        drawRoundRect(ctx, -49, y + 65, 98, 8, 3);
        ctx.fill();
        ctx.stroke();
        if (this.engine.state.atmosphere === 'day') {
          ctx.fillStyle = 'rgba(255,250,222,0.35)';
          for (const start of [-38, 2]) {
            ctx.beginPath();
            ctx.moveTo(start, 0);
            ctx.lineTo(start + 36, 0);
            ctx.lineTo(start - 46, 130);
            ctx.lineTo(start - 82, 130);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = C.trunk;
        drawRoundRect(ctx, -35, -100, 70, 100, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#DBA876';
        drawRoundRect(ctx, -29, -94, 58, 94, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.accentYellow;
        ctx.beginPath();
        ctx.arc(19, -41, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.uiCream;
        drawRoundRect(ctx, -19, -81, 38, 21, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.ink;
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(101 + this.engine.state.rooms.indexOf(this.camera.room)), 0, -70);
      }
      ctx.restore();
    }

    addRoomLock(room) {
      this.hitTargets.push({
        type: 'room_unlock', roomId: room.id,
        x: this.width / 2 - 72, y: this.camera.centerY - 45,
        w: 144, h: 50
      });
    }

    drawFurniture(ctx, x, y, inst) {
      const z = this.camera.zoom * FURNITURE_SCALE;
      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y + 3 * z, 24 * z, 11 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.5 * z);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const id = inst.itemId;
      if (id === 'food_bowl') {
        ctx.fillStyle = '#F7C97E';
        ctx.beginPath();
        ctx.ellipse(x, y - 4 * z, 18 * z, 10 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF8E8';
        ctx.beginPath();
        ctx.ellipse(x, y - 8 * z, 15 * z, 7 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#C98A4B';
        for (let k = -1; k <= 1; k += 1) {
          ctx.beginPath();
          ctx.arc(x + k * 5 * z, y - 9 * z + Math.abs(k) * 1.5 * z, 3.2 * z, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (id === 'water_bottle') {
        const side = this.engine.furnitureApproachSide(inst);
        const tip = x + side * SPOUT_X * z;
        // Leave the spout clear on the side the rat approaches from.
        const stand = x - side * 7 * z;
        ctx.fillStyle = '#C98F5C';
        drawRoundRect(ctx, stand - 2.5 * z, y - 38 * z, 5 * z, 38 * z, 2 * z);
        ctx.fill();
        ctx.stroke();
        drawRoundRect(ctx, x - 13 * z, y - 4 * z, 26 * z, 7 * z, 3 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#A8E2E0';
        drawRoundRect(ctx, x - 9 * z, y - 56 * z, 18 * z, 30 * z, 8 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.accentYellow;
        drawRoundRect(ctx, x - 7 * z, y - 62 * z, 14 * z, 8 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#9BA8B2';
        ctx.lineWidth = Math.max(2, 3 * z);
        ctx.beginPath();
        ctx.moveTo(x, y - 26 * z);
        ctx.lineTo(tip, y - SPOUT_HEIGHT * z);
        ctx.stroke();
        ctx.fillStyle = '#7AC9E9';
        ctx.beginPath();
        ctx.arc(tip, y - (SPOUT_HEIGHT - 1) * z, 2.2 * z, 0, TAU);
        ctx.fill();
      } else if (id === 'cozy_nest') {
        ctx.fillStyle = '#C98F5C';
        drawRoundRect(ctx, x - 26 * z, y - 24 * z, 52 * z, 28 * z, 10 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF7E6';
        drawRoundRect(ctx, x - 21 * z, y - 20 * z, 20 * z, 14 * z, 6 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#A4D17A';
        drawRoundRect(ctx, x - 12 * z, y - 20 * z, 36 * z, 22 * z, 10 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.accentYellow;
        ctx.beginPath();
        ctx.arc(x + 6 * z, y - 10 * z, 3.5 * z, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'paper_tube') {
        ctx.fillStyle = '#D5A774';
        drawRoundRect(ctx, x - 24 * z, y - 20 * z, 44 * z, 22 * z, 10 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#8B6240';
        ctx.beginPath();
        ctx.ellipse(x + 17 * z, y - 9 * z, 7 * z, 10 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (id === 'wheel_basic') {
        const spin = this.time * 2.5;
        ctx.fillStyle = '#C99A6B';
        drawRoundRect(ctx, x - 16 * z, y - 4 * z, 32 * z, 8 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FCE39C';
        ctx.beginPath();
        ctx.arc(x, y - 24 * z, 21 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFF8E8';
        ctx.beginPath();
        ctx.arc(x, y - 24 * z, 14 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let s = 0; s < 4; s += 1) {
          const ang = spin + (Math.PI / 2) * s;
          ctx.beginPath();
          ctx.moveTo(x, y - 24 * z);
          ctx.lineTo(x + Math.cos(ang) * 14 * z, y - 24 * z + Math.sin(ang) * 14 * z);
          ctx.stroke();
        }
      } else if (id === 'wood_bridge') {
        ctx.fillStyle = '#C78E59';
        ctx.beginPath();
        ctx.arc(x, y, 22 * z, Math.PI, 0);
        ctx.lineTo(x + 22 * z, y + 3 * z);
        ctx.lineTo(x - 22 * z, y + 3 * z);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#8F623B';
        ctx.beginPath();
        ctx.arc(x, y + 3 * z, 12 * z, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      } else if (id === 'sand_bath') {
        ctx.fillStyle = '#CBEAF0';
        ctx.beginPath();
        ctx.ellipse(x, y - 4 * z, 22 * z, 12 * z, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F7E7C6';
        ctx.beginPath();
        ctx.ellipse(x, y - 6 * z, 16 * z, 8 * z, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'chew_wood') {
        ctx.fillStyle = '#B98257';
        drawRoundRect(ctx, x - 16 * z, y - 12 * z, 32 * z, 9 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        drawRoundRect(ctx, x - 14 * z, y - 19 * z, 28 * z, 9 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.accentCoral;
        ctx.fillRect(x - 3 * z, y - 20 * z, 6 * z, 18 * z);
      } else {
        ctx.fillStyle = '#D19963';
        drawRoundRect(ctx, x - 20 * z, y - 26 * z, 40 * z, 28 * z, 7 * z);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 20 * z, y - 14 * z);
        ctx.lineTo(x + 20 * z, y - 14 * z);
        ctx.stroke();
        ctx.fillStyle = C.accentYellow;
        ctx.beginPath();
        ctx.arc(x, y - 14 * z, 4 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
      const hitHeight = { water_bottle: 62, wheel_basic: 47 }[id] || 34;
      this.hitTargets.push({
        type: 'furniture',
        instanceId: inst.instanceId,
        itemId: inst.itemId,
        x: x - 24 * z,
        y: y - hitHeight * z,
        w: 48 * z,
        h: (hitHeight + 8) * z
      });
    }

    drawPoopDrop(ctx, x, y, drop) {
      const z = this.camera.zoom * 1.18;
      const bob = Math.sin(this.time * 4 + drop.x * 3) * 3 * z;
      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y + 2 * z, 11 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#E8A849';
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.6, 2.2 * z);
      ctx.beginPath();
      ctx.ellipse(x, y - 4 * z + bob, 10 * z, 6 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y - 10 * z + bob, 7 * z, 5 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 15 * z + bob, 3.5 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.arc(x + 9 * z, y - 17 * z + bob, 2.6 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      this.hitTargets.push({
        type: 'poop',
        poopId: drop.id,
        x: x - 20 * z,
        y: y - 28 * z,
        w: 40 * z,
        h: 36 * z
      });
    }

    drawRat(ctx, x, y, rat, walk) {
      const name = this.engine.getTemplate(rat.templateId).id;
      const sheet = this.texture('fancy/' + name + '-cycle');
      if (!sheet) return;
      const frame = walk ? walk.frame : ratFrame(rat);
      const col = frame % 8;
      const row = Math.floor(frame / 8);
      const sleeping = rat.action === 'sleep';
      const scale = this.camera.zoom * RAT_SCALE;
      const foot = walk ? walk.gait.foot : SIDE.foot;
      const widthScale = walk ? walk.widthScale : 1;
      const sitting = frame >= 52 && frame <= 64;
      const upright = frame >= 54 && frame <= 56;
      const curled = frame >= 68;
      const height = upright ? 126 : sitting ? 92 : frame >= 49 && frame <= 51 ? 68 : walk ? 64 : 56;
      const top = y - height * scale;
      const halfWidth = (sitting || curled ? 48 : 75) * scale * widthScale;
      const bottom = y + 6 * scale;

      ctx.save();
      ctx.translate(x, y);
      const facing = walk ? walk.facing : rat.facing;
      ctx.scale(facing < 0 ? -widthScale : widthScale, 1);
      ctx.fillStyle = 'rgba(90, 64, 50, 0.14)';
      ctx.beginPath();
      const radius = sitting ? 32 : curled ? 46 : 63;
      ctx.ellipse(0, 0, radius * scale, 10 * scale, 0, 0, TAU);
      ctx.fill();
      ctx.drawImage(sheet, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H,
        -FRAME_W / 2 * scale, -foot * scale, FRAME_W * scale, FRAME_H * scale);
      ctx.restore();

      const hitHeight = Math.max(44, bottom - top);
      this.hitTargets.push({
        type: 'rat', ratId: rat.ratId,
        x: x - halfWidth, y: bottom - hitHeight, w: halfWidth * 2, h: hitHeight
      });
      if (rat.bubble && !sleeping && !rat.visit && rat.action !== 'groom') {
        const size = Math.max(48, Math.min(68, 48 * this.camera.zoom));
        const bx = Math.max(4, Math.min(x - size / 2, this.width - size - 4));
        const by = Math.max(this.topInset, top - size - 4 + Math.sin(this.time * 3.5) * 3);
        this.hitTargets.push({
          type: 'rat_bubble', ratId: rat.ratId, bubbleType: rat.bubble.type,
          x: bx, y: by, w: size, h: size
        });
      }
    }

    drawParticles(ctx, room) {
      const z = this.camera.zoom;
      for (const pt of this.engine.state.particles) {
        if (pt.roomId !== room.id) continue;
        const base = this.actorPosition(pt.x, pt.y);
        const t = pt.age / pt.duration;
        const px = base.x + pt.vx * pt.age;
        const py = base.y - 14 * z + pt.vy * pt.age;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t);
        if (pt.kind === 'heart') {
          ctx.fillStyle = C.accentCoral;
        } else if (pt.kind === 'dust') {
          ctx.fillStyle = '#EFE6D5';
        } else {
          ctx.fillStyle = C.accentYellow;
        }
        ctx.beginPath();
        ctx.arc(px, py, pt.size * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawFloatingTexts(ctx, room) {
      const z = this.camera.zoom;
      for (const ft of this.engine.state.floatingTexts) {
        if (ft.roomId !== room.id) continue;
        const base = this.actorPosition(ft.x, ft.y);
        const t = ft.age / ft.duration;
        const yOff = -78 * Math.min(z, 2) - t * 44;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(t, 1.6));
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#FFF8E8';
        ctx.strokeText(ft.text, base.x, base.y + yOff);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, base.x, base.y + yOff);
        ctx.restore();
      }
    }

    drawAtmosphere(ctx, room) {
      const atm = Theme.ATMOSPHERES[this.engine.state.atmosphere] || Theme.ATMOSPHERES.day;
      if (atm.id === 'day') return;
      ctx.save();
      ctx.fillStyle = atm.overlay;
      ctx.fillRect(0, 0, this.width, this.height);

      if (atm.lampGlow && room.unlocked) {
        const z = this.camera.zoom;
        const center = { x: this.width / 2, y: this.camera.centerY };
        const rad = Math.max(220, (room.cols + room.rows) * 18) * z;
        const grad = ctx.createRadialGradient(center.x, center.y - 20 * z, 10, center.x, center.y - 20 * z, rad);
        grad.addColorStop(0, 'rgba(255, 226, 150, 0.34)');
        grad.addColorStop(1, 'rgba(255, 226, 150, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(center.x, center.y - 20 * z, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return { TILE_W, TILE_H, drawRoundRect, createTextureLoader, FancyRatSceneRenderer };
}));

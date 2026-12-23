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
  const HALF_W = TILE_W / 2;
  const HALF_H = TILE_H / 2;
  const WALL_H = 98;
  const WALL_THICK = 16;
  const RIM_H = 22;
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

  class FancyRatSceneRenderer {
    constructor(engine) {
      this.engine = engine;
      this.width = 375;
      this.height = 667;
      this.time = 0;
      this.activeRoomId = 'living';
      this.camera = {
        panX: 0,
        panY: 0,
        zoom: 0.92,
        targetPanX: 0,
        targetPanY: 0,
        targetZoom: 0.92
      };
      this.hitTargets = [];
    }

    getRoomWorldBounds(room) {
      const ox = room.originX;
      const oy = room.originY;
      const cols = room.cols;
      const rows = room.rows;
      const minX = (ox - (oy + rows)) * HALF_W - WALL_THICK;
      const maxX = ((ox + cols) - oy) * HALF_W + WALL_THICK;
      const minY = (ox + oy) * HALF_H - WALL_H - WALL_THICK;
      const maxY = (ox + cols + oy + rows) * HALF_H + RIM_H;
      return {
        minX,
        maxX,
        minY,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
        centerX: (minX + maxX) * 0.5,
        centerY: (minY + maxY) * 0.5
      };
    }

    getWorldBounds() {
      const rooms = this.engine.state.rooms || [];
      if (!rooms.length) {
        return { minX: -500, maxX: 500, minY: -200, maxY: 600, width: 1000, height: 800, centerX: 0, centerY: 200 };
      }
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const room of rooms) {
        const b = this.getRoomWorldBounds(room);
        if (b.minX < minX) minX = b.minX;
        if (b.maxX > maxX) maxX = b.maxX;
        if (b.minY < minY) minY = b.minY;
        if (b.maxY > maxY) maxY = b.maxY;
      }
      return {
        minX,
        maxX,
        minY,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
        centerX: (minX + maxX) * 0.5,
        centerY: (minY + maxY) * 0.5
      };
    }

    clampPan(panX, panY, zoom) {
      const wb = this.getWorldBounds();
      const padX = Math.max(120, this.width * 0.25);
      const padY = Math.max(120, this.height * 0.22);
      const minPanX = -wb.maxX * zoom - padX;
      const maxPanX = -wb.minX * zoom + padX;
      const minPanY = -wb.maxY * zoom - padY;
      const maxPanY = -wb.minY * zoom + padY;
      return {
        panX: Math.max(minPanX, Math.min(maxPanX, panX)),
        panY: Math.max(minPanY, Math.min(maxPanY, panY))
      };
    }

    computeRoomFit(room) {
      const b = this.getRoomWorldBounds(room);
      const topSafe = Math.min(118, this.height * 0.14);
      const bottomSafe = Math.min(96, this.height * 0.115);
      const stageHeight = Math.max(240, this.height - topSafe - bottomSafe);
      const aspect = this.width / Math.max(1, this.height);
      const zoomByStageH = (stageHeight * 1.08) / Math.max(1, b.height);
      const zoomByFullW = (this.width * 0.96) / Math.max(1, b.width);
      const targetZoom = aspect >= 0.85
        ? Math.max(0.55, Math.min(1.25, Math.min(zoomByStageH, zoomByFullW * 1.15)))
        : Math.max(0.72, Math.min(1.16, zoomByStageH));

      const stageCenterY = topSafe + stageHeight * 0.5;
      const baseAnchorY = this.height * 0.5;
      const rawPanX = -b.centerX * targetZoom;
      const rawPanY = -b.centerY * targetZoom + (stageCenterY - baseAnchorY);
      const clamped = this.clampPan(rawPanX, rawPanY, targetZoom);
      return {
        zoom: targetZoom,
        panX: clamped.panX,
        panY: clamped.panY
      };
    }

    focusOnRoom(roomOrId, immediate) {
      const room = typeof roomOrId === 'string'
        ? this.engine.getRoomById(roomOrId)
        : (roomOrId || this.engine.getRoomById(this.activeRoomId || 'living'));
      if (!room) return;
      this.activeRoomId = room.id;
      const fit = this.computeRoomFit(room);
      this.camera.targetZoom = fit.zoom;
      this.camera.targetPanX = fit.panX;
      this.camera.targetPanY = fit.panY;
      if (immediate) {
        this.camera.zoom = fit.zoom;
        this.camera.panX = fit.panX;
        this.camera.panY = fit.panY;
      }
    }

    fitOverview(immediate) {
      const wb = this.getWorldBounds();
      const topSafe = Math.min(110, this.height * 0.13);
      const bottomSafe = Math.min(100, this.height * 0.12);
      const stageHeight = Math.max(240, this.height - topSafe - bottomSafe);
      const zoomW = (this.width * 0.86) / Math.max(1, wb.width);
      const zoomH = (stageHeight * 0.88) / Math.max(1, wb.height);
      const targetZoom = Math.max(0.20, Math.min(0.85, Math.min(zoomW, zoomH)));
      const stageCenterY = topSafe + stageHeight * 0.5;
      const rawPanX = -wb.centerX * targetZoom;
      const rawPanY = -wb.centerY * targetZoom + (stageCenterY - this.height * 0.5);
      const clamped = this.clampPan(rawPanX, rawPanY, targetZoom);
      this.camera.targetZoom = targetZoom;
      this.camera.targetPanX = clamped.panX;
      this.camera.targetPanY = clamped.panY;
      if (immediate) {
        this.camera.zoom = targetZoom;
        this.camera.panX = clamped.panX;
        this.camera.panY = clamped.panY;
      }
    }

    resize(width, height) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.focusOnRoom(this.activeRoomId || 'living', true);
    }

    panBy(dx, dy) {
      const clamped = this.clampPan(this.camera.panX + dx, this.camera.panY + dy, this.camera.zoom);
      this.camera.panX = clamped.panX;
      this.camera.panY = clamped.panY;
      this.camera.targetPanX = this.camera.panX;
      this.camera.targetPanY = this.camera.panY;
    }

    zoomBy(factor) {
      const prevZoom = this.camera.zoom;
      const next = Math.max(0.20, Math.min(1.65, prevZoom * factor));
      const ratio = next / Math.max(0.01, prevZoom);
      const clamped = this.clampPan(this.camera.panX * ratio, this.camera.panY * ratio, next);
      this.camera.zoom = next;
      this.camera.targetZoom = next;
      this.camera.panX = clamped.panX;
      this.camera.panY = clamped.panY;
      this.camera.targetPanX = clamped.panX;
      this.camera.targetPanY = clamped.panY;
    }

    focusOnGrid(gx, gy) {
      const rawX = (gx - gy) * HALF_W;
      const rawY = (gx + gy) * HALF_H;
      const clamped = this.clampPan(-rawX * this.camera.zoom, -rawY * this.camera.zoom + 16, this.camera.zoom);
      this.camera.targetPanX = clamped.panX;
      this.camera.targetPanY = clamped.panY;
    }

    gridToScreen(gx, gy) {
      const cx = this.width * 0.5 + this.camera.panX;
      const cy = this.height * 0.5 + this.camera.panY;
      return {
        x: cx + (gx - gy) * HALF_W * this.camera.zoom,
        y: cy + (gx + gy) * HALF_H * this.camera.zoom
      };
    }

    hitTest(sx, sy) {
      for (let i = this.hitTargets.length - 1; i >= 0; i -= 1) {
        const t = this.hitTargets[i];
        if (sx >= t.x && sx <= t.x + t.w && sy >= t.y && sy <= t.y + t.h) {
          return t;
        }
      }
      return null;
    }

    render(ctx, dtSec) {
      const dt = Math.min(dtSec || 0.016, 0.1);
      this.time += dt;
      this.hitTargets = [];

      if (this.engine.pendingFocus) {
        if (this.engine.pendingFocus.fitRoom && this.engine.pendingFocus.roomId) {
          this.focusOnRoom(this.engine.pendingFocus.roomId, false);
        } else {
          this.focusOnGrid(this.engine.pendingFocus.gx, this.engine.pendingFocus.gy);
        }
        this.engine.pendingFocus = null;
      }

      const lerp = 1 - Math.exp(-8 * dt);
      this.camera.panX += (this.camera.targetPanX - this.camera.panX) * lerp;
      this.camera.panY += (this.camera.targetPanY - this.camera.panY) * lerp;
      this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * lerp;

      ctx.fillStyle = C.grass;
      ctx.fillRect(0, 0, this.width, this.height);
      this.drawOutdoorBackdrop(ctx);

      const rooms = this.engine.state.rooms.slice().sort(
        (a, b) => (a.originX + a.originY) - (b.originX + b.originY)
      );
      for (const room of rooms) {
        this.drawRoomFloorAndBackWalls(ctx, room);
      }

      const actors = [];
      for (const f of this.engine.state.furniture) {
        const room = this.engine.getRoomById(f.roomId);
        if (!room || !room.unlocked) continue;
        const gx = room.originX + f.gridX + 0.5;
        const gy = room.originY + f.gridY + 0.5;
        actors.push({ kind: 'furniture', depth: gx + gy, gx, gy, data: f });
      }
      for (const drop of this.engine.state.poopDrops) {
        const room = this.engine.getRoomById(drop.roomId);
        if (!room || !room.unlocked) continue;
        const gx = room.originX + drop.x;
        const gy = room.originY + drop.y;
        actors.push({ kind: 'poop', depth: gx + gy + 0.05, gx, gy, data: drop });
      }
      for (const rat of this.engine.state.rats) {
        const room = this.engine.getRoomById(rat.roomId);
        if (!room || !room.unlocked) continue;
        const gx = room.originX + rat.x;
        const gy = room.originY + rat.y;
        actors.push({ kind: 'rat', depth: gx + gy + 0.12, gx, gy, data: rat });
      }
      actors.sort((a, b) => a.depth - b.depth);

      for (const actor of actors) {
        const pt = this.gridToScreen(actor.gx, actor.gy);
        if (actor.kind === 'furniture') {
          this.drawFurniture(ctx, pt.x, pt.y, actor.data);
        } else if (actor.kind === 'poop') {
          this.drawPoopDrop(ctx, pt.x, pt.y, actor.data);
        } else if (actor.kind === 'rat') {
          this.drawRat(ctx, pt.x, pt.y, actor.data);
        }
      }

      for (const room of rooms) {
        this.drawRoomFrontRim(ctx, room, rooms);
        if (!room.unlocked) {
          this.drawRoomLockBadge(ctx, room);
        }
      }

      this.drawForegroundTrees(ctx);
      this.drawParticles(ctx);
      this.drawFloatingTexts(ctx);
      this.drawAtmosphere(ctx, rooms);
    }

    drawOutdoorBackdrop(ctx) {
      const z = this.camera.zoom;
      ctx.save();
      ctx.fillStyle = C.grassLight;
      const p1 = this.gridToScreen(-3, -11.5);
      ctx.beginPath();
      ctx.ellipse(p1.x, p1.y, 380 * z, 140 * z, -0.1, 0, Math.PI * 2);
      ctx.fill();

      const tufts = [
        [-10.2, -5.5], [-4.5, -10.8], [4.5, -10.2], [11.4, -3.2],
        [-10.5, 6.2], [11.8, 6.8], [4.2, 11.8], [-3.8, 11.2]
      ];
      ctx.strokeStyle = C.grassShadow;
      ctx.lineWidth = Math.max(1.5, 2 * z);
      ctx.lineCap = 'round';
      for (let i = 0; i < tufts.length; i += 1) {
        const p = this.gridToScreen(tufts[i][0], tufts[i][1]);
        ctx.beginPath();
        ctx.moveTo(p.x - 6 * z, p.y);
        ctx.quadraticCurveTo(p.x - 8 * z, p.y - 8 * z, p.x - 11 * z, p.y - 10 * z);
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x, p.y - 10 * z, p.x + 2 * z, p.y - 12 * z);
        ctx.moveTo(p.x + 6 * z, p.y);
        ctx.quadraticCurveTo(p.x + 8 * z, p.y - 7 * z, p.x + 11 * z, p.y - 8 * z);
        ctx.stroke();
        if (i % 2 === 0) {
          ctx.fillStyle = '#FFFDF4';
          ctx.beginPath();
          ctx.arc(p.x + 14 * z, p.y - 3 * z, 3.5 * z, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = C.accentYellow;
          ctx.beginPath();
          ctx.arc(p.x + 14 * z, p.y - 3 * z, 1.5 * z, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const backTrees = [
        { gx: -3.2, gy: -10.8, s: 1.15 },
        { gx: 4.0, gy: -10.6, s: 1.28 },
        { gx: -10.8, gy: -2.4, s: 1.05 },
        { gx: -10.6, gy: 4.5, s: 1.12 }
      ];
      for (const tree of backTrees) {
        const pt = this.gridToScreen(tree.gx, tree.gy);
        this.drawPuffyTree(ctx, pt.x, pt.y, tree.s * z);
      }
      ctx.restore();
    }

    drawForegroundTrees(ctx) {
      const z = this.camera.zoom;
      const frontTrees = [
        { gx: 12.2, gy: 4.4, s: 0.98 },
        { gx: 3.8, gy: 12.4, s: 0.95 }
      ];
      for (const tree of frontTrees) {
        const pt = this.gridToScreen(tree.gx, tree.gy);
        this.drawPuffyTree(ctx, pt.x, pt.y, tree.s * z);
      }
    }

    drawPuffyTree(ctx, x, y, s) {
      const sway = Math.sin(this.time * 1.4 + x * 0.02) * 2.2 * s;
      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.14)';
      ctx.beginPath();
      ctx.ellipse(x, y + 4 * s, 32 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = C.trunk;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.8 * s);
      drawRoundRect(ctx, x - 9 * s, y - 28 * s, 18 * s, 32 * s, 6 * s);
      ctx.fill();
      ctx.stroke();

      const blobs = [
        { dx: -18, dy: -46, r: 22, col: C.treeLeafDark },
        { dx: 18, dy: -46, r: 22, col: C.treeLeafDark },
        { dx: 0, dy: -56, r: 28, col: C.treeLeafMid },
        { dx: -12, dy: -66, r: 20, col: C.treeLeafLight },
        { dx: 13, dy: -64, r: 19, col: C.treeLeafLight },
        { dx: 0, dy: -76, r: 20, col: C.treeLeafLight }
      ];
      for (const b of blobs) {
        ctx.fillStyle = b.col;
        ctx.beginPath();
        ctx.arc(x + b.dx * s + sway, y + b.dy * s, b.r * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = C.treeLeafMid;
      ctx.beginPath();
      ctx.arc(x + sway, y - 56 * s, 25 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.treeLeafLight;
      ctx.beginPath();
      ctx.arc(x - 6 * s + sway, y - 66 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawRoomFloorAndBackWalls(ctx, room) {
      const z = this.camera.zoom;
      const ox = room.originX;
      const oy = room.originY;
      const cols = room.cols;
      const rows = room.rows;
      const wh = WALL_H * z;
      const wt = WALL_THICK * z;

      const top = this.gridToScreen(ox, oy);
      const right = this.gridToScreen(ox + cols, oy);
      const bottom = this.gridToScreen(ox + cols, oy + rows);
      const left = this.gridToScreen(ox, oy + rows);

      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.12)';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + 8 * z);
      ctx.lineTo(right.x, right.y + 12 * z);
      ctx.lineTo(bottom.x, bottom.y + 16 * z);
      ctx.lineTo(left.x, left.y + 12 * z);
      ctx.closePath();
      ctx.fill();

      for (let gx = 0; gx < cols; gx += 1) {
        for (let gy = 0; gy < rows; gy += 1) {
          const p0 = this.gridToScreen(ox + gx, oy + gy);
          const p1 = this.gridToScreen(ox + gx + 1, oy + gy);
          const p2 = this.gridToScreen(ox + gx + 1, oy + gy + 1);
          const p3 = this.gridToScreen(ox + gx, oy + gy + 1);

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

      if (room.unlocked) {
        const wallShadeL0 = this.gridToScreen(ox, oy);
        const wallShadeL1 = this.gridToScreen(ox, oy + rows);
        const wallShadeL2 = this.gridToScreen(ox + 0.55, oy + rows);
        const wallShadeL3 = this.gridToScreen(ox + 0.55, oy + 0.55);
        const wallShadeR2 = this.gridToScreen(ox + cols, oy + 0.55);
        const wallShadeR1 = this.gridToScreen(ox + cols, oy);
        ctx.fillStyle = 'rgba(90, 64, 50, 0.07)';
        ctx.beginPath();
        ctx.moveTo(wallShadeL0.x, wallShadeL0.y);
        ctx.lineTo(wallShadeL1.x, wallShadeL1.y);
        ctx.lineTo(wallShadeL2.x, wallShadeL2.y);
        ctx.lineTo(wallShadeL3.x, wallShadeL3.y);
        ctx.lineTo(wallShadeR2.x, wallShadeR2.y);
        ctx.lineTo(wallShadeR1.x, wallShadeR1.y);
        ctx.closePath();
        ctx.fill();
      }

      if (room.unlocked && room.id === 'living') {
        const padX = cols * 0.22;
        const padY = rows * 0.22;
        const r0 = this.gridToScreen(ox + padX, oy + padY);
        const r1 = this.gridToScreen(ox + cols - padX, oy + padY);
        const r2 = this.gridToScreen(ox + cols - padX, oy + rows - padY);
        const r3 = this.gridToScreen(ox + padX, oy + rows - padY);
        ctx.fillStyle = C.rugBg;
        ctx.strokeStyle = '#89B8B8';
        ctx.lineWidth = Math.max(1.5, 2.5 * z);
        ctx.beginPath();
        ctx.moveTo(r0.x, r0.y);
        ctx.lineTo(r1.x, r1.y);
        ctx.lineTo(r2.x, r2.y);
        ctx.lineTo(r3.x, r3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const inX = padX + 0.35;
        const inY = padY + 0.35;
        const ir0 = this.gridToScreen(ox + inX, oy + inY);
        const ir1 = this.gridToScreen(ox + cols - inX, oy + inY);
        const ir2 = this.gridToScreen(ox + cols - inX, oy + rows - inY);
        const ir3 = this.gridToScreen(ox + inX, oy + rows - inY);
        ctx.strokeStyle = C.rugStripe;
        ctx.lineWidth = Math.max(2, 3.2 * z);
        ctx.beginPath();
        ctx.moveTo(ir0.x, ir0.y);
        ctx.lineTo(ir1.x, ir1.y);
        ctx.lineTo(ir2.x, ir2.y);
        ctx.lineTo(ir3.x, ir3.y);
        ctx.closePath();
        ctx.stroke();

        const cr0 = this.gridToScreen(ox + cols * 0.36, oy + rows * 0.36);
        const cr1 = this.gridToScreen(ox + cols * 0.64, oy + rows * 0.36);
        const cr2 = this.gridToScreen(ox + cols * 0.64, oy + rows * 0.64);
        const cr3 = this.gridToScreen(ox + cols * 0.36, oy + rows * 0.64);
        ctx.fillStyle = 'rgba(255, 248, 232, 0.38)';
        ctx.beginPath();
        ctx.moveTo(cr0.x, cr0.y);
        ctx.lineTo(cr1.x, cr1.y);
        ctx.lineTo(cr2.x, cr2.y);
        ctx.lineTo(cr3.x, cr3.y);
        ctx.closePath();
        ctx.fill();
      } else if (room.unlocked) {
        const pad = 1.6;
        const m0 = this.gridToScreen(ox + pad, oy + pad);
        const m1 = this.gridToScreen(ox + cols - pad, oy + pad);
        const m2 = this.gridToScreen(ox + cols - pad, oy + rows - pad);
        const m3 = this.gridToScreen(ox + pad, oy + rows - pad);
        ctx.fillStyle = room.id === 'wheel_room' ? 'rgba(248, 206, 94, 0.25)' : 'rgba(234, 157, 130, 0.24)';
        ctx.strokeStyle = 'rgba(90, 64, 50, 0.16)';
        ctx.lineWidth = Math.max(1.2, 2 * z);
        ctx.beginPath();
        ctx.moveTo(m0.x, m0.y);
        ctx.lineTo(m1.x, m1.y);
        ctx.lineTo(m2.x, m2.y);
        ctx.lineTo(m3.x, m3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      if (room.unlocked && this.engine.state.atmosphere === 'day') {
        const sunBands = [
          [0.18, 0.38],
          [0.54, 0.74]
        ];
        ctx.fillStyle = 'rgba(255, 250, 224, 0.24)';
        for (const band of sunBands) {
          const s0 = this.gridToScreen(ox + 0.15, oy + rows * band[0]);
          const s1 = this.gridToScreen(ox + 0.15, oy + rows * band[1]);
          const s2 = this.gridToScreen(ox + cols * 0.36, oy + rows * band[1] + 0.55);
          const s3 = this.gridToScreen(ox + cols * 0.36, oy + rows * band[0] + 0.55);
          ctx.beginPath();
          ctx.moveTo(s0.x, s0.y);
          ctx.lineTo(s1.x, s1.y);
          ctx.lineTo(s2.x, s2.y);
          ctx.lineTo(s3.x, s3.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      if (!room.unlocked) {
        const c1 = this.gridToScreen(ox + cols * 0.3, oy + rows * 0.38);
        const c2 = this.gridToScreen(ox + cols * 0.66, oy + rows * 0.58);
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

      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.6 * z);
      ctx.lineJoin = 'round';
      ctx.fillStyle = room.unlocked ? C.wallCream : C.wallLocked;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - wh);
      ctx.lineTo(left.x, left.y - wh);
      ctx.lineTo(left.x, left.y);
      ctx.lineTo(top.x, top.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (room.unlocked && room.wallAccent === 'mint') {
        ctx.fillStyle = C.wallMint;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y - wh * 0.42);
        ctx.lineTo(left.x, left.y - wh * 0.42);
        ctx.lineTo(left.x, left.y);
        ctx.lineTo(top.x, top.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = room.unlocked ? C.wallSide : '#C9C3B8';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - wh);
      ctx.lineTo(right.x, right.y - wh);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(top.x, top.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (room.unlocked && room.wallAccent === 'mint') {
        ctx.fillStyle = '#A8CC98';
        ctx.beginPath();
        ctx.moveTo(top.x, top.y - wh * 0.42);
        ctx.lineTo(right.x, right.y - wh * 0.42);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(top.x, top.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = room.unlocked ? C.wallTop : '#DFDAD0';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - wh - wt);
      ctx.lineTo(left.x - wt, left.y - wh - wt * 0.45);
      ctx.lineTo(left.x, left.y - wh);
      ctx.lineTo(top.x, top.y - wh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(top.x, top.y - wh - wt);
      ctx.lineTo(right.x + wt, right.y - wh - wt * 0.45);
      ctx.lineTo(right.x, right.y - wh);
      ctx.lineTo(top.x, top.y - wh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (room.unlocked) {
        const winSpans = [
          [0.18, 0.38],
          [0.54, 0.74]
        ];
        for (const span of winSpans) {
          const w1 = this.gridToScreen(ox, oy + rows * span[0]);
          const w2 = this.gridToScreen(ox, oy + rows * span[1]);
          const wm = this.gridToScreen(ox, oy + rows * ((span[0] + span[1]) * 0.5));
          ctx.fillStyle = this.engine.state.atmosphere === 'night'
            ? '#526B9E'
            : (this.engine.state.atmosphere === 'dusk' ? '#F3B891' : '#A8DCE8');
          ctx.strokeStyle = C.trunk;
          ctx.lineWidth = Math.max(2, 3.8 * z);
          ctx.beginPath();
          ctx.moveTo(w1.x, w1.y - wh * 0.80);
          ctx.lineTo(w2.x, w2.y - wh * 0.80);
          ctx.lineTo(w2.x, w2.y - wh * 0.46);
          ctx.lineTo(w1.x, w1.y - wh * 0.46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = C.uiCream;
          ctx.lineWidth = Math.max(1.2, 2 * z);
          ctx.beginPath();
          ctx.moveTo(wm.x, wm.y - wh * 0.80);
          ctx.lineTo(wm.x, wm.y - wh * 0.46);
          ctx.moveTo(w1.x, w1.y - wh * 0.63);
          ctx.lineTo(w2.x, w2.y - wh * 0.63);
          ctx.stroke();

          ctx.strokeStyle = C.ink;
          ctx.lineWidth = Math.max(1.2, 2 * z);
          ctx.beginPath();
          ctx.moveTo(w1.x, w1.y - wh * 0.80);
          ctx.lineTo(w2.x, w2.y - wh * 0.80);
          ctx.lineTo(w2.x, w2.y - wh * 0.46);
          ctx.lineTo(w1.x, w1.y - wh * 0.46);
          ctx.closePath();
          ctx.stroke();
        }

        const p1 = this.gridToScreen(ox + cols * 0.22, oy);
        const p2 = this.gridToScreen(ox + cols * 0.38, oy);
        ctx.fillStyle = '#F7D794';
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.4, 2.2 * z);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - wh * 0.78);
        ctx.lineTo(p2.x, p2.y - wh * 0.78);
        ctx.lineTo(p2.x, p2.y - wh * 0.48);
        ctx.lineTo(p1.x, p1.y - wh * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const p3 = this.gridToScreen(ox + cols * 0.46, oy);
        const p4 = this.gridToScreen(ox + cols * 0.62, oy);
        ctx.fillStyle = '#EBC4A4';
        ctx.beginPath();
        ctx.moveTo(p3.x, p3.y - wh * 0.74);
        ctx.lineTo(p4.x, p4.y - wh * 0.74);
        ctx.lineTo(p4.x, p4.y - wh * 0.50);
        ctx.lineTo(p3.x, p3.y - wh * 0.50);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const lampPos = this.gridToScreen(ox + cols * 0.76, oy);
        ctx.fillStyle = C.accentYellow;
        ctx.beginPath();
        ctx.arc(lampPos.x, lampPos.y - wh * 0.68, 6.5 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (room.id === 'living') {
          const wheelRoom = this.engine.getRoomById('wheel_room');
          const d1 = this.gridToScreen(ox + cols * 0.66, oy);
          const d2 = this.gridToScreen(ox + cols * 0.84, oy);
          ctx.fillStyle = (wheelRoom && wheelRoom.unlocked) ? '#8B684C' : '#C99666';
          ctx.strokeStyle = C.ink;
          ctx.lineWidth = Math.max(1.6, 2.4 * z);
          ctx.beginPath();
          ctx.moveTo(d1.x, d1.y);
          ctx.lineTo(d1.x, d1.y - wh * 0.56);
          ctx.lineTo(d2.x, d2.y - wh * 0.56);
          ctx.lineTo(d2.x, d2.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (!wheelRoom || !wheelRoom.unlocked) {
            ctx.fillStyle = C.accentYellow;
            ctx.beginPath();
            ctx.arc((d1.x + d2.x) * 0.5 + 8 * z, (d1.y + d2.y) * 0.5 - wh * 0.25, 3 * z, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.5 * z);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(left.x, left.y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    drawRoomFrontRim(ctx, room, allRooms) {
      const z = this.camera.zoom;
      const ox = room.originX;
      const oy = room.originY;
      const left = this.gridToScreen(ox, oy + room.rows);
      const bottom = this.gridToScreen(ox + room.cols, oy + room.rows);
      const right = this.gridToScreen(ox + room.cols, oy);
      const rimH = RIM_H * z;

      const roomsList = allRooms || this.engine.state.rooms || [];
      const hasFrontLeftNeighbor = roomsList.some((other) => (
        other.id !== room.id &&
        other.originY === oy + room.rows &&
        other.originX < ox + room.cols &&
        other.originX + other.cols > ox
      ));
      const hasFrontRightNeighbor = roomsList.some((other) => (
        other.id !== room.id &&
        other.originX === ox + room.cols &&
        other.originY < oy + room.rows &&
        other.originY + other.rows > oy
      ));

      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.5 * z);
      ctx.lineJoin = 'round';

      if (!hasFrontLeftNeighbor) {
        ctx.fillStyle = room.unlocked ? C.wallCoral : '#ABA49A';
        ctx.beginPath();
        ctx.moveTo(left.x, left.y);
        ctx.lineTo(bottom.x, bottom.y);
        ctx.lineTo(bottom.x, bottom.y + rimH);
        ctx.lineTo(left.x, left.y + rimH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      if (!hasFrontRightNeighbor) {
        ctx.fillStyle = room.unlocked ? '#D8866C' : '#969087';
        ctx.beginPath();
        ctx.moveTo(bottom.x, bottom.y);
        ctx.lineTo(right.x, right.y);
        ctx.lineTo(right.x, right.y + rimH);
        ctx.lineTo(bottom.x, bottom.y + rimH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    drawRoomLockBadge(ctx, room) {
      const z = this.camera.zoom;
      const center = this.gridToScreen(room.originX + room.cols * 0.5, room.originY + room.rows * 0.5);
      const bob = Math.sin(this.time * 2.6 + room.originX) * 4;
      const bw = Math.max(106, 128 * z);
      const bh = Math.max(42, 48 * z);
      const bx = center.x - bw / 2;
      const by = center.y - bh / 2 - 22 * z + bob;

      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.22)';
      drawRoundRect(ctx, bx, by + 4, bw, bh, bh / 2);
      ctx.fill();

      ctx.fillStyle = C.uiCream;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2.6;
      drawRoundRect(ctx, bx, by, bw, bh, bh / 2);
      ctx.fill();
      ctx.stroke();

      const sr = bh * 0.36;
      ctx.fillStyle = C.accentYellow;
      ctx.beginPath();
      ctx.arc(bx + bh * 0.5, by + bh * 0.5, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.font = 'bold ' + Math.round(bh * 0.38) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(room.requiredLevel), bx + bh * 0.5, by + bh * 0.52);

      ctx.textAlign = 'left';
      ctx.font = 'bold ' + Math.round(bh * 0.34) + 'px sans-serif';
      ctx.fillText('星解锁', bx + bh * 0.96, by + bh * 0.52);
      ctx.restore();

      this.hitTargets.push({
        type: 'room_unlock',
        roomId: room.id,
        x: bx - 10,
        y: by - 10,
        w: bw + 20,
        h: bh + 20
      });
    }

    drawFurniture(ctx, x, y, inst) {
      const z = this.camera.zoom * 1.22;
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
        ctx.fillStyle = '#A8E2E0';
        drawRoundRect(ctx, x - 9 * z, y - 42 * z, 18 * z, 30 * z, 8 * z);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = C.accentYellow;
        drawRoundRect(ctx, x - 7 * z, y - 48 * z, 14 * z, 8 * z, 4 * z);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#9BA8B2';
        ctx.lineWidth = Math.max(2, 3 * z);
        ctx.beginPath();
        ctx.moveTo(x, y - 12 * z);
        ctx.lineTo(x + 8 * z, y - 3 * z);
        ctx.stroke();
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
      this.hitTargets.push({
        type: 'furniture',
        instanceId: inst.instanceId,
        itemId: inst.itemId,
        x: x - 24 * z,
        y: y - 34 * z,
        w: 48 * z,
        h: 42 * z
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

    drawRat(ctx, x, y, rat) {
      const z = this.camera.zoom * 1.24;
      const tpl = this.engine.getTemplate(rat.templateId);
      const hop = rat.action === 'walk'
        ? Math.abs(Math.sin(rat.walkPhase)) * 7 * z
        : Math.sin(this.time * 3 + x * 0.1) * 1.6 * z;
      const dir = rat.facing >= 0 ? 1 : -1;

      ctx.save();
      ctx.fillStyle = 'rgba(90, 64, 50, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y + 3 * z, 19 * z, 9 * z, 0, 0, Math.PI * 2);
      ctx.fill();

      const ry = y - hop;

      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(4.5, 7 * z);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - dir * 14 * z, ry - 6 * z);
      ctx.quadraticCurveTo(x - dir * 28 * z, ry - 8 * z, x - dir * 24 * z, ry - 18 * z);
      ctx.stroke();
      ctx.strokeStyle = tpl.tailColor;
      ctx.lineWidth = Math.max(2.5, 4 * z);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
      ctx.lineWidth = Math.max(4, 6 * z);
      ctx.beginPath();
      ctx.ellipse(x, ry - 14 * z, 19 * z, 15 * z, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = tpl.bodyColor;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(2.2, 3.0 * z);
      ctx.beginPath();
      ctx.ellipse(x, ry - 14 * z, 18.5 * z, 15 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (tpl.patchColor) {
        ctx.fillStyle = tpl.patchColor;
        ctx.beginPath();
        ctx.ellipse(x - dir * 5 * z, ry - 16 * z, 8 * z, 6.5 * z, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      const earPositions = [
        { ex: x - dir * 4 * z, ey: ry - 27 * z },
        { ex: x + dir * 9 * z, ey: ry - 26 * z }
      ];
      for (const ep of earPositions) {
        ctx.fillStyle = tpl.bodyColor;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.8, 2.5 * z);
        ctx.beginPath();
        ctx.arc(ep.ex, ep.ey, 7.2 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = tpl.earInner;
        ctx.beginPath();
        ctx.arc(ep.ex, ep.ey, 4 * z, 0, Math.PI * 2);
        ctx.fill();
      }

      const faceX = x + dir * 6 * z;
      const faceY = ry - 15 * z;
      if (rat.action === 'sleep') {
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.6, 2.2 * z);
        ctx.beginPath();
        ctx.arc(faceX - 3 * z, faceY, 2.5 * z, 0, Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(faceX + 5 * z, faceY, 2.5 * z, 0, Math.PI);
        ctx.stroke();
        ctx.fillStyle = C.ink;
        ctx.font = 'bold ' + Math.round(13 * z) + 'px sans-serif';
        ctx.fillText('Zzz', x + 12 * z, ry - 34 * z - Math.sin(this.time * 2) * 3 * z);
      } else {
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(faceX - 3.5 * z, faceY, 2.3 * z, 0, Math.PI * 2);
        ctx.arc(faceX + 5 * z, faceY, 2.3 * z, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(faceX - 4.2 * z, faceY - 0.9 * z, 0.9 * z, 0, Math.PI * 2);
        ctx.arc(faceX + 4.3 * z, faceY - 0.9 * z, 0.9 * z, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = tpl.cheekColor;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(faceX - 6.5 * z, faceY + 3.2 * z, 3.2 * z, 2 * z, 0, 0, Math.PI * 2);
      ctx.ellipse(faceX + 7.5 * z, faceY + 3.2 * z, 3.2 * z, 2 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#F28B9C';
      ctx.beginPath();
      ctx.arc(faceX + dir * 1.2 * z, faceY + 2.5 * z, 2 * z, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = tpl.earInner;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.4, 1.8 * z);
      ctx.beginPath();
      ctx.arc(x - 6 * z, ry - 1 * z, 3.2 * z, 0, Math.PI * 2);
      ctx.arc(x + 7 * z, ry - 1 * z, 3.2 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (rat.bubble) {
        const bSize = Math.max(34, 40 * z);
        const bBob = Math.sin(this.time * 3.5) * 3.5;
        const bx = x - bSize / 2;
        const by = ry - 36 * z - bSize + bBob;
        ctx.fillStyle = 'rgba(90, 64, 50, 0.16)';
        drawRoundRect(ctx, bx, by + 3, bSize, bSize, 11);
        ctx.fill();
        ctx.fillStyle = C.uiCream;
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2.4;
        drawRoundRect(ctx, bx, by, bSize, bSize, 11);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 5, by + bSize - 1);
        ctx.lineTo(x + 5, by + bSize - 1);
        ctx.lineTo(x, by + bSize + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = Math.round(bSize * 0.52) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rat.bubble.icon, x, by + bSize * 0.52);

        this.hitTargets.push({
          type: 'rat_bubble',
          ratId: rat.ratId,
          bubbleType: rat.bubble.type,
          x: bx - 8,
          y: by - 8,
          w: bSize + 16,
          h: bSize + 20
        });
      }

      ctx.restore();
      this.hitTargets.push({
        type: 'rat',
        ratId: rat.ratId,
        x: x - 24 * z,
        y: ry - 34 * z,
        w: 48 * z,
        h: 40 * z
      });
    }

    drawParticles(ctx) {
      const z = this.camera.zoom;
      for (const pt of this.engine.state.particles) {
        const room = this.engine.getRoomById(pt.roomId);
        if (!room) continue;
        const base = this.gridToScreen(room.originX + pt.x, room.originY + pt.y);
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

    drawFloatingTexts(ctx) {
      const z = this.camera.zoom;
      for (const ft of this.engine.state.floatingTexts) {
        const room = this.engine.getRoomById(ft.roomId);
        if (!room) continue;
        const base = this.gridToScreen(room.originX + ft.x, room.originY + ft.y);
        const t = ft.age / ft.duration;
        const yOff = -36 * z - t * 44;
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

    drawAtmosphere(ctx, rooms) {
      const atm = Theme.ATMOSPHERES[this.engine.state.atmosphere] || Theme.ATMOSPHERES.day;
      if (atm.id === 'day') return;
      ctx.save();
      ctx.fillStyle = atm.overlay;
      ctx.fillRect(0, 0, this.width, this.height);

      if (atm.lampGlow) {
        const z = this.camera.zoom;
        for (const room of rooms) {
          if (!room.unlocked) continue;
          const center = this.gridToScreen(room.originX + room.cols * 0.5, room.originY + room.rows * 0.45);
          const rad = Math.max(220, (room.cols + room.rows) * 18) * z;
          const grad = ctx.createRadialGradient(center.x, center.y - 20 * z, 10, center.x, center.y - 20 * z, rad);
          grad.addColorStop(0, 'rgba(255, 226, 150, 0.34)');
          grad.addColorStop(1, 'rgba(255, 226, 150, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(center.x, center.y - 20 * z, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  return {
    TILE_W,
    TILE_H,
    FancyRatSceneRenderer
  };
}));

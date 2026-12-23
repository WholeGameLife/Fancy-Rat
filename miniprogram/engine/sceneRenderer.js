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
  const TILE_H = 48;
  const HALF_W = TILE_W / 2;
  const HALF_H = TILE_H / 2;
  const WALL_H = 74;
  const WALL_THICK = 14;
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
      this.camera = {
        panX: 0,
        panY: 42,
        zoom: 0.72,
        targetPanX: 0,
        targetPanY: 42,
        targetZoom: 0.72
      };
      this.hitTargets = [];
    }

    resize(width, height) {
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      const baseZoom = Math.max(0.56, Math.min(0.95, this.width / 520));
      this.camera.zoom = baseZoom;
      this.camera.targetZoom = baseZoom;
    }

    panBy(dx, dy) {
      const limX = 320;
      const limY = 280;
      this.camera.panX = Math.max(-limX, Math.min(limX, this.camera.panX + dx));
      this.camera.panY = Math.max(-limY, Math.min(limY, this.camera.panY + dy));
      this.camera.targetPanX = this.camera.panX;
      this.camera.targetPanY = this.camera.panY;
    }

    zoomBy(factor) {
      const next = Math.max(0.5, Math.min(1.45, this.camera.zoom * factor));
      this.camera.zoom = next;
      this.camera.targetZoom = next;
    }

    focusOnGrid(gx, gy) {
      const rawX = (gx - gy) * HALF_W;
      const rawY = (gx + gy) * HALF_H;
      this.camera.targetPanX = Math.max(-320, Math.min(320, -rawX * this.camera.zoom));
      this.camera.targetPanY = Math.max(-260, Math.min(260, -rawY * this.camera.zoom + 30));
    }

    gridToScreen(gx, gy) {
      const cx = this.width * 0.5 + this.camera.panX;
      const cy = this.height * 0.44 + this.camera.panY;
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
        this.focusOnGrid(this.engine.pendingFocus.gx, this.engine.pendingFocus.gy);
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
        this.drawRoomFrontRim(ctx, room);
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
      const p1 = this.gridToScreen(-2, -7.5);
      ctx.beginPath();
      ctx.ellipse(p1.x, p1.y, 290 * z, 110 * z, -0.1, 0, Math.PI * 2);
      ctx.fill();

      const tufts = [
        [-5.5, -3.5], [-1.5, -7.2], [4.5, -6.5], [7.2, -1.2],
        [-6.5, 4.2], [7.4, 5.2], [2.2, 7.6], [-2.8, 7.2]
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
        { gx: -1.6, gy: -6.8, s: 1.05 },
        { gx: 2.2, gy: -7.2, s: 1.2 },
        { gx: -6.6, gy: -1.6, s: 0.95 }
      ];
      for (const tree of backTrees) {
        const pt = this.gridToScreen(tree.gx, tree.gy);
        this.drawPuffyTree(ctx, pt.x, pt.y, tree.s * z);
      }
      ctx.restore();
    }

    drawForegroundTrees(ctx) {
      const z = this.camera.zoom;
      const pt = this.gridToScreen(7.2, 2.2);
      this.drawPuffyTree(ctx, pt.x, pt.y, 0.9 * z);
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
          }
        }
      }

      if (room.unlocked && room.id === 'living') {
        const r0 = this.gridToScreen(ox + 1.4, oy + 1.5);
        const r1 = this.gridToScreen(ox + 4.4, oy + 1.5);
        const r2 = this.gridToScreen(ox + 4.4, oy + 4.2);
        const r3 = this.gridToScreen(ox + 1.4, oy + 4.2);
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

        const ir0 = this.gridToScreen(ox + 1.65, oy + 1.75);
        const ir1 = this.gridToScreen(ox + 4.15, oy + 1.75);
        const ir2 = this.gridToScreen(ox + 4.15, oy + 3.95);
        const ir3 = this.gridToScreen(ox + 1.65, oy + 3.95);
        ctx.strokeStyle = C.rugStripe;
        ctx.lineWidth = Math.max(2, 3.2 * z);
        ctx.beginPath();
        ctx.moveTo(ir0.x, ir0.y);
        ctx.lineTo(ir1.x, ir1.y);
        ctx.lineTo(ir2.x, ir2.y);
        ctx.lineTo(ir3.x, ir3.y);
        ctx.closePath();
        ctx.stroke();
      }

      if (!room.unlocked) {
        const c1 = this.gridToScreen(ox + 1.6, oy + 2.0);
        const c2 = this.gridToScreen(ox + 3.3, oy + 2.6);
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
        const w1 = this.gridToScreen(ox, oy + rows * 0.25);
        const w2 = this.gridToScreen(ox, oy + rows * 0.52);
        ctx.fillStyle = this.engine.state.atmosphere === 'night' ? '#5874A8' : '#A8DCE8';
        ctx.strokeStyle = C.trunk;
        ctx.lineWidth = Math.max(2, 4 * z);
        ctx.beginPath();
        ctx.moveTo(w1.x, w1.y - wh * 0.78);
        ctx.lineTo(w2.x, w2.y - wh * 0.78);
        ctx.lineTo(w2.x, w2.y - wh * 0.42);
        ctx.lineTo(w1.x, w1.y - wh * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.2, 2 * z);
        ctx.stroke();

        const p1 = this.gridToScreen(ox + cols * 0.35, oy);
        const p2 = this.gridToScreen(ox + cols * 0.55, oy);
        ctx.fillStyle = '#F7D794';
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = Math.max(1.4, 2.2 * z);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y - wh * 0.72);
        ctx.lineTo(p2.x, p2.y - wh * 0.72);
        ctx.lineTo(p2.x, p2.y - wh * 0.44);
        ctx.lineTo(p1.x, p1.y - wh * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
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

    drawRoomFrontRim(ctx, room) {
      const z = this.camera.zoom;
      const ox = room.originX;
      const oy = room.originY;
      const left = this.gridToScreen(ox, oy + room.rows);
      const bottom = this.gridToScreen(ox + room.cols, oy + room.rows);
      const right = this.gridToScreen(ox + room.cols, oy);
      const rimH = 18 * z;

      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(1.8, 2.5 * z);
      ctx.lineJoin = 'round';

      ctx.fillStyle = room.unlocked ? C.wallCoral : '#ABA49A';
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.lineTo(bottom.x, bottom.y + rimH);
      ctx.lineTo(left.x, left.y + rimH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = room.unlocked ? '#D8866C' : '#969087';
      ctx.beginPath();
      ctx.moveTo(bottom.x, bottom.y);
      ctx.lineTo(right.x, right.y);
      ctx.lineTo(right.x, right.y + rimH);
      ctx.lineTo(bottom.x, bottom.y + rimH);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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
      const z = this.camera.zoom;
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
      const z = this.camera.zoom;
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
      const z = this.camera.zoom;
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
          const rad = 160 * z;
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

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const theme = require('./theme.js');
    module.exports = factory(theme);
  } else {
    root.FancyRatEngine = factory(root.FancyRatTheme);
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (Theme) {
  'use strict';

  const STORAGE_KEY = 'fancy_rat_verify_state_v1';
  const MAX_OFFLINE_SECONDS = 8 * 3600;

  const ROOM_LAYOUT_BLUEPRINTS = {
    living: { originX: 0, originY: 0, cols: 10, rows: 10 },
    wheel_room: { originX: 0, originY: -8, cols: 8, rows: 8 },
    storage: { originX: -8, originY: 0, cols: 8, rows: 8 }
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function formatCompact(num) {
    const value = Math.floor(Number(num) || 0);
    if (value >= 1000000) return (value / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'M';
    if (value >= 1000) return (value / 1000).toFixed(2).replace(/\.?0+$/, '') + 'K';
    return String(value);
  }

  function createInitialState(nowMs) {
    const ts = nowMs || Date.now();
    return {
      revision: 1,
      houseLevel: 1,
      houseExp: 35,
      houseExpMax: 100,
      happyPoop: 160,
      nutToken: 16,
      lifeMode: 'caged',
      atmosphere: 'day',
      soundEnabled: true,
      lastSettledAt: ts,
      rooms: [
        {
          id: 'living',
          name: '起居鼠笼大厅',
          unlocked: true,
          requiredLevel: 1,
          unlockCost: 0,
          originX: 0,
          originY: 0,
          cols: 10,
          rows: 10,
          floorStyle: 'checker',
          wallAccent: 'mint'
        },
        {
          id: 'wheel_room',
          name: '跑轮房 102',
          unlocked: false,
          requiredLevel: 2,
          unlockCost: 300,
          originX: 0,
          originY: -8,
          cols: 8,
          rows: 8,
          floorStyle: 'wood',
          wallAccent: 'cream'
        },
        {
          id: 'storage',
          name: '坚果储藏室',
          unlocked: false,
          requiredLevel: 3,
          unlockCost: 500,
          originX: -8,
          originY: 0,
          cols: 8,
          rows: 8,
          floorStyle: 'wood',
          wallAccent: 'coral'
        }
      ],
      furniture: [
        { instanceId: 'f_1', itemId: 'food_bowl', roomId: 'living', gridX: 3, gridY: 3 },
        { instanceId: 'f_2', itemId: 'water_bottle', roomId: 'living', gridX: 4, gridY: 2 },
        { instanceId: 'f_3', itemId: 'cozy_nest', roomId: 'living', gridX: 5, gridY: 3 },
        { instanceId: 'f_4', itemId: 'paper_tube', roomId: 'living', gridX: 3, gridY: 7 },
        { instanceId: 'f_5', itemId: 'chew_wood', roomId: 'living', gridX: 5, gridY: 6 }
      ],
      rats: [
        {
          ratId: 'rat_naitang',
          templateId: 'naitang',
          roomId: 'living',
          x: 4.8,
          y: 4.9,
          targetX: 4.8,
          targetY: 4.9,
          facing: 1,
          satiety: 62,
          water: 58,
          affection: 38,
          playNeed: 48,
          health: 92,
          action: 'idle',
          actionTimer: 1.4,
          walkPhase: 0,
          bubble: { type: 'hungry', icon: '🥕', label: '想吃零食' }
        }
      ],
      poopDrops: [
        { id: 'poop_init_1', roomId: 'living', x: 5.5, y: 5.4, value: 24, bornAt: ts }
      ],
      questIndex: 0,
      questProgress: 0,
      questCompletedAll: false,
      discoveredBehaviors: ['bh_eat'],
      liveFeed: [
        { id: 'feed_1', text: '奶糖在纸筒边偷偷打招呼。', ratId: 'rat_naitang', createdAt: ts },
        { id: 'feed_2', text: '奶糖肚子咕咕叫，想吃坚果啦！', ratId: 'rat_naitang', createdAt: ts }
      ],
      floatingTexts: [],
      particles: [],
      offlineReport: {
        available: true,
        offlineMinutes: 145,
        wheelMeters: 186,
        favoriteFurniture: '牛皮纸筒',
        highlightStory: '奶糖趁你离开时往纸筒里藏了 3 颗瓜子，还绕着食盆巡逻了两圈。',
        baseReward: 120,
        claimedBase: false,
        claimedDouble: false
      },
      dailyCheckInDone: false
    };
  }

  class FancyRatGameEngine {
    constructor(savedState) {
      this.state = savedState || createInitialState(Date.now());
      this.migrateRoomDimensions();
      this.uidCounter = 100;
      this.poopSpawnTimer = 6.5;
      this.attrDecayTimer = 0;
      this.eventTimer = 14;
      this.pendingFocus = null;
    }

    migrateRoomDimensions() {
      if (!this.state || !Array.isArray(this.state.rooms)) return;
      for (const room of this.state.rooms) {
        const bp = ROOM_LAYOUT_BLUEPRINTS[room.id];
        if (!bp) continue;
        const oldCols = room.cols || bp.cols;
        const oldRows = room.rows || bp.rows;
        if (oldCols === bp.cols && oldRows === bp.rows && room.originX === bp.originX && room.originY === bp.originY) {
          continue;
        }
        const shiftX = Math.floor((bp.cols - oldCols) / 2);
        const shiftY = Math.floor((bp.rows - oldRows) / 2);
        room.originX = bp.originX;
        room.originY = bp.originY;
        room.cols = bp.cols;
        room.rows = bp.rows;

        if (Array.isArray(this.state.furniture)) {
          for (const f of this.state.furniture) {
            if (f.roomId === room.id) {
              f.gridX = clamp((f.gridX || 0) + shiftX, 0, bp.cols - 1);
              f.gridY = clamp((f.gridY || 0) + shiftY, 0, bp.rows - 1);
            }
          }
        }
        if (Array.isArray(this.state.rats)) {
          for (const rat of this.state.rats) {
            if (rat.roomId === room.id) {
              rat.x = clamp((rat.x || 2.5) + shiftX, 0.8, bp.cols - 0.8);
              rat.y = clamp((rat.y || 2.5) + shiftY, 0.8, bp.rows - 0.8);
              rat.targetX = clamp((rat.targetX || rat.x) + shiftX, 0.8, bp.cols - 0.8);
              rat.targetY = clamp((rat.targetY || rat.y) + shiftY, 0.8, bp.rows - 0.8);
            }
          }
        }
        if (Array.isArray(this.state.poopDrops)) {
          for (const drop of this.state.poopDrops) {
            if (drop.roomId === room.id) {
              drop.x = clamp((drop.x || 2.5) + shiftX, 0.8, bp.cols - 0.8);
              drop.y = clamp((drop.y || 2.5) + shiftY, 0.8, bp.rows - 0.8);
            }
          }
        }
      }
    }

    nextId(prefix) {
      this.uidCounter += 1;
      return prefix + '_' + this.uidCounter + '_' + (Date.now() % 10000);
    }

    getTemplate(templateId) {
      return Theme.RAT_TEMPLATES.find((t) => t.id === templateId) || Theme.RAT_TEMPLATES[0];
    }

    getCatalogItem(itemId) {
      return Theme.FURNITURE_CATALOG.find((item) => item.id === itemId) || Theme.FURNITURE_CATALOG[0];
    }

    getSafeFacilityCount() {
      let score = 0;
      for (const f of this.state.furniture) {
        const meta = this.getCatalogItem(f.itemId);
        if (meta && meta.safeScore > 0) score += meta.safeScore;
      }
      return score;
    }

    getHourlyRate() {
      let base = 0;
      for (const rat of this.state.rats) {
        const moodFactor = (rat.satiety + rat.water + rat.health) / 300;
        base += Math.round(36 * (0.65 + moodFactor * 0.7));
      }
      for (const f of this.state.furniture) {
        const meta = this.getCatalogItem(f.itemId);
        base += meta ? meta.rateBonus : 10;
      }
      if (this.state.lifeMode === 'freeRoam') base = Math.round(base * 1.18);
      if (this.state.lifeMode === 'safeRoam') base = Math.round(base * 1.28);
      return Math.max(24, base);
    }

    getCurrentQuest() {
      if (this.state.questCompletedAll) {
        return {
          id: 'q_done',
          title: '全部引导已完成 · 自由陪伴鼠鼠中',
          progress: 1,
          target: 1,
          claimable: false,
          done: true
        };
      }
      const q = Theme.QUEST_CHAIN[this.state.questIndex] || Theme.QUEST_CHAIN[Theme.QUEST_CHAIN.length - 1];
      const progress = Math.min(this.state.questProgress, q.target);
      return {
        id: q.id,
        title: q.title,
        type: q.type,
        progress,
        target: q.target,
        rewardPoop: q.rewardPoop,
        rewardExp: q.rewardExp,
        claimable: progress >= q.target,
        done: false
      };
    }

    advanceQuest(type, amount) {
      if (this.state.questCompletedAll) return;
      const q = Theme.QUEST_CHAIN[this.state.questIndex];
      if (!q || q.type !== type) return;
      this.state.questProgress = Math.min(q.target, this.state.questProgress + (amount || 1));
    }

    claimCurrentQuest() {
      const q = this.getCurrentQuest();
      if (!q.claimable || q.done) return { ok: false, reason: '目标尚未达成' };
      this.state.happyPoop += q.rewardPoop;
      this.addHouseExp(q.rewardExp);
      this.pushFeed('目标完成！获得 +' + q.rewardPoop + ' 开心便便与星级经验。', this.state.rats[0]?.ratId);
      if (this.state.questIndex + 1 >= Theme.QUEST_CHAIN.length) {
        this.state.questCompletedAll = true;
      } else {
        this.state.questIndex += 1;
        this.state.questProgress = 0;
      }
      this.state.revision += 1;
      return { ok: true, rewardPoop: q.rewardPoop, rewardExp: q.rewardExp };
    }

    addHouseExp(amount) {
      this.state.houseExp += amount;
      while (this.state.houseExp >= this.state.houseExpMax) {
        this.state.houseExp -= this.state.houseExpMax;
        this.state.houseLevel += 1;
        this.state.houseExpMax = Math.round(this.state.houseExpMax * 1.35);
        this.state.nutToken += 5;
        this.pushFeed('恭喜！小屋升至 ' + this.state.houseLevel + ' 星，赠送 5 颗坚果零食！', this.state.rats[0]?.ratId);
      }
    }

    unlockBehavior(behaviorId) {
      if (this.state.discoveredBehaviors.indexOf(behaviorId) === -1) {
        this.state.discoveredBehaviors.push(behaviorId);
        const meta = Theme.CODEX_BEHAVIORS.find((b) => b.id === behaviorId);
        if (meta) {
          this.addHouseExp(20);
          this.pushFeed('解锁新行为图鉴：《' + meta.title + '》！', this.state.rats[0]?.ratId);
        }
      }
    }

    pushFeed(text, ratId) {
      const item = {
        id: this.nextId('feed'),
        text,
        ratId: ratId || null,
        createdAt: Date.now()
      };
      this.state.liveFeed.unshift(item);
      if (this.state.liveFeed.length > 2) {
        this.state.liveFeed.length = 2;
      }
    }

    spawnFloatingText(roomId, gx, gy, text, color) {
      this.state.floatingTexts.push({
        id: this.nextId('ft'),
        roomId,
        x: gx,
        y: gy,
        text,
        color: color || '#5A4032',
        age: 0,
        duration: 1.35
      });
    }

    spawnBurst(roomId, gx, gy, kind, count) {
      const total = count || 10;
      for (let idx = 0; idx < total; idx += 1) {
        const angle = (Math.PI * 2 * idx) / total + Math.random() * 0.4;
        const speed = 18 + Math.random() * 44;
        this.state.particles.push({
          id: this.nextId('pt'),
          roomId,
          x: gx,
          y: gy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 26,
          kind: kind || 'star',
          size: 5 + Math.random() * 6,
          age: 0,
          duration: 0.75 + Math.random() * 0.45
        });
      }
    }

    getRoomById(roomId) {
      return this.state.rooms.find((r) => r.id === roomId) || this.state.rooms[0];
    }

    worldGridOf(roomId, localX, localY) {
      const room = this.getRoomById(roomId);
      return {
        gx: room.originX + localX,
        gy: room.originY + localY
      };
    }

    cycleLifeMode() {
      const order = ['caged', 'freeRoam', 'safeRoam'];
      const curIdx = order.indexOf(this.state.lifeMode);
      let nextMode = order[(curIdx + 1) % order.length];
      if (nextMode === 'safeRoam' && this.getSafeFacilityCount() < 2) {
        nextMode = 'caged';
        this.pushFeed('安全放风需要至少 2 件安全/生活设施（如水壶+磨牙木）。', this.state.rats[0]?.ratId);
      }
      this.state.lifeMode = nextMode;
      this.state.revision += 1;

      const modeNames = { caged: '关笼休整', freeRoam: '普通放风', safeRoam: '安全放风' };
      const firstRat = this.state.rats[0];
      if (nextMode === 'freeRoam' || nextMode === 'safeRoam') {
        this.advanceQuest('mode_roam', 1);
        this.unlockBehavior('bh_tube');
        if (firstRat) {
          firstRat.playNeed = clamp(firstRat.playNeed - 24, 0, 100);
          firstRat.affection = clamp(firstRat.affection + 8, 0, 100);
          firstRat.action = 'happy';
          firstRat.actionTimer = 1.8;
          this.spawnBurst(firstRat.roomId, firstRat.x, firstRat.y, 'heart', 8);
          this.spawnFloatingText(firstRat.roomId, firstRat.x, firstRat.y, modeNames[nextMode] + '!', '#E87B35');
        }
      }
      this.pushFeed('已切换至「' + modeNames[nextMode] + '」模式，观察鼠鼠的新反应吧！', firstRat?.ratId);
      return { ok: true, mode: nextMode, label: modeNames[nextMode] };
    }

    careRat(ratId, actionType) {
      const rat = this.state.rats.find((r) => r.ratId === ratId) || this.state.rats[0];
      if (!rat) return { ok: false };
      const tpl = this.getTemplate(rat.templateId);

      let text = '';
      let burst = 'heart';
      if (actionType === 'feed' || actionType === 'hungry') {
        rat.satiety = clamp(rat.satiety + 28, 0, 100);
        rat.affection = clamp(rat.affection + 6, 0, 100);
        rat.action = 'eat';
        rat.actionTimer = 2.4;
        text = '饱食 +28';
        burst = 'star';
        this.unlockBehavior('bh_eat');
        this.pushFeed(tpl.name + '捧着小零食咔嚓咔嚓吃得好香。', rat.ratId);
      } else if (actionType === 'drink' || actionType === 'thirsty') {
        rat.water = clamp(rat.water + 30, 0, 100);
        rat.health = clamp(rat.health + 5, 0, 100);
        rat.action = 'drink';
        rat.actionTimer = 2.0;
        text = '饮水 +30';
        burst = 'star';
        this.pushFeed(tpl.name + '抱住滚珠水壶咕嘟咕嘟喝水。', rat.ratId);
      } else if (actionType === 'clean') {
        rat.health = clamp(rat.health + 22, 0, 100);
        rat.affection = clamp(rat.affection + 5, 0, 100);
        text = '健康 +22';
        burst = 'sparkle';
        this.pushFeed('帮' + tpl.name + '整理了香香软木屑！', rat.ratId);
      } else {
        rat.affection = clamp(rat.affection + 12, 0, 100);
        rat.playNeed = clamp(rat.playNeed - 14, 0, 100);
        rat.action = 'happy';
        rat.actionTimer = 1.9;
        text = '好感 +12';
        burst = 'heart';
        this.pushFeed(tpl.name + '被轻轻抚摸后发出满足的小吱叫。', rat.ratId);
      }

      rat.bubble = null;
      this.state.happyPoop += 15;
      this.addHouseExp(16);
      this.advanceQuest('care', 1);
      this.spawnBurst(rat.roomId, rat.x, rat.y, burst, 9);
      this.spawnFloatingText(rat.roomId, rat.x, rat.y, text + ' · +15便便', '#5A4032');
      this.state.revision += 1;
      return { ok: true };
    }

    collectPoop(poopId) {
      const idx = this.state.poopDrops.findIndex((p) => p.id === poopId);
      if (idx === -1) return { ok: false };
      const drop = this.state.poopDrops[idx];
      this.state.poopDrops.splice(idx, 1);
      this.state.happyPoop += drop.value;
      this.addHouseExp(10);
      this.unlockBehavior('bh_poop');
      this.spawnBurst(drop.roomId, drop.x, drop.y, 'star', 8);
      this.spawnFloatingText(drop.roomId, drop.x, drop.y, '+' + drop.value + ' 开心便便', '#D97B29');
      this.state.revision += 1;
      return { ok: true, value: drop.value };
    }

    buyAndPlaceFurniture(itemId) {
      const meta = this.getCatalogItem(itemId);
      if (!meta) return { ok: false, reason: '家具不存在' };
      if (this.state.happyPoop < meta.price) {
        return { ok: false, reason: '开心便便不足（需要 ' + meta.price + '）' };
      }
      const unlockedRooms = this.state.rooms.filter((r) => r.unlocked);
      let spot = null;
      for (const room of unlockedRooms) {
        const roomFurniture = this.state.furniture.filter((f) => f.roomId === room.id);
        const occupied = new Set(roomFurniture.map((f) => f.gridX + ',' + f.gridY));
        const cx = (room.cols - 1) * 0.5;
        const cy = (room.rows - 1) * 0.5;
        let best = null;
        let bestScore = -Infinity;
        for (let gy = 1; gy < room.rows - 1; gy += 1) {
          for (let gx = 1; gx < room.cols - 1; gx += 1) {
            if (occupied.has(gx + ',' + gy)) continue;
            let minDist = 6;
            for (const f of roomFurniture) {
              const d = Math.hypot(gx - f.gridX, gy - f.gridY);
              if (d < minDist) minDist = d;
            }
            const distToCenter = Math.hypot(gx - cx, gy - cy);
            const score = Math.min(minDist, 3.2) * 2.2 - distToCenter * 0.45;
            if (score > bestScore) {
              bestScore = score;
              best = { roomId: room.id, gridX: gx, gridY: gy };
            }
          }
        }
        if (!best) {
          for (let gy = 0; gy < room.rows && !best; gy += 1) {
            for (let gx = 0; gx < room.cols && !best; gx += 1) {
              if (!occupied.has(gx + ',' + gy)) best = { roomId: room.id, gridX: gx, gridY: gy };
            }
          }
        }
        spot = best;
        if (spot) break;
      }
      if (!spot) {
        return { ok: false, reason: '已解锁房间已摆满，请先扩建新房间！' };
      }

      this.state.happyPoop -= meta.price;
      const inst = {
        instanceId: this.nextId('f'),
        itemId: meta.id,
        roomId: spot.roomId,
        gridX: spot.gridX,
        gridY: spot.gridY
      };
      this.state.furniture.push(inst);
      this.addHouseExp(28);
      this.advanceQuest('buy_furniture', 1);
      if (meta.id === 'wheel_basic') this.unlockBehavior('bh_wheel');
      if (meta.id === 'wood_bridge') this.unlockBehavior('bh_bridge');
      this.spawnBurst(spot.roomId, spot.gridX + 0.5, spot.gridY + 0.5, 'star', 12);
      this.spawnFloatingText(spot.roomId, spot.gridX + 0.5, spot.gridY + 0.5, '摆放「' + meta.name + '」', '#4B8E66');
      this.pushFeed('新家具「' + meta.name + '」已摆放，产率提升至 ' + this.getHourlyRate() + '/时！', this.state.rats[0]?.ratId);
      this.pendingFocus = this.worldGridOf(spot.roomId, spot.gridX + 0.5, spot.gridY + 0.5);
      this.state.revision += 1;
      return { ok: true, instance: inst };
    }

    unlockRoom(roomId) {
      const room = this.getRoomById(roomId);
      if (!room || room.unlocked) return { ok: false, reason: '房间已解锁' };
      if (this.state.houseLevel < room.requiredLevel) {
        return { ok: false, reason: '需要小屋达到 ' + room.requiredLevel + ' 星（当前 ' + this.state.houseLevel + ' 星）' };
      }
      if (this.state.happyPoop < room.unlockCost) {
        return { ok: false, reason: '开心便便不足（需要 ' + room.unlockCost + '）' };
      }
      this.state.happyPoop -= room.unlockCost;
      room.unlocked = true;
      if (room.id === 'wheel_room') {
        this.state.furniture.push({
          instanceId: this.nextId('f'),
          itemId: 'wheel_basic',
          roomId: 'wheel_room',
          gridX: 4,
          gridY: 3
        });
        this.unlockBehavior('bh_wheel');
      } else if (room.id === 'storage') {
        this.state.furniture.push({
          instanceId: this.nextId('f'),
          itemId: 'storage_box',
          roomId: 'storage',
          gridX: 3,
          gridY: 3
        });
      }
      this.addHouseExp(55);
      this.advanceQuest('unlock_room', 1);
      this.spawnBurst(room.id, room.cols / 2, room.rows / 2, 'dust', 18);
      this.spawnBurst(room.id, room.cols / 2, room.rows / 2, 'star', 14);
      this.spawnFloatingText(room.id, room.cols / 2, room.rows / 2, '解锁「' + room.name + '」!', '#E88B2E');
      this.pushFeed('新空间「' + room.name + '」整理完毕，鼠鼠们可以去玩啦！', this.state.rats[0]?.ratId);
      this.pendingFocus = { ...this.worldGridOf(room.id, room.cols / 2, room.rows / 2), roomId: room.id, fitRoom: true };
      this.state.revision += 1;
      return { ok: true, room };
    }

    recruitRat(templateId) {
      if (this.state.rats.some((r) => r.templateId === templateId)) {
        return { ok: false, reason: '已经领养过这只鼠鼠啦' };
      }
      const tpl = this.getTemplate(templateId);
      if (this.state.happyPoop < tpl.recruitCost) {
        return { ok: false, reason: '开心便便不足（需要 ' + tpl.recruitCost + '）' };
      }
      this.state.happyPoop -= tpl.recruitCost;
      const living = this.getRoomById('living');
      const spawnX = clamp(living.cols * 0.5 + (Math.random() - 0.5) * 2.6, 1.2, living.cols - 1.2);
      const spawnY = clamp(living.rows * 0.5 + (Math.random() - 0.5) * 2.6, 1.2, living.rows - 1.2);
      const newRat = {
        ratId: 'rat_' + tpl.id,
        templateId: tpl.id,
        roomId: 'living',
        x: spawnX,
        y: spawnY,
        targetX: spawnX,
        targetY: spawnY,
        facing: 1,
        satiety: 80,
        water: 80,
        affection: 30,
        playNeed: 35,
        health: 95,
        action: 'happy',
        actionTimer: 2.2,
        walkPhase: 0,
        bubble: { type: 'pet', icon: '💛', label: '新伙伴报到' }
      };
      this.state.rats.push(newRat);
      this.addHouseExp(45);
      this.advanceQuest('recruit_rat', 1);
      this.spawnBurst(newRat.roomId, newRat.x, newRat.y, 'heart', 14);
      this.spawnFloatingText(newRat.roomId, newRat.x, newRat.y, tpl.name + '入住小屋!', '#E86F78');
      this.pushFeed('新伙伴「' + tpl.name + '」入住小屋啦，快去和它打招呼！', newRat.ratId);
      this.pendingFocus = this.worldGridOf(newRat.roomId, newRat.x, newRat.y);
      this.state.revision += 1;
      return { ok: true, rat: newRat };
    }

    claimOfflineReport(isDouble) {
      const rep = this.state.offlineReport;
      if (!rep) return { ok: false };
      if (!isDouble) {
        if (rep.claimedBase) return { ok: false, reason: '基础收益已领取' };
        rep.claimedBase = true;
        this.state.happyPoop += rep.baseReward;
        this.addHouseExp(25);
        this.pushFeed('已领取离线生活报告收益 +' + rep.baseReward + ' 开心便便！', this.state.rats[0]?.ratId);
        return { ok: true, amount: rep.baseReward };
      }
      if (rep.claimedDouble) return { ok: false, reason: '双倍加成已领取' };
      rep.claimedDouble = true;
      const bonus = rep.baseReward;
      this.state.happyPoop += bonus;
      this.pushFeed('已领取激励视频双倍加成 +' + bonus + ' 开心便便！', this.state.rats[0]?.ratId);
      return { ok: true, amount: bonus };
    }

    claimDailyCheckIn() {
      if (this.state.dailyCheckInDone) return { ok: false, reason: '今日已签到' };
      this.state.dailyCheckInDone = true;
      this.state.happyPoop += 120;
      this.state.nutToken += 6;
      this.addHouseExp(30);
      this.pushFeed('每日签到成功！获得 +120 开心便便与 6 颗坚果零食。', this.state.rats[0]?.ratId);
      return { ok: true };
    }

    setAtmosphere(atmId) {
      if (!Theme.ATMOSPHERES[atmId]) return;
      this.state.atmosphere = atmId;
    }

    settleOfflineSince(lastHideAtMs, nowMs) {
      if (!lastHideAtMs || nowMs <= lastHideAtMs) return;
      const elapsedSec = Math.min(Math.floor((nowMs - lastHideAtMs) / 1000), MAX_OFFLINE_SECONDS);
      if (elapsedSec < 300) return;
      const mins = Math.floor(elapsedSec / 60);
      const baseReward = Math.max(20, Math.round((this.getHourlyRate() * elapsedSec) / 3600));
      this.state.offlineReport = {
        available: true,
        offlineMinutes: mins,
        wheelMeters: Math.round(mins * 1.4),
        favoriteFurniture: '静音大跑轮',
        highlightStory: '在你离开的 ' + mins + ' 分钟里，鼠鼠们安静晒了会儿太阳，还藏起了几颗松子。',
        baseReward,
        claimedBase: false,
        claimedDouble: false
      };
      this.state.lastSettledAt = nowMs;
    }

    tick(dtSec) {
      const dt = Math.min(dtSec, 0.1);
      const now = Date.now();

      this.state.liveFeed = this.state.liveFeed.filter((item) => now - item.createdAt < 9500);

      for (let i = this.state.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.state.floatingTexts[i];
        ft.age += dt;
        if (ft.age >= ft.duration) this.state.floatingTexts.splice(i, 1);
      }

      for (let i = this.state.particles.length - 1; i >= 0; i -= 1) {
        const pt = this.state.particles[i];
        pt.age += dt;
        pt.vy += 65 * dt;
        if (pt.age >= pt.duration) this.state.particles.splice(i, 1);
      }

      this.poopSpawnTimer -= dt;
      if (this.poopSpawnTimer <= 0 && this.state.poopDrops.length < 4) {
        this.poopSpawnTimer = 9 + Math.random() * 6;
        const rat = this.state.rats[Math.floor(Math.random() * this.state.rats.length)];
        if (rat) {
          const ratRoom = this.getRoomById(rat.roomId);
          const val = Math.max(12, Math.round(this.getHourlyRate() / 8));
          this.state.poopDrops.push({
            id: this.nextId('poop'),
            roomId: rat.roomId,
            x: clamp(rat.x + (Math.random() - 0.5) * 0.8, 0.8, ratRoom.cols - 0.8),
            y: clamp(rat.y + (Math.random() - 0.5) * 0.8, 0.8, ratRoom.rows - 0.8),
            value: val,
            bornAt: now
          });
        }
      }

      this.attrDecayTimer += dt;
      if (this.attrDecayTimer >= 3.0) {
        this.attrDecayTimer = 0;
        for (const rat of this.state.rats) {
          rat.satiety = clamp(rat.satiety - 1.2, 8, 100);
          rat.water = clamp(rat.water - 1.5, 8, 100);
          if (this.state.lifeMode === 'caged') {
            rat.playNeed = clamp(rat.playNeed + 1.8, 0, 100);
          } else {
            rat.playNeed = clamp(rat.playNeed - 1.4, 0, 100);
          }
          if (!rat.bubble) {
            if (rat.satiety < 45) {
              rat.bubble = { type: 'hungry', icon: '🥕', label: '想吃零食' };
            } else if (rat.water < 42) {
              rat.bubble = { type: 'thirsty', icon: '💧', label: '口渴啦' };
            } else if (Math.random() < 0.12) {
              rat.bubble = { type: 'pet', icon: '💛', label: '求摸摸' };
            }
          }
        }
      }

      const unlockedRooms = this.state.rooms.filter((r) => r.unlocked);
      for (const rat of this.state.rats) {
        rat.actionTimer -= dt;
        if (rat.action === 'walk') {
          const dx = rat.targetX - rat.x;
          const dy = rat.targetY - rat.y;
          const dist = Math.hypot(dx, dy);
          const speed = this.state.lifeMode === 'caged' ? 0.95 : 1.35;
          if (dist < 0.08) {
            rat.x = rat.targetX;
            rat.y = rat.targetY;
            rat.action = Math.random() < 0.35 ? 'sleep' : 'idle';
            if (rat.action === 'sleep') this.unlockBehavior('bh_sleep');
            rat.actionTimer = 2.0 + Math.random() * 2.5;
          } else {
            rat.x += (dx / dist) * speed * dt;
            rat.y += (dy / dist) * speed * dt;
            rat.facing = (dx - dy) >= 0 ? 1 : -1;
            rat.walkPhase += dt * 11;
          }
        } else if (rat.actionTimer <= 0) {
          const targetRoom = (this.state.lifeMode !== 'caged' && unlockedRooms.length > 1 && Math.random() < 0.35)
            ? unlockedRooms[Math.floor(Math.random() * unlockedRooms.length)]
            : this.getRoomById(rat.roomId);
          if (targetRoom.id !== rat.roomId) {
            rat.roomId = targetRoom.id;
            rat.x = targetRoom.cols * 0.5;
            rat.y = targetRoom.rows * 0.5;
          }
          rat.targetX = 0.7 + Math.random() * (targetRoom.cols - 1.4);
          rat.targetY = 0.7 + Math.random() * (targetRoom.rows - 1.4);
          rat.action = 'walk';
          rat.actionTimer = 5.0;
        }
      }

      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventTimer = 16 + Math.random() * 10;
        const rat = this.state.rats[Math.floor(Math.random() * this.state.rats.length)];
        if (rat) {
          const tpl = this.getTemplate(rat.templateId);
          const lines = [
            tpl.name + '正在纸筒口晃动小耳朵。',
            tpl.name + '闻了闻食盆，看起来心情不错！',
            tpl.name + '绕着木屑地毯巡逻了一圈。',
            tpl.name + '团成小糯米球打了个小哈欠。'
          ];
          this.pushFeed(lines[Math.floor(Math.random() * lines.length)], rat.ratId);
        }
      }
    }

    getHudSnapshot() {
      const quest = this.getCurrentQuest();
      const unlockedCount = this.state.rooms.filter((r) => r.unlocked).length;
      const modeLabels = { caged: '关笼', freeRoam: '放风', safeRoam: '安全放风' };
      return {
        houseLevel: this.state.houseLevel,
        houseExpPct: Math.min(100, Math.round((this.state.houseExp / this.state.houseExpMax) * 100)),
        happyPoop: this.state.happyPoop,
        happyPoopText: formatCompact(this.state.happyPoop),
        hourlyRateText: formatCompact(this.getHourlyRate()) + '/时',
        ratCountText: this.state.rats.length + '/' + Theme.RAT_TEMPLATES.length,
        roomCountText: unlockedCount + '/' + this.state.rooms.length,
        nutTokenText: formatCompact(this.state.nutToken),
        lifeMode: this.state.lifeMode,
        lifeModeLabel: modeLabels[this.state.lifeMode] || '关笼',
        atmosphere: this.state.atmosphere,
        liveFeed: this.state.liveFeed.slice(0, 2),
        quest,
        hasReportBadge: !!(this.state.offlineReport && (!this.state.offlineReport.claimedBase || !this.state.offlineReport.claimedDouble)),
        hasCheckInBadge: !this.state.dailyCheckInDone,
        codexCountText: this.state.discoveredBehaviors.length + '/' + Theme.CODEX_BEHAVIORS.length
      };
    }
  }

  return {
    STORAGE_KEY,
    createInitialState,
    formatCompact,
    FancyRatGameEngine
  };
}));

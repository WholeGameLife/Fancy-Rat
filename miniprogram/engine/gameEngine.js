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
    living: { originX: 0, originY: 0, cols: 16, rows: 16 },
    wheel_room: { originX: 0, originY: -16, cols: 16, rows: 16 },
    storage: { originX: -16, originY: 0, cols: 16, rows: 16 }
  };

  const RAT_ACTIVITY = {
    walk: '在小屋里探路', sniff: '停下来嗅了嗅', rear: '站起来闻了闻空气', rest: '趴下歇脚了',
    sleep: '蜷起来打盹了', groom: '正用小爪揉脸', eat: '在吃零食', drink: '在喝水'
  };

  // Durations in seconds, shared by the game and the guided preview.
  const ACTION_SECONDS = {
    idle: 2.6, rear: 3.8, drink: 4.5, eat: 5.6, wash: 3.9, groom: 6.6, happy: 3.2
  };

  function startAction(rat, action, duration, visit = null) {
    rat.afterSnack = action === 'groom' && rat.action === 'eat';
    rat.waking = action === 'rest' && rat.action === 'sleep';
    rat.departure = null;
    rat.action = action;
    rat.actionAge = 0;
    rat.actionTimer = duration;
    rat.visit = visit;
  }

  function walkTo(rat, x, y, visit = null) {
    const departure = rat.action === 'walk' ? null : rat.visit;
    startAction(rat, 'walk', 0, visit);
    rat.departure = departure;
    rat.targetX = x;
    rat.targetY = y;
    rat.walkDistance = Math.hypot(x - rat.x, y - rat.y);
    rat.walkStartX = rat.x;
    rat.walkStartY = rat.y;
  }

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
          ...ROOM_LAYOUT_BLUEPRINTS.living,
          floorStyle: 'checker',
          wallAccent: 'mint'
        },
        {
          id: 'wheel_room',
          name: '跑轮房 102',
          unlocked: false,
          requiredLevel: 2,
          unlockCost: 300,
          ...ROOM_LAYOUT_BLUEPRINTS.wheel_room,
          floorStyle: 'wood',
          wallAccent: 'cream'
        },
        {
          id: 'storage',
          name: '坚果储藏室',
          unlocked: false,
          requiredLevel: 3,
          unlockCost: 500,
          ...ROOM_LAYOUT_BLUEPRINTS.storage,
          floorStyle: 'wood',
          wallAccent: 'coral'
        }
      ],
      furniture: [
        { instanceId: 'f_1', itemId: 'food_bowl', roomId: 'living', gridX: 1, gridY: 9 },
        { instanceId: 'f_2', itemId: 'water_bottle', roomId: 'living', gridX: 1, gridY: 5 },
        { instanceId: 'f_3', itemId: 'cozy_nest', roomId: 'living', gridX: 10, gridY: 1 },
        { instanceId: 'f_4', itemId: 'paper_tube', roomId: 'living', gridX: 5, gridY: 14 },
        { instanceId: 'f_5', itemId: 'chew_wood', roomId: 'living', gridX: 13, gridY: 7 }
      ],
      rats: [
        {
          ratId: 'rat_naitang',
          templateId: 'naitang',
          roomId: 'living',
          x: 7.8,
          y: 7.9,
          targetX: 7.8,
          targetY: 7.9,
          facing: 1,
          satiety: 62,
          water: 58,
          affection: 38,
          playNeed: 48,
          health: 92,
          action: 'idle',
          actionTimer: ACTION_SECONDS.idle,
          bubble: { type: 'hungry', label: '想吃零食' }
        }
      ],
      poopDrops: [
        { id: 'poop_init_1', roomId: 'living', x: 10.1, y: 8.8, value: 24, bornAt: ts }
      ],
      questIndex: 0,
      questProgress: 0,
      questCompletedAll: false,
      discoveredBehaviors: ['bh_eat'],
      liveFeed: [
        { id: 'feed_1', text: '奶糖想吃零食了', ratId: 'rat_naitang', createdAt: ts }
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
        claimedBase: false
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
        const scaleX = bp.cols / oldCols;
        const scaleY = bp.rows / oldRows;
        Object.assign(room, bp);
        // Old saves used one cell's center. Grid coordinates now store the
        // top-left cell of the whole footprint, including at the far edges.
        const placed = [];
        for (const f of this.state.furniture) {
          if (f.roomId !== room.id) continue;
          const { width, height } = this.getCatalogItem(f.itemId).footprint;
          const gridX = Math.round((f.gridX + 0.5) * scaleX - width / 2);
          const gridY = Math.round((f.gridY + 0.5) * scaleY - height / 2);
          const spot = this.nearestSpace(room, f.itemId, gridX, gridY, placed);
          if (spot) Object.assign(f, spot);
          placed.push(f);
        }
        for (const rat of this.state.rats) {
          if (rat.roomId !== room.id) continue;
          rat.x = clamp(rat.x * scaleX, 0.8, bp.cols - 0.8);
          rat.y = clamp(rat.y * scaleY, 0.8, bp.rows - 0.8);
          rat.targetX = rat.x;
          rat.targetY = rat.y;
          if (rat.visit || rat.action === 'walk') startAction(rat, 'idle', ACTION_SECONDS.idle);
        }
        for (const effect of [...this.state.poopDrops, ...this.state.floatingTexts, ...this.state.particles]) {
          if (effect.roomId === room.id) {
            effect.x *= scaleX;
            effect.y *= scaleY;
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
      // Players can expand or adopt before the corresponding goal appears.
      let progress = Math.min(this.state.questProgress, q.target);
      if (q.id === 'q_unlock_wheel' && this.getRoomById('wheel_room').unlocked) progress = q.target;
      if (q.type === 'recruit_rat' && this.state.rats.length > 1) progress = q.target;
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
      this.pushFeed('目标完成，开心便便 +' + q.rewardPoop, this.state.rats[0]?.ratId);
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
        this.pushFeed('小屋升至 ' + this.state.houseLevel + ' 星，坚果 +5', this.state.rats[0]?.ratId);
      }
    }

    unlockBehavior(behaviorId) {
      if (this.state.discoveredBehaviors.indexOf(behaviorId) === -1) {
        this.state.discoveredBehaviors.push(behaviorId);
        const meta = Theme.CODEX_BEHAVIORS.find((b) => b.id === behaviorId);
        if (meta) {
          this.addHouseExp(20);
          this.pushFeed('新发现：' + meta.title, this.state.rats[0]?.ratId);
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

    cycleLifeMode() {
      const order = ['caged', 'freeRoam', 'safeRoam'];
      const curIdx = order.indexOf(this.state.lifeMode);
      let nextMode = order[(curIdx + 1) % order.length];
      if (nextMode === 'safeRoam' && this.getSafeFacilityCount() < 2) {
        nextMode = 'caged';
        this.pushFeed('安全放风需要两件安全设施', this.state.rats[0]?.ratId);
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
          startAction(firstRat, 'happy', ACTION_SECONDS.happy);
          this.spawnBurst(firstRat.roomId, firstRat.x, firstRat.y, 'heart', 8);
          this.spawnFloatingText(firstRat.roomId, firstRat.x, firstRat.y, modeNames[nextMode] + '!', '#E87B35');
        }
      }
      this.pushFeed('已切换至' + modeNames[nextMode], firstRat?.ratId);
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
        startAction(rat, 'eat', ACTION_SECONDS.eat);
        text = '饱食 +28';
        burst = 'star';
        this.unlockBehavior('bh_eat');
        this.pushFeed(tpl.name + '捧着小零食咔嚓咔嚓吃得好香。', rat.ratId);
      } else if (actionType === 'drink' || actionType === 'thirsty') {
        rat.water = clamp(rat.water + 30, 0, 100);
        rat.health = clamp(rat.health + 5, 0, 100);
        const approaching = this.visitFurniture(rat, 'water_bottle', true);
        if (!approaching) startAction(rat, 'drink', ACTION_SECONDS.drink);
        text = '饮水 +30';
        burst = 'star';
        this.pushFeed(tpl.name + (approaching ? '跑去水壶边喝水了。' : '凑过来，小口小口地舔水。'), rat.ratId);
      } else if (actionType === 'clean') {
        startAction(rat, 'groom', ACTION_SECONDS.groom);
        rat.health = clamp(rat.health + 22, 0, 100);
        rat.affection = clamp(rat.affection + 5, 0, 100);
        text = '健康 +22';
        burst = 'sparkle';
        this.pushFeed('帮' + tpl.name + '整理了香香软木屑！', rat.ratId);
      } else {
        rat.affection = clamp(rat.affection + 12, 0, 100);
        rat.playNeed = clamp(rat.playNeed - 14, 0, 100);
        startAction(rat, 'happy', ACTION_SECONDS.happy);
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

    furnitureCenter({ itemId, gridX, gridY }) {
      const { width, height } = this.getCatalogItem(itemId).footprint;
      return { x: gridX + width / 2, y: gridY + height / 2 };
    }

    furnitureApproachSide(item) {
      const { x, y } = this.furnitureCenter(item);
      return x < y ? 1 : -1;
    }

    intersectsFurniture(roomId, candidate, furniture) {
      const { gridX, gridY, itemId, instanceId } = candidate;
      const { width, height } = this.getCatalogItem(itemId).footprint;
      return furniture.some(f => {
        if (f.roomId !== roomId || f.instanceId === instanceId) return false;
        const other = this.getCatalogItem(f.itemId).footprint;
        return gridX < f.gridX + other.width && gridX + width > f.gridX &&
          gridY < f.gridY + other.height && gridY + height > f.gridY;
      });
    }

    nearestSpace(room, itemId, x, y, furniture = this.state.furniture) {
      const { width, height } = this.getCatalogItem(itemId).footprint;
      let best = null;
      let distance = Infinity;
      for (let gridY = 0; gridY <= room.rows - height; gridY++) {
        for (let gridX = 0; gridX <= room.cols - width; gridX++) {
          const d = (gridX - x) ** 2 + (gridY - y) ** 2;
          if (d >= distance || this.intersectsFurniture(room.id, { itemId, gridX, gridY }, furniture)) continue;
          best = { gridX, gridY };
          distance = d;
          if (d === 0) return best;
        }
      }
      return best;
    }

    validateFurniturePlacement(roomId, candidate) {
      const room = this.state.rooms.find(r => r.id === roomId);
      if (!room?.unlocked) return { ok: false, reason: '请选择已解锁的房间' };
      const { gridX, gridY, itemId } = candidate;
      const { width, height } = this.getCatalogItem(itemId).footprint;
      if (!Number.isInteger(gridX) || !Number.isInteger(gridY) || gridX < 0 || gridY < 0 ||
          gridX + width > room.cols || gridY + height > room.rows) {
        return { ok: false, reason: '请把整件家具放在网格内' };
      }
      if (this.intersectsFurniture(roomId, candidate, this.state.furniture)) {
        return { ok: false, reason: '格子已被占用，请移到空格' };
      }
      return { ok: true };
    }

    moveFurniture(instanceId, roomId, gridX, gridY) {
      const inst = this.state.furniture.find(f => f.instanceId === instanceId && f.roomId === roomId);
      if (!inst) return { ok: false, reason: '找不到这件家具' };
      const check = this.validateFurniturePlacement(roomId, { ...inst, gridX, gridY });
      if (!check.ok) return check;
      if (inst.gridX === gridX && inst.gridY === gridY) return { ok: true, instance: inst };
      inst.gridX = gridX;
      inst.gridY = gridY;
      for (const rat of this.state.rats) {
        if (rat.visit?.id === instanceId) startAction(rat, 'idle', ACTION_SECONDS.idle);
        if (rat.departure?.id === instanceId) rat.departure = null;
      }
      const { x, y } = this.furnitureCenter(inst);
      this.spawnBurst(roomId, x, y, 'star', 8);
      this.state.revision += 1;
      return { ok: true, instance: inst };
    }

    buyAndPlaceFurniture(itemId, roomId, gridX, gridY) {
      const meta = Theme.FURNITURE_CATALOG.find(item => item.id === itemId);
      if (!meta) return { ok: false, reason: '家具不存在' };
      if (this.state.happyPoop < meta.price) {
        return { ok: false, reason: '开心便便不足（需要 ' + meta.price + '）' };
      }
      const check = this.validateFurniturePlacement(roomId, { itemId, gridX, gridY });
      if (!check.ok) return check;
      this.state.happyPoop -= meta.price;
      const inst = { instanceId: this.nextId('f'), itemId, roomId, gridX, gridY };
      this.state.furniture.push(inst);
      this.addHouseExp(28);
      this.advanceQuest('buy_furniture', 1);
      if (meta.id === 'wheel_basic') this.unlockBehavior('bh_wheel');
      if (meta.id === 'wood_bridge') this.unlockBehavior('bh_bridge');
      const { x, y } = this.furnitureCenter(inst);
      this.spawnBurst(roomId, x, y, 'star', 12);
      this.spawnFloatingText(roomId, x, y, '摆放「' + meta.name + '」', '#4B8E66');
      this.pushFeed(meta.name + '已摆好，产出 +' + meta.rateBonus + '/时', this.state.rats[0]?.ratId);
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
          gridX: Math.floor(room.cols / 2),
          gridY: Math.floor(room.rows / 2) - 1
        });
        this.unlockBehavior('bh_wheel');
      } else if (room.id === 'storage') {
        this.state.furniture.push({
          instanceId: this.nextId('f'),
          itemId: 'storage_box',
          roomId: 'storage',
          gridX: Math.floor(room.cols / 2) - 1,
          gridY: Math.floor(room.rows / 2) - 1
        });
      }
      this.addHouseExp(55);
      if (room.id === 'wheel_room') this.advanceQuest('unlock_room', 1);
      this.spawnBurst(room.id, room.cols / 2, room.rows / 2, 'dust', 18);
      this.spawnBurst(room.id, room.cols / 2, room.rows / 2, 'star', 14);
      this.spawnFloatingText(room.id, room.cols / 2, room.rows / 2, '解锁「' + room.name + '」!', '#E88B2E');
      this.pushFeed(room.name + '已开放', this.state.rats[0]?.ratId);
      this.pendingFocus = { roomId: room.id };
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
        actionTimer: ACTION_SECONDS.happy,
        bubble: { type: 'pet', label: '新伙伴报到' }
      };
      this.state.rats.push(newRat);
      this.addHouseExp(45);
      this.advanceQuest('recruit_rat', 1);
      this.spawnBurst(newRat.roomId, newRat.x, newRat.y, 'heart', 14);
      this.spawnFloatingText(newRat.roomId, newRat.x, newRat.y, tpl.name + '入住小屋!', '#E86F78');
      this.pushFeed(tpl.name + '入住小屋了', newRat.ratId);
      this.pendingFocus = { roomId: newRat.roomId };
      this.state.revision += 1;
      return { ok: true, rat: newRat };
    }

    claimOfflineReport() {
      const rep = this.state.offlineReport;
      if (!rep || rep.available === false) return { ok: false, reason: '暂无离线记录' };
      if (rep.claimedBase) return { ok: false, reason: '已经领取了' };
      rep.claimedBase = true;
      this.state.happyPoop += rep.baseReward;
      this.addHouseExp(25);
      this.state.revision += 1;
      this.pushFeed('离线收集 +' + rep.baseReward + ' 开心便便', this.state.rats[0]?.ratId);
      return { ok: true, amount: rep.baseReward };
    }

    claimDailyCheckIn() {
      if (this.state.dailyCheckInDone) return { ok: false, reason: '今日已签到' };
      this.state.dailyCheckInDone = true;
      this.state.happyPoop += 120;
      this.state.nutToken += 6;
      this.addHouseExp(30);
      this.pushFeed('签到成功，便便 +120，坚果 +6', this.state.rats[0]?.ratId);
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
        claimedBase: false
      };
      this.state.lastSettledAt = nowMs;
    }

    tick(dtSec) {
      const dt = Math.min(dtSec, 0.1);
      const now = Date.now();

      this.state.liveFeed = this.state.liveFeed.filter((item) => now - item.createdAt < 5000);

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
              rat.bubble = { type: 'hungry', label: '想吃零食' };
            } else if (rat.water < 42) {
              rat.bubble = { type: 'thirsty', label: '口渴啦' };
            } else if (Math.random() < 0.12) {
              rat.bubble = { type: 'pet', label: '求摸摸' };
            }
          }
        }
      }

      for (const rat of this.state.rats) this.tickRat(rat, dt);

      this.eventTimer -= dt;
      if (this.eventTimer <= 0) {
        this.eventTimer = 16 + Math.random() * 10;
        const rat = this.state.rats[Math.floor(Math.random() * this.state.rats.length)];
        const activity = rat && RAT_ACTIVITY[rat.action];
        if (activity) this.pushFeed(this.getTemplate(rat.templateId).name + activity, rat.ratId);
      }
    }

    // Keep the destination in the save so a walk can resume after hiding the game.
    visitFurniture(rat, itemId, assisted = false) {
      const room = this.getRoomById(rat.roomId);
      let closest = null;
      let distance = Infinity;
      for (const item of this.state.furniture) {
        if (item.roomId !== room.id || item.itemId !== itemId) continue;
        if (this.state.rats.some(other => other !== rat && other.visit?.id === item.instanceId)) continue;
        const center = this.furnitureCenter(item);
        const d = Math.hypot(center.x - rat.x, center.y - rat.y);
        if (d < distance) {
          distance = d;
          closest = item;
        }
      }
      if (!closest) return false;
      const { x, y } = this.furnitureCenter(closest);
      const side = this.furnitureApproachSide(closest);
      const offset = itemId === 'cozy_nest' ? 0 : 1.8 * side;
      const visit = {
        id: closest.instanceId, itemId, side, assisted,
        x: clamp(x + offset, 0, room.cols), y: clamp(y - offset, 0, room.rows)
      };
      walkTo(rat, visit.x, visit.y, visit);
      return true;
    }

    finishApproach(rat) {
      const visit = rat.visit;
      if (visit.itemId === 'cozy_nest') {
        this.unlockBehavior('bh_sleep');
        return startAction(rat, 'sleep', 6 + Math.random() * 5, visit);
      }
      const drinking = visit.itemId === 'water_bottle';
      if (!visit.assisted) {
        const need = drinking ? 'water' : 'satiety';
        rat[need] = Math.min(100, rat[need] + 16);
        if (rat.bubble?.type === (drinking ? 'thirsty' : 'hungry')) rat.bubble = null;
      }
      const action = drinking ? 'drink' : 'eat';
      startAction(rat, action, ACTION_SECONDS[action], visit);
    }

    tickRat(rat, dt) {
      rat.actionTimer -= dt;
      rat.actionAge = (rat.actionAge || 0) + dt;
      if (rat.action === 'walk') {
        const dx = rat.targetX - rat.x;
        const dy = rat.targetY - rat.y;
        const distance = Math.hypot(dx, dy);
        const pace = this.state.lifeMode === 'caged' ? 2.05 : 2.4;
        const speed = rat.visit?.assisted ? 2.8 : pace * (this.state.atmosphere === 'day' ? 1 : 1.12);
        const step = speed * dt * Math.min(1, 0.32 + rat.actionAge * 2.6, 0.32 + distance * 1.55);
        if (distance <= step) {
          rat.x = rat.targetX;
          rat.y = rat.targetY;
          if (rat.visit) {
            rat.facing = -rat.visit.side;
            return startAction(rat, 'sniff', 1.35, rat.visit);
          }
          return startAction(rat, 'sniff', 1.8 + Math.random() * 0.9);
        }
        rat.x += dx * step / distance;
        rat.y += dy * step / distance;
        if (Math.abs(dx - dy) > 0.01) rat.facing = dx > dy ? 1 : -1;
        return;
      }
      if (rat.actionTimer > 0) return;
      if (rat.action === 'sniff' && rat.visit) return this.finishApproach(rat);
      if (rat.action === 'eat') return startAction(rat, 'groom', ACTION_SECONDS.wash, rat.visit);
      if (rat.action === 'sleep') return startAction(rat, 'rest', 2.8, rat.visit);
      if (rat.action === 'idle' || rat.action === 'sniff') {
        if (rat.water < 42 && this.visitFurniture(rat, 'water_bottle')) return;
        if (rat.satiety < 45 && this.visitFurniture(rat, 'food_bowl')) return;
      }
      if (rat.action === 'sniff') {
        const day = this.state.atmosphere === 'day';
        const choice = Math.random();
        if (choice < (day ? 0.16 : 0.35)) return startAction(rat, 'rear', ACTION_SECONDS.rear + Math.random());
        if (choice < (day ? 0.39 : 0.52)) return startAction(rat, 'groom', Math.random() < 0.5 ? ACTION_SECONDS.wash : ACTION_SECONDS.groom);
        if (choice < (day ? 0.81 : 0.62)) {
          if (rat.satiety >= 45 && rat.water >= 42 && Math.random() < 0.55 && this.visitFurniture(rat, 'cozy_nest')) return;
          return startAction(rat, 'rest', 4.6 + Math.random() * 2);
        }
      } else if (rat.action !== 'idle') {
        return startAction(rat, 'idle', 1.5 + Math.random() * 0.8, rat.visit);
      }
      this.startExploration(rat);
    }

    startExploration(rat) {
      let room = this.getRoomById(rat.roomId);
      if (this.state.lifeMode !== 'caged' && Math.random() < 0.35) {
        const rooms = this.state.rooms.filter(r => r.unlocked);
        room = rooms[Math.floor(Math.random() * rooms.length)];
        if (room.id !== rat.roomId) {
          rat.roomId = room.id;
          rat.x = room.cols / 2;
          rat.y = room.rows / 2;
        }
      }
      // Short bouts with a pause at the end. Turn inward at the edge.
      const angle = Math.random() * Math.PI * 2;
      const distance = 2.4 + Math.random() * 2.4;
      const target = (pos, delta, limit) => {
        const next = pos + delta;
        return clamp(next < 1 || next > limit - 1 ? pos - delta : next, 1, limit - 1);
      };
      walkTo(rat, target(rat.x, distance * Math.cos(angle), room.cols),
        target(rat.y, distance * Math.sin(angle), room.rows));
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
        hasReportBadge: !!(this.state.offlineReport && this.state.offlineReport.available !== false && !this.state.offlineReport.claimedBase),
        hasCheckInBadge: !this.state.dailyCheckInDone,
        codexCountText: this.state.discoveredBehaviors.length + '/' + Theme.CODEX_BEHAVIORS.length
      };
    }
  }

  return {
    STORAGE_KEY,
    ACTION_SECONDS,
    startAction,
    walkTo,
    createInitialState,
    formatCompact,
    FancyRatGameEngine
  };
}));

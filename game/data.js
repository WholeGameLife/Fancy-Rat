'use strict'

const GAME_DATA = {
  sim: {
    maxOfflineSeconds: 600,
    needDecaySeconds: 30,
    foodDecay: 1,
    waterDecay: 1.2,
    healthTickSeconds: 5,
    mealThreshold: 82,
    mealCooldown: 60,
    portionRestore: 20,
    dirtInterval: 35,
    chewInterval: 48,
    giftInterval: 25,
    giftCooldown: 15,
    petCooldown: 4,
    maxRoomDirt: 3,
    maxRoomRewards: 3,
    rewardCoins: 5,
    rareDiscoveryCoins: 10,
    peekabooCoins: 3,
    maxRats: 12,
    maxRoomProps: 6,
    comfortGiftStep: 4,
    comfortGiftReduce: 2,
    maxComfortGiftReduce: 8,
    gameMinutesPerRealSecond: 1,
    startMinute: 480,
    defaultEnergy: 80,
    wakeEnergyFloor: 45,
    sleepMealThreshold: 40,
    sleepDecayScale: 0.6,
    sleepWakeTapWindowMs: 1800,
    awakeGuardMs: 20000,
    energyDrainBase: 0.5,
    energyDrainActive: 0.85,
    energyRecoverFloor: 2.0,
    energyRecoverFurniture: 2.4,
    enableDayNightLighting: false,
    snackCooldown: 45,
    dishMaxFood: 95,
    warmHomeAvgLove: 80,
    partyFeastDurationMs: 4500,
    cookDurationMs: 1200,
    tasteMultipliers: {
      favorite: { id: 'favorite', label: '最爱', icon: '💖', loveMult: 1.6, bondMult: 1.8, energyBonus: 4, giftReduce: 8, bg: '#fde2e6', border: '#d97a8c', text: '#8f3045' },
      like: { id: 'like', label: '喜欢', icon: '💛', loveMult: 1.25, bondMult: 1.35, energyBonus: 0, giftReduce: 0, bg: '#fdf2cf', border: '#cfa24d', text: '#7d561b' },
      neutral: { id: 'neutral', label: '普通', icon: '🤍', loveMult: 1.0, bondMult: 1.0, energyBonus: 0, giftReduce: 0, bg: '#f5efe6', border: '#c7b3a1', text: '#6a584f' },
      dislike: { id: 'dislike', label: '挑嘴', icon: '💦', fixedLove: 2, fixedBond: 1, energyBonus: 0, giftReduce: 0, bg: '#e3eff6', border: '#8cb1c8', text: '#42667d' }
    },
    tasteMilestones: {
      firstFav: { coins: 8, bond: 8 },
      halfSnack: { count: 5, coins: 10, bond: 6 },
      allSnack: { count: 10, coins: 25, bond: 12 },
      halfDish: { count: 5, coins: 10, bond: 6 },
      allDish: { count: 9, coins: 25, bond: 12 }
    },
    recipeMilestones: [
      { count: 3, coins: 10 },
      { count: 6, coins: 20 },
      { count: 9, coins: 35 }
    ],
    stages: [
      { name: '幼年', minAge: 0, growth: 1 },
      { name: '少年', minAge: 300, growth: 1.08 },
      { name: '成年', minAge: 1800, growth: 1.15 }
    ],
    bondStages: [
      { name: '初来乍到', minBond: 0 },
      { name: '渐渐熟悉', minBond: 25 },
      { name: '贴身小跟班', minBond: 70 },
      { name: '灵魂鼠伴', minBond: 140 }
    ]
  },

  timePeriods: {
    dawn: {
      id: 'dawn',
      name: '清晨',
      tag: '清晨',
      desc: '晨间活跃期，陆续起床干饭梳毛',
      start: 360,
      end: 540,
      sleepThreshold: 32,
      energyDrainScale: 1.0,
      behaviorWeights: {
        groom: 1.4,
        social_groom: 1.4,
        nap_floor: 0.7,
        nap_furniture: 0.7,
        cuddle_pile: 0.8
      },
      lighting: { ambientTint: '#ffd6c218', sunbeamAlpha: 0.85, lampGlow: 0.15 }
    },
    day: {
      id: 'day',
      name: '白天',
      tag: '午睡时光',
      desc: '慵懒午睡期，偏爱沙发软垫与抱团打盹',
      start: 540,
      end: 1020,
      sleepThreshold: 45,
      energyDrainScale: 1.15,
      behaviorWeights: {
        nap_floor: 2.2,
        nap_furniture: 2.2,
        cuddle_pile: 2.2,
        belly_sleep: 1.4,
        play_ball: 0.75,
        bold_explore: 0.75,
        high_perch: 0.75,
        popcorn: 0.7
      },
      lighting: { ambientTint: null, sunbeamAlpha: 1.0, lampGlow: 0 }
    },
    dusk: {
      id: 'dusk',
      name: '黄昏',
      tag: '傍晚苏醒',
      desc: '傍晚苏醒期，干饭与玩耍高峰',
      start: 1020,
      end: 1200,
      sleepThreshold: 24,
      energyDrainScale: 0.95,
      behaviorWeights: {
        play_ball: 1.5,
        peekaboo: 1.5,
        bold_explore: 1.5,
        stash_food: 1.4,
        bowl_knock: 1.4,
        high_perch: 1.3,
        nap_floor: 0.55,
        nap_furniture: 0.55,
        cuddle_pile: 0.65
      },
      lighting: { ambientTint: '#f5a96b24', sunbeamAlpha: 0.75, lampGlow: 0.35 }
    },
    night: {
      id: 'night',
      name: '夜晚',
      tag: '夜间活跃',
      desc: '夜间派对期，全天精力最充沛',
      start: 1200,
      end: 120,
      sleepThreshold: 24,
      energyDrainScale: 0.9,
      behaviorWeights: {
        bold_explore: 1.8,
        high_perch: 1.8,
        play_ball: 1.9,
        popcorn: 2.0,
        chew_decoy: 1.7,
        social_groom: 1.6,
        peekaboo: 1.6,
        nap_floor: 0.45,
        nap_furniture: 0.45,
        cuddle_pile: 0.55
      },
      lighting: { ambientTint: '#1d2b5336', sunbeamAlpha: 0.08, lampGlow: 0.85 }
    },
    lateNight: {
      id: 'lateNight',
      name: '深夜',
      tag: '静谧深眠',
      desc: '静谧深眠期，适合安逸深睡',
      start: 120,
      end: 360,
      sleepThreshold: 45,
      energyDrainScale: 1.1,
      behaviorWeights: {
        nap_floor: 2.5,
        nap_furniture: 2.5,
        cuddle_pile: 2.3,
        belly_sleep: 1.8,
        play_ball: 0.55,
        bold_explore: 0.55,
        high_perch: 0.55,
        popcorn: 0.5
      },
      lighting: { ambientTint: '#121c3b48', sunbeamAlpha: 0, lampGlow: 1.0 }
    }
  },

  stats: [
    { key: 'food', name: '饱食', icon: 0, color: '#edc68b', careThreshold: 40, alertLabel: '肚子饿', thought: '肚子咕咕叫了…', priority: 2 },
    { key: 'water', name: '饮水', icon: 1, color: '#9fc6d5', careThreshold: 40, alertLabel: '口渴了', thought: '想喝水啦', priority: 1 },
    { key: 'love', name: '好感', icon: 7, color: '#e7a9a6', careThreshold: 40, alertLabel: '想摸摸', thought: '可以摸摸我吗？', priority: 3 },
    { key: 'health', name: '健康', icon: -1, color: '#a3c3a0', careThreshold: 30, alertLabel: '不舒服', thought: '有点没精神…', priority: 0 }
  ],

  economy: {
    adoptionCost: 20,
    shopTabs: [
      { key: 'furniture', name: '家具' },
      { key: 'toy', name: '玩具' },
      { key: 'food', name: '食物' },
      { key: 'rats', name: '花枝鼠' }
    ],
    toyShopItems: ['chewStick', 'cardboardBox', 'ball'],
    bowls: {
      caps: [0, 12, 24, 40],
      seats: [0, 2, 3, 4],
      upgradeCosts: [0, 30, 60, 100]
    },
    litter: {
      caps: [0, 6, 12, 20],
      upgradeCosts: [0, 30, 60, 100]
    },
    foodPacks: [
      { id: 'small', name: '小袋粮', amount: 12, price: 3, icon: 0 },
      { id: 'family', name: '家庭装', amount: 40, price: 10, icon: 0 }
    ]
  },

  snackTiers: [
    { tier: 1, name: '街角小零嘴', loveRequired: 0, desc: '单鼠开局立即可买可逗鼠' },
    { tier: 2, name: '暖心果蔬铺', loveRequired: 85, desc: '单鼠好感里程碑永久解锁' },
    { tier: 3, name: '营养蛋白坊', loveRequired: 165, desc: '双鼠悉心照料永久解锁' },
    { tier: 4, name: '鲜萃冻干馆', loveRequired: 255, desc: '三鼠温馨家园永久解锁' },
    { tier: 5, name: '鼠界米其林', loveRequired: 345, desc: '四鼠大家庭巅峰永久解锁' }
  ],

  snacks: {
    sunflower: {
      id: 'sunflower', tier: 1, name: '原味葵花籽', shortName: '葵花籽', price: 3,
      tags: ['香脆', '坚果'], food: 4, love: 5, bond: 2, health: 0, energy: 0, giftReduce: 0,
      desc: '入门耐嗑小零嘴'
    },
    oats: {
      id: 'oats', tier: 1, name: '酥脆燕麦片', shortName: '燕麦片', price: 4,
      tags: ['谷物', '清甜'], food: 5, love: 5, bond: 2, health: 1, energy: 0, giftReduce: 0,
      desc: '温和易消化，健康+1'
    },
    appleCrisp: {
      id: 'appleCrisp', tier: 2, name: '脆甜苹果干', shortName: '苹果干', price: 6,
      tags: ['香脆', '果香'], food: 5, love: 7, bond: 3, health: 2, energy: 0, giftReduce: 0,
      desc: '果香脆甜，健康+2'
    },
    yogurtDrop: {
      id: 'yogurtDrop', tier: 2, name: '奶香酸奶豆', shortName: '酸奶豆', price: 7,
      tags: ['软糯', '奶甜'], food: 4, love: 8, bond: 3, health: 0, energy: 0, giftReduce: 0,
      desc: '安抚情绪极佳'
    },
    eggYolk: {
      id: 'eggYolk', tier: 3, name: '黄金熟蛋黄', shortName: '熟蛋黄', price: 10,
      tags: ['软糯', '咸香'], food: 8, love: 9, bond: 4, health: 4, energy: 0, giftReduce: 0,
      desc: '松软营养，健康+4'
    },
    cheeseCube: {
      id: 'cheeseCube', tier: 3, name: '切达奶酪丁', shortName: '奶酪丁', price: 11,
      tags: ['咸香', '奶甜'], food: 7, love: 10, bond: 5, health: 0, energy: 0, giftReduce: 6,
      desc: '产便等待缩短 6s'
    },
    chickenFreeze: {
      id: 'chickenFreeze', tier: 4, name: '冻干鸡肉粒', shortName: '鸡肉冻干', price: 14,
      tags: ['咸香', '肉香'], food: 9, love: 12, bond: 6, health: 5, energy: 6, giftReduce: 0,
      desc: '健康+5、精力+6'
    },
    strawberryFreeze: {
      id: 'strawberryFreeze', tier: 4, name: '冻干草莓粒', shortName: '草莓冻干', price: 15,
      tags: ['香脆', '果香'], food: 6, love: 13, bond: 6, health: 0, energy: 0, giftReduce: 0,
      rareBoost: { mult: 1.8, seconds: 60 },
      desc: '60s内稀有行为权重×1.8'
    },
    trufflePuff: {
      id: 'trufflePuff', tier: 5, name: '松露芝士泡芙', shortName: '松露泡芙', price: 20,
      tags: ['软糯', '奶甜'], food: 8, love: 16, bond: 9, health: 6, energy: 0, giftReduce: 10,
      triggerRareOnLike: true,
      desc: '健康+6、产便-10s、爱吃易出稀有'
    },
    cheesePlatter: {
      id: 'cheesePlatter', tier: 5, name: '星光零食拼盘', shortName: '星光拼盘', price: 28,
      tags: ['豪华', '综合'], food: 8, love: 12, bond: 6, health: 0, energy: 0, giftReduce: 0,
      party: true, noDislike: true,
      desc: '放地板全房清醒鼠围圈共享'
    }
  },

  ingredients: {
    egg: { id: 'egg', name: '土鸡蛋', shortName: '鸡蛋', price: 3, tags: ['蛋白', '软嫩'] },
    lettuce: { id: 'lettuce', name: '鲜脆生菜', shortName: '生菜', price: 2, tags: ['绿叶', '清爽'] },
    sweetPotato: { id: 'sweetPotato', name: '蜜烤红薯', shortName: '红薯', price: 3, tags: ['根茎', '香甜'] },
    broccoli: { id: 'broccoli', name: '翠绿西兰花', shortName: '西兰花', price: 3, tags: ['绿蔬', '营养'] },
    corn: { id: 'corn', name: '甜嫩玉米粒', shortName: '玉米', price: 2, tags: ['谷蔬', '清甜'] },
    chicken: { id: 'chicken', name: '鲜鸡胸肉', shortName: '鸡胸肉', price: 4, tags: ['肉类', '高蛋白'] },
    cheese: { id: 'cheese', name: '鲜切达乳酪', shortName: '乳酪', price: 4, tags: ['乳品', '咸香'] },
    oatFlour: { id: 'oatFlour', name: '全麦燕麦粉', shortName: '燕麦粉', price: 2, tags: ['谷物', '烘焙'] }
  },

  dishes: {
    eggSalad: {
      id: 'eggSalad', name: '鸡蛋沙拉', shortName: '鸡蛋沙拉',
      recipe: ['egg', 'lettuce'], tags: ['清爽', '蛋香'],
      food: 20, health: 6, love: 7, bond: 3, energy: 0, giftReduce: 0,
      desc: '经典轻食，清肠助消化'
    },
    cornCheese: {
      id: 'cornCheese', name: '芝士焗玉米', shortName: '芝士玉米',
      recipe: ['corn', 'cheese'], tags: ['咸香', '奶甜'],
      food: 22, health: 5, love: 9, bond: 4, energy: 0, giftReduce: 5,
      desc: '香甜浓郁，产便等待-5s'
    },
    sweetPotatoCake: {
      id: 'sweetPotatoCake', name: '红薯燕麦小饼', shortName: '红薯小饼',
      recipe: ['sweetPotato', 'oatFlour'], tags: ['谷物', '软甜'],
      food: 24, health: 6, love: 8, bond: 3, energy: 4, giftReduce: 0,
      desc: '扎实顶饱，精力+4'
    },
    broccoliChicken: {
      id: 'broccoliChicken', name: '西兰花嫩鸡胸', shortName: '嫩鸡胸',
      recipe: ['broccoli', 'chicken'], tags: ['鲜香', '高蛋白'],
      food: 25, health: 8, love: 9, bond: 4, energy: 0, giftReduce: 0,
      desc: '健身高蛋白，大幅回健康'
    },
    chickenCustard: {
      id: 'chickenCustard', name: '滑嫩鸡肉蒸蛋', shortName: '鸡肉蒸蛋',
      recipe: ['egg', 'chicken'], tags: ['软嫩', '肉香'],
      food: 24, health: 9, love: 10, bond: 5, energy: 0, giftReduce: 0,
      desc: '温润滋补，生病虚弱首选'
    },
    superVeggieSalad: {
      id: 'superVeggieSalad', name: '超级蔬菜沙拉', shortName: '蔬菜沙拉',
      recipe: ['sweetPotato', 'broccoli', 'corn'], tags: ['鲜脆', '蔬果'],
      food: 30, health: 11, love: 11, bond: 5, energy: 0, giftReduce: 0,
      desc: '维他命满满，全能健康大餐'
    },
    proteinBento: {
      id: 'proteinBento', name: '元气营养便当', shortName: '营养便当',
      recipe: ['egg', 'chicken', 'broccoli'], tags: ['鲜香', '丰盛'],
      food: 34, health: 12, love: 13, bond: 6, energy: 8, giftReduce: 6,
      desc: '精力+8、产便等待-6s'
    },
    goldenCheeseBake: {
      id: 'goldenCheeseBake', name: '黄金芝士烤薯盅', shortName: '芝士薯盅',
      recipe: ['sweetPotato', 'corn', 'cheese'], tags: ['软糯', '奶甜'],
      food: 32, health: 8, love: 14, bond: 7, energy: 0, giftReduce: 8,
      desc: '产便等待-8s，幸福感极强'
    },
    deluxeRatFeast: {
      id: 'deluxeRatFeast', name: '鲜食营养拼盘', shortName: '鲜食拼盘',
      recipe: ['chicken', 'egg', 'lettuce'], tags: ['鲜爽', '丰盛'],
      food: 32, health: 10, love: 13, bond: 6, energy: 0, giftReduce: 0,
      rareBoost: { mult: 1.5, seconds: 45 },
      desc: '45s内稀有行为权重×1.5'
    },
    homeMix: {
      id: 'homeMix', name: '家常小拌菜', shortName: '小拌菜',
      recipe: null, fallback: true, tags: ['家常', '综合'],
      food: 18, health: 4, love: 5, bond: 2, energy: 0, giftReduce: 0,
      desc: '零失败保底，同样可喂可探索喜好'
    }
  },

  appetiteArchetypes: {
    foodie: {
      id: 'foodie', name: '贪吃小馋猫', prob: 0.25,
      weights: { favorite: 0.28, like: 0.47, neutral: 0.20, dislike: 0.05 }
    },
    balanced: {
      id: 'balanced', name: '随和干饭派', prob: 0.40,
      weights: { favorite: 0.18, like: 0.32, neutral: 0.36, dislike: 0.14 }
    },
    picky: {
      id: 'picky', name: '傲娇挑食怪', prob: 0.25,
      weights: { favorite: 0.14, like: 0.18, neutral: 0.28, dislike: 0.40 }
    },
    gourmet: {
      id: 'gourmet', name: '高冷美食家', prob: 0.10,
      weights: { favorite: 0.16, like: 0.10, neutral: 0.20, dislike: 0.54 }
    }
  },

  rooms: [
    {
      id: 'living',
      name: '客厅',
      image: 'living',
      price: 0,
      wallSeam: 799,
      rug: ['#e1e7c4', '#a5ad81', '#919d72'],
      decor: ['tree', 'stool'],
      furniture: ['sofa', 'plant', 'tea', 'foodBowl', 'waterBowl', 'litterBox']
    },
    {
      id: 'kitchen',
      name: '厨房',
      image: 'kitchen',
      price: 40,
      wallSeam: 806,
      rug: ['#f9d6bd', '#d5997b', '#bb8068'],
      decor: ['sink', 'basket'],
      furniture: ['stove', 'apple', 'flowers', 'foodBowl', 'waterBowl', 'litterBox']
    },
    {
      id: 'bedroom',
      name: '卧室',
      image: 'bedroom',
      price: 75,
      wallSeam: 832,
      rug: ['#d8e6de', '#89aaa3', '#71958e'],
      decor: ['nightstand', 'bookcase'],
      furniture: ['bed', 'lamp', 'pillow', 'foodBowl', 'waterBowl', 'litterBox']
    }
  ],

  furniture: {
    sofa: {
      name: '青叶沙发', category: 'furniture', chewRole: 'immune', comfort: 2, icon: 4,
      tags: ['cover', 'rest'],
      placement: { crop: [10, 116, 425, 235], width: 184, x: 177, depth: 0.22, oldPos: [119, 0.02] },
      views: { side: [136, 43, 240, 209], sideWidth: 126, back: [78, 52, 338, 212] },
      cushions: [[-9, 40], [-22, 56], null, [22, 56]]
    },
    tree: {
      name: '落地绿植', category: 'decor', chewRole: 'immune',
      tags: ['cover'],
      placement: { crop: [475, 10, 308, 400], width: 102, x: 56, depth: 0.09, oldPos: [47, 0] },
      views: { side: [515, 10, 203, 240], sideWidth: 106, back: [497, 10, 254, 263] }
    },
    stool: {
      name: '阅读边几', category: 'decor', chewRole: 'immune',
      tags: ['explore'],
      placement: { crop: [916, 65, 255, 326], width: 51, x: 309, depth: 0.28, oldPos: [210, 0.02] },
      views: { side: [914, 25, 178, 225], sideWidth: 51, back: [903, 30, 209, 242] }
    },
    plant: {
      name: '圆叶盆栽', category: 'furniture', chewRole: 'immune', comfort: 1, icon: 10, price: 12,
      tags: ['cover', 'explore'],
      placement: { width: 102, x: 334, depth: 0.32, oldPos: [330, 0.14] },
      views: { side: [155, 776, 171, 199], sideWidth: 74, back: [142, 834, 190, 183], backWidth: 85 }
    },
    tea: {
      name: '午后茶几', category: 'furniture', chewRole: 'immune', comfort: 3, icon: 11, price: 20,
      tags: ['explore'],
      placement: { width: 116, x: 84, depth: 0.4, oldPos: [85, 0.45] },
      views: { side: [499, 813, 230, 141], sideWidth: 92, back: [503, 861, 245, 146], backWidth: 92 }
    },
    stove: {
      name: '奶油灶台', category: 'furniture', chewRole: 'immune', comfort: 2, icon: 4,
      tags: ['cover', 'explore'],
      placement: { crop: [78, 419, 268, 395], width: 90, x: 78, depth: 0.17, oldPos: [111, 0] },
      views: { side: [152, 259, 192, 256], sideWidth: 98, back: [137, 277, 213, 292] }
    },
    sink: {
      name: '薄荷水槽', category: 'decor', chewRole: 'immune',
      tags: ['cover'],
      placement: { crop: [418, 445, 411, 360], width: 184, x: 221, depth: 0.17, oldPos: [272, 0] },
      views: { side: [506, 261, 220, 253], sideWidth: 141, back: [467, 288, 316, 274] }
    },
    basket: {
      name: '蔬菜筐', category: 'decor', chewRole: 'immune',
      tags: ['explore'],
      placement: { crop: [903, 430, 263, 376], width: 57, x: 352, depth: 0.31, oldPos: [360, 0.05] },
      views: { side: [906, 260, 168, 250], sideWidth: 56, back: [901, 284, 209, 280] }
    },
    apple: {
      name: '苹果篮子', category: 'furniture', chewRole: 'immune', comfort: 1, icon: 12, price: 15,
      tags: ['explore'],
      placement: { width: 76, x: 51, depth: 0.34, oldPos: [47, 0.24] },
      views: { side: [904, 788, 172, 180], sideWidth: 49, back: [914, 841, 182, 174], backWidth: 52 }
    },
    flowers: {
      name: '春日花瓶', category: 'furniture', chewRole: 'immune', comfort: 3, icon: 15, price: 24,
      tags: ['explore'],
      placement: { width: 74, x: 330, depth: 0.36, oldPos: [338, 0.35] },
      views: { side: [889, 984, 180, 245], sideWidth: 44, back: [920, 1030, 162, 205], backWidth: 46 }
    },
    bed: {
      name: '拼布小床', category: 'furniture', chewRole: 'immune', comfort: 2, icon: 4,
      tags: ['cover', 'rest'],
      placement: { crop: [12, 906, 400, 317], width: 190, x: 105, depth: 0.24, oldPos: [77, 0.03] },
      views: { side: [81, 532, 317, 232], sideWidth: 208, back: [89, 600, 312, 225] },
      cushions: [[0, 60], [-15, 64], [0, 109], [15, 64]]
    },
    nightstand: {
      name: '床头柜', category: 'decor', chewRole: 'immune',
      tags: ['explore'],
      placement: { crop: [500, 862, 248, 361], width: 66, x: 234, depth: 0.17, oldPos: [172, 0] },
      views: { side: [533, 525, 180, 238], sideWidth: 71, back: [526, 579, 202, 251] }
    },
    bookcase: {
      name: '木书架', category: 'decor', chewRole: 'immune',
      tags: ['cover', 'explore'],
      placement: { crop: [899, 837, 275, 387], width: 97, x: 333, depth: 0.08, oldPos: [236, 0] },
      views: { side: [910, 518, 183, 245], sideWidth: 92, back: [875, 574, 248, 258] }
    },
    lamp: {
      name: '小花夜灯', category: 'furniture', chewRole: 'immune', comfort: 2, icon: 13, price: 22,
      tags: ['explore'],
      placement: { width: 100, x: 325, depth: 0.37, oldPos: [331, 0.11] },
      views: { side: [164, 985, 138, 248], sideWidth: 48, back: [183, 1028, 117, 208], backWidth: 48 }
    },
    pillow: {
      name: '星星软垫', category: 'furniture', chewRole: 'immune', comfort: 1, icon: 14, price: 18,
      tags: ['explore', 'rest'],
      placement: { width: 90, x: 65, depth: 0.41, oldPos: [65, 0.45] },
      views: { side: [511, 1016, 185, 197], sideWidth: 52, back: [536, 1066, 178, 153], backWidth: 63 },
      cushions: [[0, 26], [0, 24], [0, 24], [0, 26]]
    },
    foodBowl: {
      name: '食盆', category: 'bowl', chewRole: 'immune', shared: true, bowl: 'food', icon: 0, price: 8,
      tags: ['bowl'],
      placement: { width: 44, x: 65, depth: 0.91 }
    },
    waterBowl: {
      name: '水盆', category: 'bowl', chewRole: 'immune', shared: true, bowl: 'water', icon: 1, price: 8,
      tags: ['bowl'],
      placement: { width: 44, x: 310, depth: 0.91 }
    },
    litterBox: {
      name: '鼠鼠厕所', category: 'litter', chewRole: 'immune', shared: true, litter: true, price: 12,
      tags: ['litter'],
      placement: { width: 58, x: 195, depth: 0.9 }
    },
    chewStick: {
      name: '苹果木磨牙棒', category: 'chew', chewRole: 'decoy', repeatable: true, consumable: true,
      placeholderArt: true, price: 4, attraction: 26, durability: 8,
      chewBonus: { health: 3, love: 4, bond: 2, giftReduce: 5 },
      tags: ['chew'],
      placement: { width: 52, x: 145, depth: 0.78 }
    },
    cardboardBox: {
      name: '牛皮纸箱窝', category: 'chew', chewRole: 'decoy', repeatable: true, consumable: true,
      placeholderArt: true, price: 6, attraction: 18, durability: 10,
      chewBonus: { health: 2, love: 5, bond: 2, giftReduce: 4 },
      tags: ['cover', 'chew'],
      placement: { width: 76, x: 245, depth: 0.62 }
    },
    ball: {
      name: '彩虹球', category: 'toy', chewRole: 'immune', shared: true, icon: 9, price: 16,
      playBonus: { love: 6, health: 2, bond: 3 },
      tags: ['toy'],
      placement: { width: 44, x: 195, depth: 0.76 }
    }
  },

  coats: [
    { id: 'cream', name: '奶白', tint: '#f7decb' },
    { id: 'golden', name: '金黄', tint: '#ffe5a8' },
    { id: 'hooded', name: '黑白', tint: '#dbe5f1' },
    { id: 'siamese', name: '暹罗', tint: '#f5d4d3' }
  ],

  traits: {
    timid: {
      id: 'timid',
      name: '胆小',
      color: '#f2ded4',
      summary: '容易受惊躲藏，熟络后特别依恋主人',
      modifiers: {
        petCooldownScale: 1,
        loveGainBonus: 0,
        roamRadiusScale: 0.78,
        edgeBias: 0.65,
        mealThresholdOffset: 0,
        chewWeight: 0.8,
        energyDrainScale: 1.05,
        daySleepBonus: 1.25
      },
      behaviorWeights: {
        flee_hide: 3.4,
        peek_out: 3.1,
        groom: 1.5,
        nap_floor: 1.25,
        nap_furniture: 0.65,
        bold_explore: 0.25,
        play_ball: 0.7,
        boggle: 1.15
      },
      petLines: {
        low: ['吓一跳…吱！', '轻、轻一点呀…'],
        normal: ['吱吱～ 慢慢摸就好', '有你在比较安心'],
        high: ['只给你摸哦～', '窝在你手心最暖啦']
      },
      idleLines: ['悄悄看看…', '这里好安静呀'],
      sleepPetLines: ['唔…再睡会儿～', '（缩进暖处继续睡）', '呼呼…好安心♡'],
      wakeLines: ['揉揉眼…是主人呀，安心啦']
    },
    brave: {
      id: 'brave',
      name: '勇敢',
      color: '#fbe6bc',
      summary: '爱跳高、爱探险，对一切新奇家具都想闻一闻',
      modifiers: {
        petCooldownScale: 1,
        loveGainBonus: 0,
        roamRadiusScale: 1.25,
        edgeBias: 0,
        mealThresholdOffset: 0,
        chewWeight: 1.4,
        energyDrainScale: 0.9,
        nightActiveBonus: 1.25
      },
      behaviorWeights: {
        high_perch: 3.2,
        bold_explore: 3.2,
        play_ball: 2.2,
        popcorn: 1.45,
        flee_hide: 0.15,
        peek_out: 0.2
      },
      petLines: {
        low: ['我才不怕！', '哼哼，再来一下'],
        normal: ['吱吱！精力满满！', '摸完我要去探险啦'],
        high: ['今天也保护好小家！', '和你在一起最厉害']
      },
      idleLines: ['高处视野真好！', '让我巡逻一圈～'],
      sleepPetLines: ['呼呼…好暖♡', '（蹭了蹭继续睡）', '呼呼…梦里也在巡逻…'],
      wakeLines: ['醒啦！马上开始巡逻！']
    },
    smart: {
      id: 'smart',
      name: '聪明',
      color: '#dce8f5',
      summary: '会偷偷藏粮、玩躲猫猫，还会敲盆提醒补给',
      modifiers: {
        petCooldownScale: 1,
        loveGainBonus: 1,
        roamRadiusScale: 1,
        edgeBias: 0.15,
        mealThresholdOffset: 5,
        chewWeight: 1,
        energyDrainScale: 1.0,
        twilightActiveBonus: 1.25
      },
      behaviorWeights: {
        stash_food: 3.2,
        peekaboo: 3.2,
        bowl_knock: 3.5,
        sniff: 1.5,
        bold_explore: 1.3,
        play_ball: 1.2,
        flee_hide: 0.6
      },
      petLines: {
        low: ['嗯？你在观察我吗', '歪头…吱'],
        normal: ['吱吱～ 我记住你的味道啦', '刚刚发现个好地方'],
        high: ['最懂主人的心意啦', '我的小秘密只告诉你']
      },
      idleLines: ['这里适合藏粮…', '来找找我在哪～'],
      sleepPetLines: ['唔…再睡会儿～', '（轻晃耳朵继续睡）', '呼呼…梦里有小零食…'],
      wakeLines: ['嗯？是有小零食吗？']
    },
    affectionate: {
      id: 'affectionate',
      name: '亲人',
      color: '#f7d9dc',
      summary: '最爱粘着主人和同伴，动不动就贴贴理毛',
      modifiers: {
        petCooldownScale: 0.65,
        loveGainBonus: 2,
        roamRadiusScale: 0.95,
        edgeBias: 0,
        mealThresholdOffset: 0,
        chewWeight: 0.9,
        energyDrainScale: 1.0,
        cuddleSleepBonus: 1.35
      },
      behaviorWeights: {
        follow_tap: 3.5,
        social_groom: 3.2,
        cuddle_pile: 3.1,
        play_ball: 1.3,
        tail_wag: 1.45,
        boggle: 1.35,
        flee_hide: 0.3
      },
      petLines: {
        low: ['吱吱～ 多陪陪我嘛', '蹭蹭你的手指'],
        normal: ['好喜欢被你摸摸！', '贴贴最开心啦'],
        high: ['每天都想黏在你身边♡', '吱吱～ 心都要化啦']
      },
      idleLines: ['主人看看我～', '大家靠在一起好暖'],
      sleepPetLines: ['呼呼…好暖♡', '（蹭了蹭继续睡）', '唔…主人在身边好安心♡'],
      wakeLines: ['唔…主人来找我玩啦♡']
    }
  },

  starters: [
    {
      starterId: 0,
      name: '奶糖',
      coat: 0,
      gender: 'F',
      traits: { primary: 'timid', secondary: null, recessive: 'affectionate' },
      behaviorGenes: { habits: ['peek_out'], rareAptitudes: ['boggle'] }
    },
    {
      starterId: 1,
      name: '金豆',
      coat: 1,
      gender: 'M',
      traits: { primary: 'brave', secondary: null, recessive: 'smart' },
      behaviorGenes: { habits: ['bold_explore'], rareAptitudes: ['popcorn'] }
    },
    {
      starterId: 2,
      name: '墨墨',
      coat: 2,
      gender: 'M',
      traits: { primary: 'smart', secondary: null, recessive: 'timid' },
      behaviorGenes: { habits: ['stash_food'], rareAptitudes: ['tail_wag'] }
    },
    {
      starterId: 3,
      name: '可可',
      coat: 3,
      gender: 'F',
      traits: { primary: 'affectionate', secondary: null, recessive: 'brave' },
      behaviorGenes: { habits: ['social_groom'], rareAptitudes: ['boggle', 'tail_wag'] }
    }
  ],

  behaviors: {
    eat: {
      id: 'eat', name: '吃粮', layer: 'common', priority: 90, baseWeight: 0, cooldown: 0, duration: 2000, durationRange: [2000, 3000], energyRate: -0.5,
      hint: '肚子饿时会走向有余粮的食盆'
    },
    drink: {
      id: 'drink', name: '喝水', layer: 'common', priority: 90, baseWeight: 0, cooldown: 0, duration: 2000, durationRange: [2000, 3000], energyRate: -0.5,
      hint: '口渴时会走向有清水的水盆'
    },
    use_litter: {
      id: 'use_litter', name: '上厕所', layer: 'common', priority: 88, baseWeight: 0, cooldown: 0, duration: 1500, energyRate: -0.5,
      hint: '拥有未满的厕所时，鼠鼠会自觉走过去拉便便'
    },
    hand_feed_snack: {
      id: 'hand_feed_snack', name: '手喂零食', layer: 'common', priority: 92, baseWeight: 0, cooldown: 0, duration: 2400, energyRate: -0.3,
      hint: '捧着主人亲手喂的小零食开心咀嚼'
    },
    hand_feed_dish: {
      id: 'hand_feed_dish', name: '吃手作鲜食', layer: 'common', priority: 92, baseWeight: 0, cooldown: 0, duration: 2800, energyRate: -0.3,
      hint: '大口品尝主人刚出锅的鲜食大餐'
    },
    snack_beg: {
      id: 'snack_beg', name: '闻香求喂', layer: 'common', priority: 68, baseWeight: 0, cooldown: 0, duration: 3600, energyRate: -0.4,
      hint: '闻到香喷喷的零食或饭菜小跑过来求投喂'
    },
    party_feast: {
      id: 'party_feast', name: '零食派对', layer: 'common', priority: 93, baseWeight: 0, cooldown: 0, duration: 4500, energyRate: -0.3,
      hint: '和小伙伴们围圈共享星光零食拼盘'
    },
    change_room: {
      id: 'change_room', name: '串门走动', layer: 'common', priority: 35, baseWeight: 0.42, cooldown: 35, duration: 120, energyRate: -0.5,
      hint: '自己从门边走到其他已解锁的房间逛逛或找盆'
    },
    patrol: {
      id: 'patrol', name: '自由漫步', layer: 'common', priority: 10, baseWeight: 1, cooldown: 0, duration: 4000, energyRate: -0.5,
      hint: '在房间地板上悠闲走动'
    },
    groom: {
      id: 'groom', name: '梳毛洗脸', layer: 'common', priority: 15, baseWeight: 1, cooldown: 0, duration: 4500, durationRange: [4000, 5000], energyRate: -0.5,
      hint: '交替舔爪和抹脸清洁自己'
    },
    sniff: {
      id: 'sniff', name: '抬头嗅闻', layer: 'common', priority: 15, baseWeight: 1, cooldown: 0, duration: 4000, energyRate: -0.5,
      hint: '抽动鼻尖探索房间气味'
    },
    nap_floor: {
      id: 'nap_floor', name: '地板小睡', layer: 'common', priority: 15, baseWeight: 1.0, cooldown: 16, duration: 30000, durationRange: [20000, 35000], energyRate: 2.0, sleep: true,
      hint: '趴在地板或地毯上打盹'
    },
    nap_furniture: {
      id: 'nap_furniture', name: '家具小睡', layer: 'common', priority: 45, baseWeight: 1.3, cooldown: 22, duration: 35000, durationRange: [25000, 45000], energyRate: 2.4, sleep: true,
      hint: '跳上沙发或小床美美睡上一觉'
    },
    chew_decoy: {
      id: 'chew_decoy', name: '乖乖磨牙', layer: 'common', priority: 50, baseWeight: 0.9, cooldown: 26, duration: 4000, energyRate: -0.5,
      hint: '啃磨牙棒或纸箱窝解压，回健康、涨好感并加速产便'
    },
    play_ball: {
      id: 'play_ball', name: '玩彩虹球', layer: 'trait', priority: 46, baseWeight: 1.05, cooldown: 26, duration: 8000, durationRange: [6000, 10000], energyRate: -0.85,
      hint: '围着彩虹球开心玩耍，涨好感、回健康并提升羁绊'
    },

    flee_hide: {
      id: 'flee_hide', name: '受惊躲藏', layer: 'trait', trait: 'timid', priority: 60, baseWeight: 0.75, cooldown: 26, duration: 3600, energyRate: -0.5,
      hint: '受惊或刚换房间时小跑躲到大型家具后'
    },
    peek_out: {
      id: 'peek_out', name: '探头偷看', layer: 'trait', trait: 'timid', priority: 40, baseWeight: 0.9, cooldown: 24, duration: 4400, energyRate: -0.5,
      hint: '躲在家具边缘露出半个小脑袋悄悄观察'
    },
    high_perch: {
      id: 'high_perch', name: '抢占高地', layer: 'trait', trait: 'brave', priority: 48, baseWeight: 1.15, cooldown: 20, duration: 15000, durationRange: [12000, 18000], energyRate: -0.85,
      hint: '兴奋小蹦两下后跳上沙发或床巡视领地'
    },
    bold_explore: {
      id: 'bold_explore', name: '大胆探险', layer: 'trait', trait: 'brave', priority: 42, baseWeight: 0.95, cooldown: 28, duration: 6500, durationRange: [5000, 8000], energyRate: -0.85,
      hint: '围着家具四处刨找，偶尔会叼回额外小惊喜'
    },
    stash_food: {
      id: 'stash_food', name: '偷偷藏粮', layer: 'trait', trait: 'smart', priority: 42, baseWeight: 0.9, cooldown: 34, duration: 6500, durationRange: [5000, 8000], energyRate: -0.5,
      hint: '叼一小块奶酪跑到家具脚边偷偷埋起来'
    },
    peekaboo: {
      id: 'peekaboo', name: '躲猫猫', layer: 'trait', trait: 'smart', priority: 52, baseWeight: 0.85, cooldown: 45, duration: 11000, durationRange: [10000, 12000], energyRate: -0.85,
      hint: '钻到家具后面露出晃动的尾巴尖，点中会有奖励'
    },
    bowl_knock: {
      id: 'bowl_knock', name: '敲盆催粮', layer: 'trait', trait: 'smart', priority: 65, baseWeight: 1.3, cooldown: 26, duration: 3800, energyRate: -0.5,
      hint: '盆空了会主动跑去轻敲盆沿提醒主人'
    },
    follow_tap: {
      id: 'follow_tap', name: '粘人凑近', layer: 'trait', trait: 'affectionate', priority: 58, baseWeight: 1.1, cooldown: 12, duration: 3200, energyRate: -0.5,
      hint: '点地板空处时会兴冲冲小跑过来抬头贴贴'
    },
    social_groom: {
      id: 'social_groom', name: '互相理毛', layer: 'trait', trait: 'affectionate', priority: 46, baseWeight: 1.0, cooldown: 30, duration: 4500, durationRange: [4000, 5000], energyRate: -0.5,
      hint: '主动走向同伴面对面梳毛，一起涨好感'
    },
    cuddle_pile: {
      id: 'cuddle_pile', name: '贴贴鼠球', layer: 'trait', trait: 'affectionate', priority: 46, baseWeight: 1.0, cooldown: 34, duration: 30000, durationRange: [25000, 40000], energyRate: 2.4, sleep: true,
      hint: '和同伴紧紧挨在一起呼吸同步打盹'
    },

    boggle: {
      id: 'boggle', name: '磨牙鼓眼', layer: 'rare', priority: 82, baseWeight: 0.22, cooldown: 55, duration: 2400, durationRange: [2400, 3000], energyRate: -0.5,
      hint: '四维健康且极度开心时（尤其被连摸时）触发的灵魂彩蛋'
    },
    tail_wag: {
      id: 'tail_wag', name: '开心摇尾巴', layer: 'rare', priority: 80, baseWeight: 0.24, cooldown: 48, duration: 2800, durationRange: [2400, 3000], energyRate: -0.5,
      hint: '非常开心时尾巴高频左右大幅摆动'
    },
    popcorn: {
      id: 'popcorn', name: '爆米花连跳', layer: 'rare', priority: 78, baseWeight: 0.2, cooldown: 60, duration: 2400, durationRange: [2400, 3000], energyRate: -0.85,
      hint: '状态极佳、房间干净时原地扭身连跳，幼年更常见'
    },
    belly_sleep: {
      id: 'belly_sleep', name: '安逸深睡', layer: 'rare', priority: 74, baseWeight: 0.18, cooldown: 75, duration: 40000, durationRange: [35000, 45000], energyRate: 2.4, sleep: true,
      hint: '高羁绊与完全信任时触发的甜蜜深睡'
    }
  },

  genetics: {
    coatParentChance: 0.45,
    secondaryTraitChance: 0.35,
    habitInheritChance: 0.5,
    rareBothParentsChance: 0.8,
    rareSingleParentChance: 0.45,
    rareMutationChance: 0.1,
    maxHabits: 2,
    maxRareAptitudes: 2
  }
}

if (typeof module !== 'undefined') module.exports = GAME_DATA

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
    nibbleInterval: 48,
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
    offlineMaxFurnitureLoss: 2,
    calmDurationMs: 90000,
    comfortGiftStep: 4,
    comfortGiftReduce: 2,
    maxComfortGiftReduce: 8,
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
    foodPacks: [
      { id: 'small', name: '小袋粮', amount: 12, price: 3, icon: 0 },
      { id: 'family', name: '家庭装', amount: 40, price: 10, icon: 0 }
    ]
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
      furniture: ['sofa', 'plant', 'tea', 'foodBowl', 'waterBowl']
    },
    {
      id: 'kitchen',
      name: '厨房',
      image: 'kitchen',
      price: 40,
      wallSeam: 806,
      rug: ['#f9d6bd', '#d5997b', '#bb8068'],
      decor: ['sink', 'basket'],
      furniture: ['stove', 'apple', 'flowers', 'foodBowl', 'waterBowl']
    },
    {
      id: 'bedroom',
      name: '卧室',
      image: 'bedroom',
      price: 75,
      wallSeam: 832,
      rug: ['#d8e6de', '#89aaa3', '#71958e'],
      decor: ['nightstand', 'bookcase'],
      furniture: ['bed', 'lamp', 'pillow', 'foodBowl', 'waterBowl']
    }
  ],

  furniture: {
    sofa: {
      name: '青叶沙发', category: 'furniture', chewRole: 'furniture', comfort: 2, icon: 4, attraction: 4, durability: 12,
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
      name: '圆叶盆栽', category: 'furniture', chewRole: 'furniture', comfort: 1, icon: 10, price: 12, attraction: 6, durability: 6,
      tags: ['cover', 'explore'],
      placement: { width: 102, x: 334, depth: 0.32, oldPos: [330, 0.14] },
      views: { side: [155, 776, 171, 199], sideWidth: 74, back: [142, 834, 190, 183], backWidth: 85 }
    },
    tea: {
      name: '午后茶几', category: 'furniture', chewRole: 'furniture', comfort: 3, icon: 11, price: 20, attraction: 3, durability: 14,
      tags: ['explore'],
      placement: { width: 116, x: 84, depth: 0.4, oldPos: [85, 0.45] },
      views: { side: [499, 813, 230, 141], sideWidth: 92, back: [503, 861, 245, 146], backWidth: 92 }
    },
    stove: {
      name: '奶油灶台', category: 'furniture', chewRole: 'furniture', comfort: 2, icon: 4, attraction: 2, durability: 15,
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
      name: '苹果篮子', category: 'furniture', chewRole: 'furniture', comfort: 1, icon: 12, price: 15, attraction: 8, durability: 6,
      tags: ['explore'],
      placement: { width: 76, x: 51, depth: 0.34, oldPos: [47, 0.24] },
      views: { side: [904, 788, 172, 180], sideWidth: 49, back: [914, 841, 182, 174], backWidth: 52 }
    },
    flowers: {
      name: '春日花瓶', category: 'furniture', chewRole: 'furniture', comfort: 3, icon: 15, price: 24, attraction: 3, durability: 10,
      tags: ['explore'],
      placement: { width: 74, x: 330, depth: 0.36, oldPos: [338, 0.35] },
      views: { side: [889, 984, 180, 245], sideWidth: 44, back: [920, 1030, 162, 205], backWidth: 46 }
    },
    bed: {
      name: '拼布小床', category: 'furniture', chewRole: 'furniture', comfort: 2, icon: 4, attraction: 5, durability: 12,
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
      name: '小花夜灯', category: 'furniture', chewRole: 'furniture', comfort: 2, icon: 13, price: 22, attraction: 2, durability: 10,
      tags: ['explore'],
      placement: { width: 100, x: 325, depth: 0.37, oldPos: [331, 0.11] },
      views: { side: [164, 985, 138, 248], sideWidth: 48, back: [183, 1028, 117, 208], backWidth: 48 }
    },
    pillow: {
      name: '星星软垫', category: 'furniture', chewRole: 'furniture', comfort: 1, icon: 14, price: 18, attraction: 7, durability: 8,
      tags: ['explore'],
      placement: { width: 90, x: 65, depth: 0.41, oldPos: [65, 0.45] },
      views: { side: [511, 1016, 185, 197], sideWidth: 52, back: [536, 1066, 178, 153], backWidth: 63 }
    },
    foodBowl: {
      name: '食盆', category: 'bowl', chewRole: 'immune', shared: true, bowl: 'food', icon: 0, price: 8, attraction: 0, durability: 20,
      tags: ['bowl'],
      placement: { width: 44, x: 65, depth: 0.91 }
    },
    waterBowl: {
      name: '水盆', category: 'bowl', chewRole: 'immune', shared: true, bowl: 'water', icon: 1, price: 8, attraction: 0, durability: 20,
      tags: ['bowl'],
      placement: { width: 44, x: 310, depth: 0.91 }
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
      name: '彩虹球', category: 'toy', chewRole: 'immune', shared: true, icon: 9, price: 16, attraction: 0, durability: 1,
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
        nibbleWeight: 0.7
      },
      behaviorWeights: {
        flee_hide: 3.4,
        peek_out: 3.1,
        groom: 1.5,
        nap_floor: 1.25,
        nap_furniture: 0.65,
        bold_explore: 0.25,
        nibble: 0.7,
        play_ball: 0.7,
        boggle: 1.15
      },
      petLines: {
        low: ['吓一跳…吱！', '轻、轻一点呀…'],
        normal: ['吱吱～ 慢慢摸就好', '有你在比较安心'],
        high: ['只给你摸哦～', '窝在你手心最暖啦']
      },
      catchLines: ['呜…对不起嘛，不啃了', '吓我一跳，再也不啃啦'],
      idleLines: ['悄悄看看…', '这里好安静呀']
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
        nibbleWeight: 1.55
      },
      behaviorWeights: {
        high_perch: 3.2,
        bold_explore: 3.2,
        nibble: 1.6,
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
      catchLines: ['哼，我就试试结不结实！', '被你发现啦，算你厉害'],
      idleLines: ['高处视野真好！', '让我巡逻一圈～']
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
        nibbleWeight: 1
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
      catchLines: ['呀，被你抓现行啦…', '我只是研究一下木头纹理'],
      idleLines: ['这里适合藏粮…', '来找找我在哪～']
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
        nibbleWeight: 0.85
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
      catchLines: ['摸摸我就不啃啦～', '想让你快点注意到我嘛♡'],
      idleLines: ['主人看看我～', '大家靠在一起好暖']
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
      id: 'eat', name: '吃粮', layer: 'common', priority: 90, baseWeight: 0, cooldown: 0, duration: 2000,
      hint: '肚子饿时会走向有余粮的食盆'
    },
    drink: {
      id: 'drink', name: '喝水', layer: 'common', priority: 90, baseWeight: 0, cooldown: 0, duration: 2000,
      hint: '口渴时会走向有清水的水盆'
    },
    patrol: {
      id: 'patrol', name: '自由漫步', layer: 'common', priority: 10, baseWeight: 1, cooldown: 0, duration: 4000,
      hint: '在房间地板上悠闲走动'
    },
    groom: {
      id: 'groom', name: '梳毛洗脸', layer: 'common', priority: 15, baseWeight: 1, cooldown: 0, duration: 4000,
      hint: '交替舔爪和抹脸清洁自己'
    },
    sniff: {
      id: 'sniff', name: '抬头嗅闻', layer: 'common', priority: 15, baseWeight: 1, cooldown: 0, duration: 4000,
      hint: '抽动鼻尖探索房间气味'
    },
    nap_floor: {
      id: 'nap_floor', name: '地板小睡', layer: 'common', priority: 15, baseWeight: 1, cooldown: 0, duration: 4000,
      hint: '趴在地板或地毯上打盹'
    },
    nap_furniture: {
      id: 'nap_furniture', name: '家具小睡', layer: 'common', priority: 45, baseWeight: 1.2, cooldown: 22, duration: 10000,
      hint: '跳上沙发或小床美美睡上一觉'
    },
    nibble: {
      id: 'nibble', name: '啃咬磨牙', layer: 'common', priority: 50, baseWeight: 0.7, cooldown: 32, duration: 5000,
      hint: '走到家具旁咔嚓磨牙，5 秒内点它可当场抓包制止'
    },
    chew_decoy: {
      id: 'chew_decoy', name: '乖乖磨牙', layer: 'common', priority: 50, baseWeight: 0.9, cooldown: 26, duration: 4000,
      hint: '啃磨牙棒或纸箱窝解压，回健康、涨好感且保护家具'
    },
    play_ball: {
      id: 'play_ball', name: '玩彩虹球', layer: 'trait', priority: 46, baseWeight: 1.05, cooldown: 26, duration: 4000,
      hint: '围着彩虹球玩耍，玩完 90 秒内不会偷啃普通家具'
    },

    flee_hide: {
      id: 'flee_hide', name: '受惊躲藏', layer: 'trait', trait: 'timid', priority: 60, baseWeight: 0.75, cooldown: 26, duration: 3600,
      hint: '受惊或刚换房间时小跑躲到大型家具后'
    },
    peek_out: {
      id: 'peek_out', name: '探头偷看', layer: 'trait', trait: 'timid', priority: 40, baseWeight: 0.9, cooldown: 24, duration: 4400,
      hint: '躲在家具边缘露出半个小脑袋悄悄观察'
    },
    high_perch: {
      id: 'high_perch', name: '抢占高地', layer: 'trait', trait: 'brave', priority: 48, baseWeight: 1.15, cooldown: 20, duration: 10500,
      hint: '兴奋小蹦两下后跳上沙发或床巡视领地'
    },
    bold_explore: {
      id: 'bold_explore', name: '大胆探险', layer: 'trait', trait: 'brave', priority: 42, baseWeight: 0.95, cooldown: 28, duration: 4200,
      hint: '围着家具四处刨找，偶尔会叼回额外小惊喜'
    },
    stash_food: {
      id: 'stash_food', name: '偷偷藏粮', layer: 'trait', trait: 'smart', priority: 42, baseWeight: 0.9, cooldown: 34, duration: 4200,
      hint: '叼一小块奶酪跑到家具脚边偷偷埋起来'
    },
    peekaboo: {
      id: 'peekaboo', name: '躲猫猫', layer: 'trait', trait: 'smart', priority: 52, baseWeight: 0.85, cooldown: 45, duration: 9500,
      hint: '钻到家具后面露出晃动的尾巴尖，点中会有奖励'
    },
    bowl_knock: {
      id: 'bowl_knock', name: '敲盆催粮', layer: 'trait', trait: 'smart', priority: 65, baseWeight: 1.3, cooldown: 26, duration: 3800,
      hint: '盆空了会主动跑去轻敲盆沿提醒主人'
    },
    follow_tap: {
      id: 'follow_tap', name: '粘人凑近', layer: 'trait', trait: 'affectionate', priority: 58, baseWeight: 1.1, cooldown: 12, duration: 3200,
      hint: '点地板空处时会兴冲冲小跑过来抬头贴贴'
    },
    social_groom: {
      id: 'social_groom', name: '互相理毛', layer: 'trait', trait: 'affectionate', priority: 46, baseWeight: 1.0, cooldown: 30, duration: 4600,
      hint: '主动走向同伴面对面梳毛，一起涨好感'
    },
    cuddle_pile: {
      id: 'cuddle_pile', name: '贴贴鼠球', layer: 'trait', trait: 'affectionate', priority: 46, baseWeight: 1.0, cooldown: 34, duration: 6800,
      hint: '和同伴紧紧挨在一起呼吸同步打盹'
    },

    boggle: {
      id: 'boggle', name: '磨牙鼓眼', layer: 'rare', priority: 82, baseWeight: 0.22, cooldown: 55, duration: 2400,
      hint: '四维健康且极度开心时（尤其被连摸时）触发的灵魂彩蛋'
    },
    tail_wag: {
      id: 'tail_wag', name: '开心摇尾巴', layer: 'rare', priority: 80, baseWeight: 0.24, cooldown: 48, duration: 2800,
      hint: '非常开心时尾巴高频左右大幅摆动'
    },
    popcorn: {
      id: 'popcorn', name: '爆米花连跳', layer: 'rare', priority: 78, baseWeight: 0.2, cooldown: 60, duration: 2400,
      hint: '状态极佳、房间干净时原地扭身连跳，幼年更常见'
    },
    belly_sleep: {
      id: 'belly_sleep', name: '安逸深睡', layer: 'rare', priority: 74, baseWeight: 0.18, cooldown: 75, duration: 7600,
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

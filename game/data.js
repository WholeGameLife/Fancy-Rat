'use strict'

// 自动生成。请编辑 config 下的 Excel，再运行 build.cmd。
const GAME_DATA = {
  "sim": {
    "maxOfflineSeconds": 14400,
    "maxOfflineGrowthSeconds": 86400,
    "needDecaySeconds": 30,
    "foodDecay": 1,
    "waterDecay": 1.2,
    "healthTickSeconds": 5,
    "mealThreshold": 74,
    "mealCooldown": 60,
    "portionRestore": 20,
    "dirtInterval": 120,
    "chewInterval": 48,
    "giftInterval": 45,
    "giftCooldown": 35,
    "wishCooldown": 120,
    "wishCoins": 5,
    "wishBond": 3,
    "bondPetLimit": 3,
    "bondFeedLimit": 4,
    "bondWishLimit": 4,
    "bondLifeLimit": 3,
    "friendGroom": 4,
    "friendCuddle": 6,
    "friendMeal": 2,
    "friendParty": 3,
    "albumLimit": 80,
    "petCooldown": 4,
    "maxRoomDirt": 5,
    "maxRoomRewards": 5,
    "rewardCoins": 5,
    "rareDiscoveryCoins": 10,
    "peekabooCoins": 3,
    "maxRats": 12,
    "maxRoomProps": 6,
    "comfortGiftStep": 3,
    "comfortGiftReduce": 2,
    "maxComfortGiftReduce": 8,
    "gameMinutesPerRealSecond": 1,
    "startMinute": 480,
    "defaultEnergy": 80,
    "wakeEnergyFloor": 45,
    "sleepMealThreshold": 40,
    "sleepDecayScale": 0.6,
    "sleepWakeTapWindowMs": 1800,
    "awakeGuardMs": 20000,
    "energyDrainBase": 0.5,
    "energyDrainActive": 0.85,
    "energyRecoverFloor": 2.5,
    "energyRecoverFurniture": 3,
    "enableDayNightLighting": true,
    "snackCooldown": 30,
    "dishMaxFood": 98,
    "warmHomeAvgLove": 80,
    "cookDurationMs": 1200,
    "adoptionStep": 15,
    "trialFood": 4,
    "looseFoodPerCoin": 4,
    "goldPerHappyPoop": 10,
    "guideAwakeSeconds": 90,
    "guideSnack": "sunflower",
    "guideSpareSnack": "oats",
    "initialFood": 72,
    "initialWater": 82,
    "initialLove": 55,
    "initialHealth": 95,
    "babyBond": 5,
    "energyOffsets": [
      0,
      -14,
      12,
      -26,
      -8,
      8
    ],
    "anniversaries": [
      7,
      30,
      100
    ],
    "extraFood": 3,
    "wishFoodCoins": 4,
    "wishSnackScale": 0.7,
    "wishDishScale": 0.8,
    "wishFoodBond": 3,
    "wishMixCost": 5,
    "warmSnackBonus": 1,
    "feedRareHealth": 70,
    "favoriteRareHealth": 75,
    "favoriteRareChance": 0.45,
    "dishGiftReduce": 6,
    "partyLove": 2,
    "appetiteParentChance": 0.4,
    "tasteParentChance": 0.35,
    "dirtyGiftDelay": 10,
    "loveFloor": 60,
    "loveDecay": 0.25,
    "awayLoveDecay": 0.1,
    "criticalNeed": 20,
    "hungerDamage": 1,
    "hungerLoveLoss": 0.4,
    "dirtyGrace": 600,
    "dirtyHealth": 80,
    "dirtyDamagePeriod": 60,
    "dirtyDamage": 1,
    "healthRecovery": 1,
    "cleanHealth": 5,
    "cleanLove": 2,
    "careHealth": 2,
    "metabolismBase": 0.9,
    "metabolismSpread": 0.2,
    "highEnergy": 75,
    "sleepNeed": 35,
    "offlineHourlyCoins": 10,
    "offlineComfortBonus": 0.025,
    "offlineFriendBonus": 0.1,
    "offlineUnhappyScale": 0.25,
    "offlineMetabolism": 0.35,
    "offlineDirtCap": 2,
    "offlineDirtShare": 0.5,
    "offlineHealthFloor": 25,
    "offlineDamage": 0.5,
    "shortRestSleep": 55,
    "shortRestWake": 92,
    "shortRestRecover": 2.2,
    "shortRecover": 1.8,
    "shortDrain": 0.55,
    "offlineRestSleep": 50,
    "offlineRestWake": 90,
    "offlineRestRecover": 2.4,
    "offlineRecover": 2,
    "offlineDrain": 0.5,
    "awayWakeEnergy": 85,
    "habitDays": 3,
    "feedRadius": 62,
    "nestLayers": 4,
    "stashCapacity": 6,
    "carryCooldown": 10,
    "offlineCarry": 30,
    "stashCooldownScale": 3,
    "snackStashCooldown": 12,
    "supperCooldown": 180,
    "waitCooldown": 180,
    "waitMargin": 2,
    "supperFood": 94,
    "stashFood": 65,
    "boxChance": 0.6,
    "wakeBallWeight": 0.33,
    "watchedStashWeight": 0.35,
    "stashChanceCap": 0.6,
    "habitStashWeight": 0.26,
    "stashWeight": 0.17,
    "firstPrank": 60,
    "prankCooldown": 200,
    "prankRetry": 30,
    "bravePrankChance": 0.18,
    "prankChance": 0.11,
    "prankMs": 1900,
    "escapeMs": 1800,
    "pickupMs": 700,
    "takeSnackMs": 800,
    "waitMs": 6500,
    "supperMs": 2600,
    "squatMs": 12000,
    "buildNestMs": 2200,
    "stashMs": 3000,
    "rarePoop": 1,
    "rareBond": 12,
    "discoverBond": 3,
    "exploreChance": 0.28,
    "exploreFood": 2,
    "rareLove": 4,
    "rareGiftReduce": 6,
    "groomLove": 3,
    "cuddleLove": 4,
    "groomHealth": 1,
    "socialBond": 2,
    "happyFood": 72,
    "happyWater": 72,
    "happyLove": 78,
    "happyHealth": 80,
    "boggleLove": 82,
    "wagLove": 80,
    "lureFood": 75,
    "knockNeed": 75,
    "napEnergy": 62,
    "roamEnergy": 8,
    "lowLove": 45,
    "highLove": 75,
    "minPetCooldown": 2,
    "sleepRepeatBond": 1,
    "tapWindow": 1400,
    "petWindow": 4500,
    "firstDecision": 2500,
    "decisionStagger": 1800,
    "decisionInterval": 5000,
    "decisionJitter": 5000,
    "peekChance": 0.75,
    "foodieVisitChance": 0.5,
    "visitChance": 0.25,
    "sleepBedChance": 0.78,
    "restBedChance": 0.65,
    "fleeChance": 0.45,
    "popcornChance": 0.35,
    "clueChance": 0.24,
    "multiRareChance": 0.65,
    "petRareChance": 0.22,
    "femaleChance": 0.5,
    "secondaryScale": 0.5,
    "edgeCap": 0.85,
    "habitScale": 2,
    "rareScale": 2.6,
    "chewFloor": 0.2,
    "zoneSleep": 2,
    "zoneCuddle": 1.8,
    "zonePlay": 2,
    "zoneGroom": 1.8,
    "sleepBelly": 2.2,
    "sleepCuddle": 1.6,
    "sleepBed": 2.4,
    "sleepFloor": 1.3,
    "joyAction": 1.2,
    "youngJump": 1.8,
    "restBelly": 1.1,
    "knockWeight": 1.4,
    "exploreHabit": 1.6,
    "youngBall": 1.5,
    "favoriteBedWeight": 2,
    "restFloor": 0.85,
    "braveRoam": 1.35,
    "timidRoam": 0.65,
    "idleWeight": 2.4,
    "followHabit": 2,
    "followMin": 1.8,
    "perchMin": 1.5,
    "startleMin": 1.5,
    "fleeMin": 2,
    "multiBoggle": 2.4,
    "multiWag": 2,
    "primaryWeight": 4,
    "secondaryWeight": 2,
    "recessiveWeight": 1.4,
    "lightNapMin": 15000,
    "dawnNapMax": 25000,
    "nightNapMax": 20000,
    "lateNapMin": 30000,
    "lateNapMax": 50000,
    "fatigueStart": 75,
    "fatigueSpan": 60,
    "fatigueScale": 0.65,
    "napJitter": 0.55,
    "nameLimit": 6,
    "shopQuantityLimit": 9999,
    "summaryAfter": 120,
    "onlineWindow": 5,
    "fastForwardAfter": 60,
    "returnAfter": 30,
    "roamSpeed": 68,
    "walkMinMs": 1400,
    "idleMs": 4000,
    "sleepObserveMs": 1800,
    "routeSpeed": 115,
    "fleeSpeed": 175,
    "feedSpeed": 135,
    "favoriteSpeed": 165,
    "sniffSpeed": 95,
    "partySpeed": 155,
    "visitSpeed": 120,
    "routeMinMs": 600,
    "sniffMs": 2400,
    "dislikeMs": 1800,
    "enterMs": 1200,
    "escapeSpeed": 195,
    "tasteMilestones": {
      "firstFav": {
        "coins": 8,
        "bond": 8
      },
      "halfSnack": {
        "coins": 12,
        "bond": 6,
        "count": 8
      },
      "allSnack": {
        "coins": 20,
        "bond": 12,
        "count": 15
      },
      "halfDish": {
        "coins": 12,
        "bond": 6,
        "count": 5
      },
      "allDish": {
        "coins": 20,
        "bond": 12,
        "count": 9
      }
    },
    "tasteMultipliers": {
      "favorite": {
        "id": "favorite",
        "label": "最爱",
        "icon": "💖",
        "loveMult": 1.6,
        "bondMult": 1.8,
        "energyBonus": 4,
        "giftReduce": 8,
        "bg": "#fde2e6",
        "border": "#d97a8c",
        "text": "#8f3045"
      },
      "like": {
        "id": "like",
        "label": "喜欢",
        "icon": "💛",
        "loveMult": 1.25,
        "bondMult": 1.35,
        "energyBonus": 0,
        "giftReduce": 0,
        "bg": "#fdf2cf",
        "border": "#cfa24d",
        "text": "#7d561b"
      },
      "neutral": {
        "id": "neutral",
        "label": "普通",
        "icon": "🤍",
        "loveMult": 1,
        "bondMult": 1,
        "energyBonus": 0,
        "giftReduce": 0,
        "bg": "#f5efe6",
        "border": "#c7b3a1",
        "text": "#6a584f"
      },
      "dislike": {
        "id": "dislike",
        "label": "挑嘴",
        "icon": "💦",
        "energyBonus": 0,
        "giftReduce": 0,
        "bg": "#e3eff6",
        "border": "#8cb1c8",
        "text": "#42667d",
        "fixedLove": 2,
        "fixedBond": 1
      }
    },
    "recipeMilestones": [
      {
        "count": 3,
        "coins": 10
      },
      {
        "count": 6,
        "coins": 20
      },
      {
        "count": 9,
        "coins": 35
      }
    ],
    "stages": [
      {
        "name": "幼年",
        "minAge": 0,
        "growth": 1
      },
      {
        "name": "少年",
        "minAge": 172800,
        "growth": 1.08
      },
      {
        "name": "成年",
        "minAge": 604800,
        "growth": 1.15
      }
    ],
    "bondStages": [
      {
        "name": "初来乍到",
        "minBond": 0,
        "giftReduce": 0,
        "wishBonus": 0,
        "petLove": 0,
        "petGiftReduce": 0,
        "unlocked": false,
        "label": "多互动可解锁羁绊加成"
      },
      {
        "name": "渐渐熟悉",
        "minBond": 25,
        "giftReduce": 0,
        "wishBonus": 0,
        "petLove": 0,
        "petGiftReduce": 0,
        "unlocked": true,
        "label": "解锁深睡与风味线索"
      },
      {
        "name": "贴身小跟班",
        "minBond": 70,
        "giftReduce": 3,
        "wishBonus": 0,
        "petLove": 2,
        "petGiftReduce": 0,
        "unlocked": true,
        "label": "产便-3s · 摸摸心情+2"
      },
      {
        "name": "灵魂鼠伴",
        "minBond": 140,
        "giftReduce": 6,
        "wishBonus": 1,
        "petLove": 3,
        "petGiftReduce": 4,
        "unlocked": true,
        "label": "产便-6s · 圆梦+1枚"
      }
    ],
    "friendStages": [
      {
        "name": "初次见面",
        "minPoints": 0,
        "weight": 1,
        "close": false,
        "bonusBond": 0,
        "giftBoost": 0
      },
      {
        "name": "熟悉玩伴",
        "minPoints": 10,
        "weight": 2,
        "close": false,
        "bonusBond": 0,
        "giftBoost": 0
      },
      {
        "name": "好朋友",
        "minPoints": 35,
        "weight": 3,
        "close": true,
        "bonusBond": 1,
        "giftBoost": 4
      },
      {
        "name": "形影不离",
        "minPoints": 80,
        "weight": 4,
        "close": true,
        "bonusBond": 2,
        "giftBoost": 8
      }
    ],
    "partyFeastDurationMs": 4500,
    "offlineIncome": [
      {
        "seconds": 0,
        "scale": 1
      },
      {
        "seconds": 7200,
        "scale": 0.6
      },
      {
        "seconds": 10800,
        "scale": 0.3
      }
    ]
  },
  "timePeriods": {
    "dawn": {
      "id": "dawn",
      "name": "清晨",
      "tag": "清晨",
      "desc": "晨间活跃期，陆续起床干饭梳毛",
      "start": 360,
      "end": 540,
      "sleepThreshold": 32,
      "energyDrainScale": 1,
      "lighting": {
        "ambientTint": "#ffbbbe42",
        "sunbeamAlpha": 0.85,
        "lampGlow": 0.08,
        "daylight": 0.65,
        "fadeIn": 60,
        "fadeOut": 105
      },
      "behaviorWeights": {
        "groom": 1.4,
        "social_groom": 1.4,
        "nap_floor": 0.7,
        "nap_furniture": 0.7,
        "cuddle_pile": 0.8
      }
    },
    "day": {
      "id": "day",
      "name": "白天",
      "tag": "午睡时光",
      "desc": "慵懒午睡期，偏爱沙发软垫与抱团打盹",
      "start": 540,
      "end": 1020,
      "sleepThreshold": 36,
      "energyDrainScale": 1.15,
      "lighting": {
        "sunbeamAlpha": 1,
        "lampGlow": 0,
        "daylight": 1,
        "fadeIn": 60,
        "fadeOut": 105,
        "ambientTint": null
      },
      "behaviorWeights": {
        "nap_floor": 1.55,
        "nap_furniture": 1.55,
        "cuddle_pile": 1.55,
        "belly_sleep": 1.4,
        "play_ball": 0.75,
        "bold_explore": 0.75,
        "high_perch": 0.75,
        "popcorn": 0.7
      }
    },
    "dusk": {
      "id": "dusk",
      "name": "黄昏",
      "tag": "傍晚苏醒",
      "desc": "傍晚苏醒期，干饭与玩耍高峰",
      "start": 1020,
      "end": 1200,
      "sleepThreshold": 24,
      "energyDrainScale": 0.95,
      "lighting": {
        "ambientTint": "#f68d6e78",
        "sunbeamAlpha": 0.75,
        "lampGlow": 0.38,
        "daylight": 0.45,
        "fadeIn": 60,
        "fadeOut": 105
      },
      "behaviorWeights": {
        "play_ball": 1.5,
        "peekaboo": 1.5,
        "bold_explore": 1.5,
        "stash_food": 1.4,
        "bowl_knock": 1.4,
        "high_perch": 1.3,
        "nap_floor": 0.55,
        "nap_furniture": 0.55,
        "cuddle_pile": 0.65
      }
    },
    "night": {
      "id": "night",
      "name": "夜晚",
      "tag": "夜间活跃",
      "desc": "夜间派对期，全天精力最充沛",
      "start": 1200,
      "end": 120,
      "sleepThreshold": 24,
      "energyDrainScale": 0.9,
      "lighting": {
        "ambientTint": "#3852a5ba",
        "sunbeamAlpha": 0,
        "lampGlow": 0.9,
        "daylight": 0.08,
        "fadeIn": 0,
        "fadeOut": 105
      },
      "behaviorWeights": {
        "bold_explore": 1.8,
        "high_perch": 1.8,
        "play_ball": 1.9,
        "popcorn": 2,
        "chew_decoy": 1.7,
        "social_groom": 1.6,
        "peekaboo": 1.6,
        "nap_floor": 0.45,
        "nap_furniture": 0.45,
        "cuddle_pile": 0.55
      }
    },
    "lateNight": {
      "id": "lateNight",
      "name": "深夜",
      "tag": "静谧深眠",
      "desc": "静谧深眠期，适合安逸深睡",
      "start": 120,
      "end": 360,
      "sleepThreshold": 38,
      "energyDrainScale": 1.1,
      "lighting": {
        "ambientTint": "#243b82ce",
        "sunbeamAlpha": 0,
        "lampGlow": 1,
        "daylight": 0,
        "fadeIn": 60,
        "fadeOut": 105
      },
      "behaviorWeights": {
        "nap_floor": 1.8,
        "nap_furniture": 1.8,
        "cuddle_pile": 1.7,
        "belly_sleep": 1.8,
        "play_ball": 0.55,
        "bold_explore": 0.55,
        "high_perch": 0.55,
        "popcorn": 0.5
      }
    }
  },
  "stats": [
    {
      "key": "food",
      "name": "饱食",
      "icon": 0,
      "color": "#edc68b",
      "careThreshold": 40,
      "alertLabel": "肚子饿",
      "thought": "肚子咕咕叫了…",
      "priority": 2
    },
    {
      "key": "water",
      "name": "饮水",
      "icon": 1,
      "color": "#9fc6d5",
      "careThreshold": 40,
      "alertLabel": "口渴了",
      "thought": "想喝水啦",
      "priority": 1
    },
    {
      "key": "love",
      "name": "心情",
      "icon": 7,
      "color": "#e7a9a6",
      "careThreshold": 40,
      "alertLabel": "想摸摸",
      "thought": "可以摸摸我吗？",
      "priority": 3
    },
    {
      "key": "health",
      "name": "健康",
      "icon": -1,
      "color": "#a3c3a0",
      "careThreshold": 30,
      "alertLabel": "不舒服",
      "thought": "有点没精神…",
      "priority": 0
    }
  ],
  "economy": {
    "adoptionCost": 25,
    "initialCoins": 30,
    "shopTabs": [
      {
        "key": "furniture",
        "name": "家具"
      },
      {
        "key": "toy",
        "name": "玩具"
      },
      {
        "key": "food",
        "name": "食物"
      },
      {
        "key": "rats",
        "name": "花枝鼠"
      }
    ],
    "toyShopItems": [
      "ball",
      "rattanBell",
      "starFeltBall",
      "chewStick",
      "cardboardBox",
      "woodCarrot",
      "chewWreath"
    ],
    "foodPacks": [
      {
        "id": "small",
        "name": "小袋粮",
        "amount": 12,
        "price": 3,
        "icon": 0
      },
      {
        "id": "family",
        "name": "家庭装",
        "amount": 40,
        "price": 10,
        "icon": 0
      }
    ]
  },
  "wishes": {
    "pet": {
      "id": "pet",
      "name": "摸摸",
      "text": "快来摸摸我的小脑袋～",
      "weight": 1,
      "traits": [
        "timid",
        "affectionate"
      ],
      "bonusWeight": 3,
      "specialText": "可以轻轻摸摸我吗？",
      "initial": [
        "timid",
        "affectionate"
      ]
    },
    "follow": {
      "id": "follow",
      "name": "探险",
      "text": "指个地方，我去瞧瞧！",
      "weight": 1,
      "traits": [
        "brave",
        "smart"
      ],
      "bonusWeight": 3,
      "specialText": "你带路，我们去探险！",
      "initial": [
        "brave",
        "smart"
      ]
    },
    "snack": {
      "id": "snack",
      "name": "零食",
      "text": "想吃一口{食物}～",
      "weight": 3,
      "bonusWeight": 5
    },
    "dish": {
      "id": "dish",
      "name": "鲜食",
      "text": "好想尝尝{食物}！",
      "weight": 3,
      "bonusWeight": 5
    },
    "clean": {
      "id": "clean",
      "name": "大扫除",
      "text": "一起把{房间}收拾干净吧！",
      "weight": 4,
      "bonusWeight": 4
    },
    "addFood": {
      "id": "addFood",
      "name": "添粮",
      "text": "想在{房间}囤点粮～",
      "weight": 3,
      "bonusWeight": 3
    },
    "addWater": {
      "id": "addWater",
      "name": "添水",
      "text": "给{房间}添点清水吧！",
      "weight": 3,
      "bonusWeight": 3
    }
  },
  "memories": {
    "welcome": {
      "id": "welcome",
      "title": "{鼠鼠}到家了",
      "text": "门一开，{鼠鼠}就探出了小脑袋。我悄悄叫了一声它的名字。",
      "pose": "happy",
      "album": "每次",
      "interval": 0
    },
    "resume": {
      "id": "resume",
      "title": "从今天开始",
      "text": "翻开新本子，开始记录和{鼠鼠}一起的日子。",
      "pose": "stand",
      "album": "每次",
      "interval": 0
    },
    "birth": {
      "id": "birth",
      "title": "小爪子来报到",
      "text": "今天，家里多了一个小小的{鼠鼠}。连打个哈欠都要伸伸爪子。",
      "pose": "lie",
      "album": "每次",
      "interval": 0
    },
    "growth": {
      "id": "growth",
      "title": "{鼠鼠}长大了",
      "text": "{鼠鼠}进入了{详情}。翻出到家时的照片，小爪子已经大了一圈。",
      "pose": "stand",
      "album": "每次",
      "interval": 0
    },
    "wish": {
      "id": "wish",
      "title": "替你圆个小心愿",
      "text": "今天{鼠鼠}惦记的是「{详情}」。看到它心满意足，我也跟着笑了。",
      "pose": "happy",
      "album": "首次",
      "interval": 0
    },
    "favorite": {
      "id": "favorite",
      "title": "原来最爱这一口",
      "text": "刚尝到{详情}，{鼠鼠}就眯起了眼睛。下次还给它留一份。",
      "pose": "taste_love",
      "album": "每次",
      "interval": 0
    },
    "taste": {
      "id": "taste",
      "title": "第一次尝{详情}",
      "text": "我把{详情}递到{鼠鼠}嘴边，等它尝了第一口。",
      "pose": "eat",
      "album": "关闭",
      "interval": 15
    },
    "recipe": {
      "id": "recipe",
      "title": "{详情}出锅了",
      "text": "厨房里飘出一阵香气。我把{详情}的做法记在了小本子上。",
      "pose": "cook_watch",
      "album": "每次",
      "interval": 0
    },
    "room": {
      "id": "room",
      "title": "推开{房间}的门",
      "text": "又多了一间可以探险的屋子。猜猜谁会第一个溜进{房间}？",
      "pose": "stand",
      "album": "关闭",
      "interval": 0
    },
    "rare": {
      "id": "rare",
      "title": "第一次见你这样",
      "text": "第一次见到{鼠鼠}{详情}。幸好手快，留下了这一刻。",
      "pose": "happy",
      "album": "每次",
      "interval": 0
    },
    "social_groom": {
      "id": "social_groom",
      "title": "耳朵边也要梳",
      "text": "{鼠鼠}凑到{伙伴}身边，一下一下，连耳朵边的毛也理好了。",
      "pose": "social_groom",
      "album": "首次",
      "interval": 60
    },
    "cuddle_pile": {
      "id": "cuddle_pile",
      "title": "两颗小汤圆",
      "text": "{鼠鼠}和{伙伴}挨得紧紧的，睡着睡着，就只剩两团小毛球了。",
      "pose": "cuddle_pile",
      "album": "首次",
      "interval": 90
    },
    "meal": {
      "id": "meal",
      "title": "食盆边的好伙伴",
      "text": "{鼠鼠}和{伙伴}凑在食盆边。小脑袋一起低下去，又一起抬起来。",
      "pose": "eat",
      "album": "首次",
      "interval": 120
    },
    "party": {
      "id": "party",
      "title": "大家分着吃",
      "text": "{鼠鼠}和伙伴们围住了星光拼盘。这顿饭格外热闹。",
      "pose": "party_feast",
      "album": "每次",
      "interval": 0
    },
    "friend": {
      "id": "friend",
      "title": "成了{详情}",
      "text": "从第一次凑到一起，到今天成了「{详情}」，{鼠鼠}和{伙伴}又亲近了一点。",
      "pose": "happy",
      "album": "每次",
      "interval": 0
    },
    "play_ball": {
      "id": "play_ball",
      "title": "球又滚远了",
      "text": "{鼠鼠}用鼻尖顶了顶{详情}，又追着它一路跑。",
      "pose": "play_ball",
      "album": "首次",
      "interval": 120
    },
    "manual": {
      "id": "manual",
      "title": "{房间}的留影",
      "text": "按下快门，把{鼠鼠}今天的模样留了下来。",
      "pose": "stand",
      "album": "每次",
      "interval": 5
    },
    "hoard": {
      "id": "hoard",
      "title": "{房间}的宝贝",
      "text": "找到了！{鼠鼠}在{房间}藏着{详情}。",
      "pose": "stash_food",
      "album": "首次",
      "interval": 0
    },
    "midnight": {
      "id": "midnight",
      "title": "夜里谁在嚼东西",
      "text": "循着窸窣声，发现{鼠鼠}正在{房间}偷吃{详情}。",
      "pose": "eat",
      "album": "首次",
      "interval": 180
    },
    "nest": {
      "id": "nest",
      "title": "今晚睡新窝",
      "text": "{鼠鼠}{详情}。最后一层也铺好了，今晚一定很暖和。",
      "pose": "sleep",
      "album": "每次",
      "interval": 0
    },
    "mischief": {
      "id": "mischief",
      "title": "小爪子露馅了",
      "text": "{鼠鼠}{详情}。我刚走近，它就想把小爪子藏起来。",
      "pose": "flee_hide",
      "album": "每次",
      "interval": 0
    },
    "habit": {
      "id": "habit",
      "title": "记住你的小习惯",
      "text": "观察了好几天，终于发现{鼠鼠}{详情}。",
      "pose": "happy",
      "album": "首次",
      "interval": 0
    },
    "anniversary": {
      "id": "anniversary",
      "title": "相伴{详情}天",
      "text": "从第一次见面到今天，我和{鼠鼠}已经一起度过了{详情}天。",
      "pose": "happy",
      "album": "每次",
      "interval": 0
    }
  },
  "snackTiers": [
    {
      "tier": 1,
      "name": "街角小零嘴",
      "loveRequired": 0,
      "desc": "单鼠开局立即可买可逗鼠"
    },
    {
      "tier": 2,
      "name": "暖心果蔬铺",
      "loveRequired": 85,
      "desc": "单鼠心情里程碑永久解锁"
    },
    {
      "tier": 3,
      "name": "营养蛋白坊",
      "loveRequired": 165,
      "desc": "双鼠悉心照料永久解锁"
    },
    {
      "tier": 4,
      "name": "鲜萃冻干馆",
      "loveRequired": 255,
      "desc": "三鼠温馨家园永久解锁"
    },
    {
      "tier": 5,
      "name": "鼠界米其林",
      "loveRequired": 345,
      "desc": "四鼠大家庭巅峰永久解锁"
    }
  ],
  "snacks": {
    "sunflower": {
      "id": "sunflower",
      "tier": 1,
      "name": "原味葵花籽",
      "shortName": "葵花籽",
      "price": 3,
      "tags": [
        "香脆",
        "坚果"
      ],
      "food": 4,
      "love": 5,
      "bond": 2,
      "health": 0,
      "energy": 0,
      "giftReduce": 0,
      "desc": "入门耐嗑小零嘴"
    },
    "oats": {
      "id": "oats",
      "tier": 1,
      "name": "酥脆燕麦片",
      "shortName": "燕麦片",
      "price": 4,
      "tags": [
        "谷物",
        "清甜"
      ],
      "food": 5,
      "love": 5,
      "bond": 2,
      "health": 1,
      "energy": 0,
      "giftReduce": 0,
      "desc": "温和易消化，健康+1"
    },
    "appleCrisp": {
      "id": "appleCrisp",
      "tier": 2,
      "name": "脆甜苹果干",
      "shortName": "苹果干",
      "price": 6,
      "tags": [
        "香脆",
        "果香"
      ],
      "food": 5,
      "love": 7,
      "bond": 3,
      "health": 2,
      "energy": 0,
      "giftReduce": 0,
      "desc": "果香脆甜，健康+2"
    },
    "yogurtDrop": {
      "id": "yogurtDrop",
      "tier": 2,
      "name": "奶香酸奶豆",
      "shortName": "酸奶豆",
      "price": 7,
      "tags": [
        "软糯",
        "奶甜"
      ],
      "food": 4,
      "love": 8,
      "bond": 3,
      "health": 0,
      "energy": 0,
      "giftReduce": 0,
      "desc": "安抚情绪极佳"
    },
    "eggYolk": {
      "id": "eggYolk",
      "tier": 3,
      "name": "黄金熟蛋黄",
      "shortName": "熟蛋黄",
      "price": 10,
      "tags": [
        "软糯",
        "咸香"
      ],
      "food": 8,
      "love": 9,
      "bond": 6,
      "health": 4,
      "energy": 0,
      "giftReduce": 4,
      "desc": "松软营养，健康+4、产便-4s"
    },
    "cheeseCube": {
      "id": "cheeseCube",
      "tier": 3,
      "name": "切达奶酪丁",
      "shortName": "奶酪丁",
      "price": 11,
      "tags": [
        "咸香",
        "奶甜"
      ],
      "food": 7,
      "love": 10,
      "bond": 7,
      "health": 0,
      "energy": 0,
      "giftReduce": 8,
      "desc": "奶香浓郁，产便等待缩短 8s"
    },
    "chickenFreeze": {
      "id": "chickenFreeze",
      "tier": 4,
      "name": "冻干鸡肉粒",
      "shortName": "鸡肉冻干",
      "price": 14,
      "tags": [
        "咸香",
        "肉香"
      ],
      "food": 9,
      "love": 12,
      "bond": 9,
      "health": 5,
      "energy": 10,
      "giftReduce": 6,
      "desc": "健康+5、精力+10、产便-6s"
    },
    "strawberryFreeze": {
      "id": "strawberryFreeze",
      "tier": 4,
      "name": "冻干草莓粒",
      "shortName": "草莓冻干",
      "price": 15,
      "tags": [
        "香脆",
        "果香"
      ],
      "food": 6,
      "love": 13,
      "bond": 9,
      "health": 0,
      "energy": 0,
      "giftReduce": 6,
      "desc": "产便-6s，60s内稀有行为权重×1.8",
      "rareBoost": {
        "mult": 1.8,
        "seconds": 60
      }
    },
    "trufflePuff": {
      "id": "trufflePuff",
      "tier": 5,
      "name": "松露芝士泡芙",
      "shortName": "松露泡芙",
      "price": 20,
      "tags": [
        "软糯",
        "奶甜"
      ],
      "food": 8,
      "love": 16,
      "bond": 14,
      "health": 6,
      "energy": 0,
      "giftReduce": 14,
      "desc": "健康+6、产便-14s、爱吃易出稀有",
      "triggerRareOnLike": true
    },
    "cheesePlatter": {
      "id": "cheesePlatter",
      "tier": 5,
      "name": "星光零食拼盘",
      "shortName": "星光拼盘",
      "price": 28,
      "tags": [
        "豪华",
        "综合"
      ],
      "food": 8,
      "love": 12,
      "bond": 10,
      "health": 0,
      "energy": 0,
      "giftReduce": 10,
      "desc": "放地板全房清醒鼠围圈共享，产便-10s",
      "party": true,
      "noDislike": true
    },
    "cornPuff": {
      "id": "cornPuff",
      "tier": 1,
      "name": "玉米脆脆圈",
      "shortName": "玉米圈",
      "price": 4,
      "tags": [
        "香脆",
        "谷物"
      ],
      "food": 5,
      "love": 5,
      "bond": 2,
      "health": 0,
      "energy": 2,
      "giftReduce": 0,
      "desc": "烤出谷物香，精力+2"
    },
    "carrotCrisp": {
      "id": "carrotCrisp",
      "tier": 2,
      "name": "胡萝卜脆片",
      "shortName": "萝卜脆片",
      "price": 7,
      "tags": [
        "香脆",
        "清甜"
      ],
      "food": 5,
      "love": 7,
      "bond": 3,
      "health": 1,
      "energy": 3,
      "giftReduce": 0,
      "desc": "清甜爽口，健康+1、精力+3"
    },
    "tofuCube": {
      "id": "tofuCube",
      "tier": 3,
      "name": "芝麻豆腐丁",
      "shortName": "豆腐丁",
      "price": 10,
      "tags": [
        "软嫩",
        "豆香"
      ],
      "food": 7,
      "love": 9,
      "bond": 6,
      "health": 3,
      "energy": 3,
      "giftReduce": 4,
      "desc": "细嫩豆香，健康+3、精力+3、产便-4s"
    },
    "blueberryFreeze": {
      "id": "blueberryFreeze",
      "tier": 4,
      "name": "蓝莓冻干粒",
      "shortName": "蓝莓冻干",
      "price": 15,
      "tags": [
        "香脆",
        "果香"
      ],
      "food": 6,
      "love": 13,
      "bond": 9,
      "health": 2,
      "energy": 4,
      "giftReduce": 6,
      "desc": "健康+2、精力+4、产便-6s，45s内稀有×1.4",
      "rareBoost": {
        "mult": 1.4,
        "seconds": 45
      }
    },
    "pumpkinTart": {
      "id": "pumpkinTart",
      "tier": 5,
      "name": "南瓜奶油塔",
      "shortName": "南瓜塔",
      "price": 22,
      "tags": [
        "软糯",
        "奶甜"
      ],
      "food": 9,
      "love": 17,
      "bond": 14,
      "health": 4,
      "energy": 12,
      "giftReduce": 12,
      "desc": "健康+4、精力+12、产便-12s"
    }
  },
  "ingredients": {
    "egg": {
      "id": "egg",
      "name": "土鸡蛋",
      "shortName": "鸡蛋",
      "price": 3,
      "tags": [
        "蛋白",
        "软嫩"
      ]
    },
    "lettuce": {
      "id": "lettuce",
      "name": "鲜脆生菜",
      "shortName": "生菜",
      "price": 2,
      "tags": [
        "绿叶",
        "清爽"
      ]
    },
    "sweetPotato": {
      "id": "sweetPotato",
      "name": "蜜烤红薯",
      "shortName": "红薯",
      "price": 3,
      "tags": [
        "根茎",
        "香甜"
      ]
    },
    "broccoli": {
      "id": "broccoli",
      "name": "翠绿西兰花",
      "shortName": "西兰花",
      "price": 3,
      "tags": [
        "绿蔬",
        "营养"
      ]
    },
    "corn": {
      "id": "corn",
      "name": "甜嫩玉米粒",
      "shortName": "玉米",
      "price": 2,
      "tags": [
        "谷蔬",
        "清甜"
      ]
    },
    "chicken": {
      "id": "chicken",
      "name": "鲜鸡胸肉",
      "shortName": "鸡胸肉",
      "price": 4,
      "tags": [
        "肉类",
        "高蛋白"
      ]
    },
    "cheese": {
      "id": "cheese",
      "name": "鲜切达乳酪",
      "shortName": "乳酪",
      "price": 1,
      "tags": [
        "乳品",
        "咸香"
      ],
      "currency": "happyPoop"
    },
    "oatFlour": {
      "id": "oatFlour",
      "name": "全麦燕麦粉",
      "shortName": "燕麦粉",
      "price": 2,
      "tags": [
        "谷物",
        "烘焙"
      ]
    }
  },
  "dishes": {
    "eggSalad": {
      "id": "eggSalad",
      "name": "鸡蛋沙拉",
      "shortName": "鸡蛋沙拉",
      "tags": [
        "清爽",
        "蛋香"
      ],
      "food": 20,
      "health": 6,
      "love": 7,
      "bond": 3,
      "energy": 0,
      "giftReduce": 0,
      "desc": "经典轻食，清肠助消化",
      "recipe": [
        "egg",
        "lettuce"
      ]
    },
    "cornCheese": {
      "id": "cornCheese",
      "name": "芝士焗玉米",
      "shortName": "芝士玉米",
      "tags": [
        "咸香",
        "奶甜"
      ],
      "food": 22,
      "health": 5,
      "love": 9,
      "bond": 4,
      "energy": 0,
      "giftReduce": 5,
      "desc": "香甜浓郁，产便等待-5s",
      "recipe": [
        "corn",
        "cheese"
      ]
    },
    "sweetPotatoCake": {
      "id": "sweetPotatoCake",
      "name": "红薯燕麦小饼",
      "shortName": "红薯小饼",
      "tags": [
        "谷物",
        "软甜"
      ],
      "food": 24,
      "health": 6,
      "love": 8,
      "bond": 3,
      "energy": 4,
      "giftReduce": 0,
      "desc": "扎实顶饱，精力+4",
      "recipe": [
        "sweetPotato",
        "oatFlour"
      ]
    },
    "broccoliChicken": {
      "id": "broccoliChicken",
      "name": "西兰花嫩鸡胸",
      "shortName": "嫩鸡胸",
      "tags": [
        "鲜香",
        "高蛋白"
      ],
      "food": 25,
      "health": 8,
      "love": 9,
      "bond": 4,
      "energy": 0,
      "giftReduce": 0,
      "desc": "健身高蛋白，大幅回健康",
      "recipe": [
        "broccoli",
        "chicken"
      ]
    },
    "chickenCustard": {
      "id": "chickenCustard",
      "name": "滑嫩鸡肉蒸蛋",
      "shortName": "鸡肉蒸蛋",
      "tags": [
        "软嫩",
        "肉香"
      ],
      "food": 24,
      "health": 9,
      "love": 10,
      "bond": 5,
      "energy": 0,
      "giftReduce": 0,
      "desc": "温润滋补，生病虚弱首选",
      "recipe": [
        "egg",
        "chicken"
      ]
    },
    "superVeggieSalad": {
      "id": "superVeggieSalad",
      "name": "超级蔬菜沙拉",
      "shortName": "蔬菜沙拉",
      "tags": [
        "鲜脆",
        "蔬果"
      ],
      "food": 30,
      "health": 11,
      "love": 11,
      "bond": 5,
      "energy": 0,
      "giftReduce": 0,
      "desc": "维他命满满，全能健康大餐",
      "recipe": [
        "sweetPotato",
        "broccoli",
        "corn"
      ]
    },
    "proteinBento": {
      "id": "proteinBento",
      "name": "元气营养便当",
      "shortName": "营养便当",
      "tags": [
        "鲜香",
        "丰盛"
      ],
      "food": 34,
      "health": 12,
      "love": 13,
      "bond": 6,
      "energy": 8,
      "giftReduce": 6,
      "desc": "精力+8、产便等待-6s",
      "recipe": [
        "egg",
        "chicken",
        "broccoli"
      ]
    },
    "goldenCheeseBake": {
      "id": "goldenCheeseBake",
      "name": "黄金芝士烤薯盅",
      "shortName": "芝士薯盅",
      "tags": [
        "软糯",
        "奶甜"
      ],
      "food": 32,
      "health": 8,
      "love": 14,
      "bond": 7,
      "energy": 0,
      "giftReduce": 8,
      "desc": "产便等待-8s，幸福感极强",
      "recipe": [
        "sweetPotato",
        "corn",
        "cheese"
      ]
    },
    "deluxeRatFeast": {
      "id": "deluxeRatFeast",
      "name": "鲜食营养拼盘",
      "shortName": "鲜食拼盘",
      "tags": [
        "鲜爽",
        "丰盛"
      ],
      "food": 32,
      "health": 10,
      "love": 13,
      "bond": 6,
      "energy": 0,
      "giftReduce": 0,
      "desc": "45s内稀有行为权重×1.5",
      "rareBoost": {
        "mult": 1.5,
        "seconds": 45
      },
      "recipe": [
        "chicken",
        "egg",
        "lettuce"
      ]
    },
    "homeMix": {
      "id": "homeMix",
      "name": "家常小拌菜",
      "shortName": "小拌菜",
      "tags": [
        "家常",
        "综合"
      ],
      "food": 18,
      "health": 4,
      "love": 5,
      "bond": 2,
      "energy": 0,
      "giftReduce": 0,
      "desc": "零失败保底，同样可喂可探索喜好",
      "fallback": true,
      "recipe": null
    }
  },
  "recipeVariants": {
    "eggSalad": {
      "egg": "双蛋生菜卷",
      "lettuce": "脆叶鸡蛋盏",
      "egg+lettuce": "厚蛋蔬菜叠"
    },
    "cornCheese": {
      "corn": "金粒玉米饼",
      "cheese": "浓芝士玉米盅",
      "corn+cheese": "芝士玉米厚烤"
    },
    "sweetPotatoCake": {
      "sweetPotato": "蜜薯燕麦球",
      "oatFlour": "红薯燕麦酥",
      "sweetPotato+oatFlour": "燕麦红薯方糕"
    },
    "broccoliChicken": {
      "broccoli": "花菜鸡茸羹",
      "chicken": "翠绿鸡肉丸",
      "broccoli+chicken": "花菜鸡肉排"
    },
    "chickenCustard": {
      "egg": "鸡丝厚蛋烧",
      "chicken": "蛋香鸡肉饼",
      "egg+chicken": "鸡肉蛋包卷"
    },
    "superVeggieSalad": {
      "sweetPotato": "田园红薯泥",
      "broccoli": "花椰蔬菜盏",
      "corn": "玉米蔬菜杯",
      "sweetPotato+broccoli": "翠花薯泥塔",
      "sweetPotato+corn": "金粒红薯丸",
      "broccoli+corn": "花菜玉米饼",
      "sweetPotato+broccoli+corn": "田园三色糕"
    },
    "proteinBento": {
      "egg": "花菜鸡蛋卷",
      "chicken": "滑蛋鸡肉排",
      "broccoli": "翠花蒸蛋盏",
      "egg+chicken": "厚蛋鸡肉堡",
      "egg+broccoli": "翠绿蛋饼",
      "chicken+broccoli": "花菜鸡肉串",
      "egg+chicken+broccoli": "三色能量盒"
    },
    "goldenCheeseBake": {
      "sweetPotato": "芝士薯泥球",
      "corn": "玉米脆薯盏",
      "cheese": "拉丝甜薯杯",
      "sweetPotato+corn": "甜玉米薯饼",
      "sweetPotato+cheese": "芝士薯泥派",
      "corn+cheese": "金粒奶酪塔",
      "sweetPotato+corn+cheese": "金黄三层焗薯"
    },
    "deluxeRatFeast": {
      "chicken": "鸡肉生菜包",
      "egg": "滑蛋鲜蔬卷",
      "lettuce": "脆叶鸡丝杯",
      "chicken+egg": "鸡蛋鸡肉叠",
      "chicken+lettuce": "双层生菜堡",
      "egg+lettuce": "鲜蔬厚蛋卷",
      "chicken+egg+lettuce": "丰盛野餐盒"
    }
  },
  "appetiteArchetypes": {
    "foodie": {
      "id": "foodie",
      "name": "贪吃小馋猫",
      "prob": 0.25,
      "weights": {
        "favorite": 0.28,
        "like": 0.47,
        "neutral": 0.2,
        "dislike": 0.05
      }
    },
    "balanced": {
      "id": "balanced",
      "name": "随和干饭派",
      "prob": 0.4,
      "weights": {
        "favorite": 0.18,
        "like": 0.32,
        "neutral": 0.36,
        "dislike": 0.14
      }
    },
    "picky": {
      "id": "picky",
      "name": "傲娇挑食怪",
      "prob": 0.25,
      "weights": {
        "favorite": 0.14,
        "like": 0.18,
        "neutral": 0.28,
        "dislike": 0.4
      }
    },
    "gourmet": {
      "id": "gourmet",
      "name": "高冷美食家",
      "prob": 0.1,
      "weights": {
        "favorite": 0.16,
        "like": 0.1,
        "neutral": 0.2,
        "dislike": 0.54
      }
    }
  },
  "rooms": [
    {
      "id": "living",
      "name": "客厅",
      "image": "living",
      "price": 0,
      "wallSeam": 799,
      "rug": [
        "#e1e7c4",
        "#a5ad81",
        "#919d72"
      ],
      "decor": [
        "tree",
        "stool"
      ],
      "furniture": [
        "sofa",
        "plant",
        "tea",
        "shellChair",
        "recordConsole",
        "foodBowl",
        "waterBowl",
        "litterBox",
        "cottonNest",
        "leafNest",
        "starNest"
      ]
    },
    {
      "id": "kitchen",
      "name": "厨房",
      "image": "kitchen",
      "price": 60,
      "wallSeam": 806,
      "rug": [
        "#f9d6bd",
        "#d5997b",
        "#bb8068"
      ],
      "decor": [
        "sink",
        "basket"
      ],
      "furniture": [
        "stove",
        "apple",
        "flowers",
        "miniFridge",
        "teaTrolley",
        "foodBowl",
        "waterBowl",
        "litterBox",
        "cottonNest",
        "leafNest",
        "starNest"
      ]
    },
    {
      "id": "bedroom",
      "name": "卧室",
      "image": "bedroom",
      "price": 120,
      "wallSeam": 832,
      "rug": [
        "#d8e6de",
        "#89aaa3",
        "#71958e"
      ],
      "decor": [
        "nightstand",
        "bookcase"
      ],
      "furniture": [
        "bed",
        "lamp",
        "pillow",
        "petBed",
        "playTent",
        "foodBowl",
        "waterBowl",
        "litterBox",
        "cottonNest",
        "leafNest",
        "starNest"
      ]
    }
  ],
  "furniture": {
    "sofa": {
      "name": "青叶沙发",
      "category": "furniture",
      "comfort": 2,
      "icon": 4,
      "tags": [
        "cover",
        "rest"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          10,
          116,
          425,
          235
        ],
        "width": 184,
        "x": 177,
        "depth": 0.22,
        "oldPos": [
          119,
          0.02
        ]
      },
      "views": {
        "side": [
          136,
          43,
          240,
          209
        ],
        "sideWidth": 126,
        "back": [
          78,
          52,
          338,
          212
        ]
      },
      "cushions": [
        [
          -9,
          40
        ],
        [
          -22,
          56
        ],
        null,
        [
          22,
          56
        ]
      ]
    },
    "tree": {
      "name": "落地绿植",
      "category": "decor",
      "tags": [
        "cover"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          475,
          10,
          308,
          400
        ],
        "width": 102,
        "x": 56,
        "depth": 0.09,
        "oldPos": [
          47,
          0
        ]
      },
      "views": {
        "side": [
          515,
          10,
          203,
          240
        ],
        "sideWidth": 106,
        "back": [
          497,
          10,
          254,
          263
        ]
      }
    },
    "stool": {
      "name": "阅读边几",
      "category": "decor",
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          916,
          65,
          255,
          326
        ],
        "width": 51,
        "x": 309,
        "depth": 0.28,
        "oldPos": [
          210,
          0.02
        ]
      },
      "views": {
        "side": [
          914,
          25,
          178,
          225
        ],
        "sideWidth": 51,
        "back": [
          903,
          30,
          209,
          242
        ]
      }
    },
    "plant": {
      "name": "圆叶盆栽",
      "category": "furniture",
      "price": 12,
      "comfort": 2,
      "icon": 10,
      "tags": [
        "cover",
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "width": 102,
        "x": 334,
        "depth": 0.32,
        "oldPos": [
          330,
          0.14
        ]
      },
      "views": {
        "side": [
          155,
          776,
          171,
          199
        ],
        "sideWidth": 74,
        "back": [
          142,
          834,
          190,
          183
        ],
        "backWidth": 85
      }
    },
    "tea": {
      "name": "午后茶几",
      "category": "furniture",
      "price": 20,
      "comfort": 3,
      "icon": 11,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "sale": {
        "start": 660,
        "end": 1200
      },
      "placement": {
        "width": 116,
        "x": 84,
        "depth": 0.4,
        "oldPos": [
          85,
          0.45
        ]
      },
      "views": {
        "side": [
          499,
          813,
          230,
          141
        ],
        "sideWidth": 92,
        "back": [
          503,
          861,
          245,
          146
        ],
        "backWidth": 92
      }
    },
    "stove": {
      "name": "奶油灶台",
      "category": "furniture",
      "comfort": 2,
      "icon": 4,
      "tags": [
        "cover",
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          78,
          419,
          268,
          395
        ],
        "width": 90,
        "x": 78,
        "depth": 0.17,
        "oldPos": [
          111,
          0
        ]
      },
      "views": {
        "side": [
          152,
          259,
          192,
          256
        ],
        "sideWidth": 98,
        "back": [
          137,
          277,
          213,
          292
        ]
      }
    },
    "sink": {
      "name": "薄荷水槽",
      "category": "decor",
      "tags": [
        "cover"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          418,
          445,
          411,
          360
        ],
        "width": 184,
        "x": 221,
        "depth": 0.17,
        "oldPos": [
          272,
          0
        ]
      },
      "views": {
        "side": [
          506,
          261,
          220,
          253
        ],
        "sideWidth": 141,
        "back": [
          467,
          288,
          316,
          274
        ]
      }
    },
    "basket": {
      "name": "蔬菜筐",
      "category": "decor",
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          903,
          430,
          263,
          376
        ],
        "width": 57,
        "x": 352,
        "depth": 0.31,
        "oldPos": [
          360,
          0.05
        ]
      },
      "views": {
        "side": [
          906,
          260,
          168,
          250
        ],
        "sideWidth": 56,
        "back": [
          901,
          284,
          209,
          280
        ]
      }
    },
    "apple": {
      "name": "苹果篮子",
      "category": "furniture",
      "price": 15,
      "comfort": 2,
      "icon": 12,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "width": 76,
        "x": 51,
        "depth": 0.34,
        "oldPos": [
          47,
          0.24
        ]
      },
      "views": {
        "side": [
          904,
          788,
          172,
          180
        ],
        "sideWidth": 49,
        "back": [
          914,
          841,
          182,
          174
        ],
        "backWidth": 52
      }
    },
    "flowers": {
      "name": "春日花瓶",
      "category": "furniture",
      "price": 24,
      "comfort": 3,
      "icon": 15,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "sale": {
        "start": 300,
        "end": 840
      },
      "placement": {
        "width": 74,
        "x": 330,
        "depth": 0.36,
        "oldPos": [
          338,
          0.35
        ]
      },
      "views": {
        "side": [
          889,
          984,
          180,
          245
        ],
        "sideWidth": 44,
        "back": [
          920,
          1030,
          162,
          205
        ],
        "backWidth": 46
      }
    },
    "bed": {
      "name": "拼布小床",
      "category": "furniture",
      "comfort": 2,
      "icon": 4,
      "tags": [
        "cover",
        "rest"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          12,
          906,
          400,
          317
        ],
        "width": 190,
        "x": 105,
        "depth": 0.24,
        "oldPos": [
          77,
          0.03
        ]
      },
      "views": {
        "side": [
          81,
          532,
          317,
          232
        ],
        "sideWidth": 208,
        "back": [
          89,
          600,
          312,
          225
        ]
      },
      "cushions": [
        [
          0,
          60
        ],
        [
          -15,
          64
        ],
        [
          0,
          109
        ],
        [
          15,
          64
        ]
      ]
    },
    "nightstand": {
      "name": "床头柜",
      "category": "decor",
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          500,
          862,
          248,
          361
        ],
        "width": 66,
        "x": 234,
        "depth": 0.17,
        "oldPos": [
          172,
          0
        ]
      },
      "views": {
        "side": [
          533,
          525,
          180,
          238
        ],
        "sideWidth": 71,
        "back": [
          526,
          579,
          202,
          251
        ]
      }
    },
    "bookcase": {
      "name": "木书架",
      "category": "decor",
      "tags": [
        "cover",
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          899,
          837,
          275,
          387
        ],
        "width": 97,
        "x": 333,
        "depth": 0.08,
        "oldPos": [
          236,
          0
        ]
      },
      "views": {
        "side": [
          910,
          518,
          183,
          245
        ],
        "sideWidth": 92,
        "back": [
          875,
          574,
          248,
          258
        ]
      }
    },
    "lamp": {
      "name": "小花夜灯",
      "category": "furniture",
      "price": 22,
      "comfort": 2,
      "icon": 13,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "sale": {
        "start": 1020,
        "end": 360
      },
      "placement": {
        "width": 100,
        "x": 325,
        "depth": 0.37,
        "oldPos": [
          331,
          0.11
        ]
      },
      "views": {
        "side": [
          164,
          985,
          138,
          248
        ],
        "sideWidth": 48,
        "back": [
          183,
          1028,
          117,
          208
        ],
        "backWidth": 48
      }
    },
    "pillow": {
      "name": "星星软垫",
      "category": "furniture",
      "price": 18,
      "comfort": 1,
      "icon": 14,
      "tags": [
        "explore",
        "rest"
      ],
      "chewRole": "immune",
      "placement": {
        "width": 90,
        "x": 65,
        "depth": 0.41,
        "oldPos": [
          65,
          0.45
        ]
      },
      "views": {
        "side": [
          511,
          1016,
          185,
          197
        ],
        "sideWidth": 52,
        "back": [
          536,
          1066,
          178,
          153
        ],
        "backWidth": 63
      },
      "cushions": [
        [
          0,
          26
        ],
        [
          0,
          24
        ],
        [
          0,
          24
        ],
        [
          0,
          26
        ]
      ]
    },
    "foodBowl": {
      "name": "食盆",
      "category": "bowl",
      "icon": 0,
      "tags": [
        "bowl"
      ],
      "chewRole": "immune",
      "shared": true,
      "bowl": "food",
      "styles": [
        {
          "style": "plain",
          "capacity": 12,
          "seats": 2,
          "familyLimit": 4,
          "name": "陶陶食盆",
          "price": 8
        },
        {
          "style": "leaf",
          "capacity": 24,
          "seats": 3,
          "familyLimit": 8,
          "name": "青叶食盆",
          "price": 43
        },
        {
          "style": "star",
          "capacity": 40,
          "seats": 4,
          "familyLimit": 12,
          "name": "星月食盆",
          "price": 118
        }
      ],
      "placement": {
        "width": 44,
        "x": 65,
        "depth": 0.91
      },
      "price": 8
    },
    "waterBowl": {
      "name": "水盆",
      "category": "bowl",
      "icon": 1,
      "tags": [
        "bowl"
      ],
      "chewRole": "immune",
      "shared": true,
      "bowl": "water",
      "styles": [
        {
          "style": "plain",
          "capacity": 12,
          "seats": 2,
          "familyLimit": 4,
          "name": "陶陶水盆",
          "price": 8
        },
        {
          "style": "leaf",
          "capacity": 24,
          "seats": 3,
          "familyLimit": 8,
          "name": "青叶水盆",
          "price": 43
        },
        {
          "style": "star",
          "capacity": 40,
          "seats": 4,
          "familyLimit": 12,
          "name": "星月水盆",
          "price": 118
        }
      ],
      "placement": {
        "width": 44,
        "x": 310,
        "depth": 0.91
      },
      "price": 8
    },
    "litterBox": {
      "name": "鼠鼠厕所",
      "category": "litter",
      "tags": [
        "litter"
      ],
      "chewRole": "immune",
      "shared": true,
      "litter": true,
      "styles": [
        {
          "style": "plain",
          "capacity": 16,
          "name": "奶油厕所",
          "price": 0
        },
        {
          "style": "leaf",
          "capacity": 32,
          "name": "青叶厕所",
          "price": 47
        },
        {
          "style": "star",
          "capacity": 48,
          "name": "星月厕所",
          "price": 122
        }
      ],
      "placement": {
        "width": 58,
        "x": 195,
        "depth": 0.9
      },
      "price": 0
    },
    "cottonNest": {
      "name": "棉花鼠窝",
      "category": "furniture",
      "comfort": 1,
      "tags": [
        "rest"
      ],
      "chewRole": "immune",
      "shared": true,
      "beds": 2,
      "placement": {
        "width": 120,
        "x": 95,
        "depth": 0.58
      },
      "cushions": [
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ]
      ]
    },
    "leafNest": {
      "name": "青叶树屋窝",
      "category": "furniture",
      "price": 48,
      "comfort": 3,
      "tags": [
        "rest"
      ],
      "chewRole": "immune",
      "shared": true,
      "beds": 4,
      "placement": {
        "width": 138,
        "x": 274,
        "depth": 0.57
      },
      "cushions": [
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ]
      ]
    },
    "starNest": {
      "name": "星月城堡窝",
      "category": "furniture",
      "price": 10,
      "comfort": 5,
      "tags": [
        "rest"
      ],
      "chewRole": "immune",
      "shared": true,
      "beds": 6,
      "currency": "happyPoop",
      "placement": {
        "width": 170,
        "x": 189,
        "depth": 0.56
      },
      "cushions": [
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ],
        [
          0,
          12
        ]
      ]
    },
    "chewStick": {
      "name": "苹果木磨牙棒",
      "category": "chew",
      "price": 4,
      "tags": [
        "chew"
      ],
      "chewRole": "decoy",
      "repeatable": true,
      "consumable": true,
      "placeholderArt": true,
      "attraction": 26,
      "durability": 8,
      "chewBonus": {
        "health": 3,
        "love": 4,
        "bond": 2,
        "giftReduce": 5
      },
      "placement": {
        "width": 52,
        "x": 145,
        "depth": 0.78
      }
    },
    "cardboardBox": {
      "name": "牛皮纸箱窝",
      "category": "chew",
      "price": 6,
      "tags": [
        "cover",
        "chew"
      ],
      "chewRole": "decoy",
      "repeatable": true,
      "consumable": true,
      "placeholderArt": true,
      "attraction": 18,
      "durability": 10,
      "chewBonus": {
        "health": 2,
        "love": 5,
        "bond": 2,
        "giftReduce": 4
      },
      "placement": {
        "width": 76,
        "x": 245,
        "depth": 0.62
      }
    },
    "ball": {
      "name": "彩虹球",
      "category": "toy",
      "price": 16,
      "icon": 9,
      "tags": [
        "toy"
      ],
      "chewRole": "immune",
      "shared": true,
      "playBonus": {
        "love": 6,
        "health": 2,
        "bond": 3
      },
      "placement": {
        "width": 44,
        "x": 195,
        "depth": 0.76
      }
    },
    "shellChair": {
      "name": "珊瑚贝壳椅",
      "category": "furniture",
      "price": 4,
      "comfort": 3,
      "tags": [
        "cover",
        "rest"
      ],
      "chewRole": "immune",
      "currency": "happyPoop",
      "placement": {
        "crop": [
          42,
          67,
          335,
          312
        ],
        "width": 115,
        "x": 298,
        "depth": 0.42,
        "sheet": "nook"
      },
      "views": {
        "side": [
          477,
          61,
          290,
          320
        ],
        "sideWidth": 97,
        "back": [
          875,
          63,
          329,
          312
        ],
        "backWidth": 113
      },
      "cushions": [
        [
          0,
          39
        ],
        [
          -22,
          40
        ],
        null,
        [
          22,
          40
        ]
      ]
    },
    "miniFridge": {
      "name": "薄荷小冰箱",
      "category": "furniture",
      "price": 36,
      "comfort": 3,
      "tags": [
        "cover",
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          95,
          455,
          230,
          359
        ],
        "width": 77,
        "x": 330,
        "depth": 0.18,
        "sheet": "nook"
      },
      "views": {
        "side": [
          500,
          457,
          240,
          357
        ],
        "sideWidth": 81,
        "back": [
          927,
          457,
          232,
          357
        ],
        "backWidth": 78
      }
    },
    "petBed": {
      "name": "月牙藤篮床",
      "category": "furniture",
      "price": 34,
      "comfort": 3,
      "tags": [
        "rest",
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          40,
          939,
          339,
          226
        ],
        "width": 110,
        "x": 255,
        "depth": 0.45,
        "sheet": "nook"
      },
      "views": {
        "side": [
          473,
          945,
          302,
          218
        ],
        "sideWidth": 102,
        "back": [
          869,
          945,
          343,
          216
        ],
        "backWidth": 116
      },
      "cushions": [
        [
          0,
          37
        ],
        [
          -7,
          37
        ],
        null,
        [
          7,
          37
        ]
      ]
    },
    "recordConsole": {
      "name": "黑胶唱片柜",
      "category": "furniture",
      "price": 28,
      "comfort": 2,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          48,
          56,
          356,
          331
        ],
        "width": 96,
        "x": 80,
        "depth": 0.44,
        "sheet": "cottage"
      },
      "views": {
        "side": [
          504,
          59,
          242,
          326
        ],
        "sideWidth": 66,
        "back": [
          851,
          56,
          347,
          331
        ],
        "backWidth": 94
      }
    },
    "teaTrolley": {
      "name": "暖阳点心车",
      "category": "furniture",
      "price": 18,
      "comfort": 2,
      "tags": [
        "explore"
      ],
      "chewRole": "immune",
      "placement": {
        "crop": [
          56,
          447,
          339,
          344
        ],
        "width": 85,
        "x": 125,
        "depth": 0.47,
        "sheet": "cottage"
      },
      "views": {
        "side": [
          520,
          446,
          203,
          348
        ],
        "sideWidth": 50,
        "back": [
          854,
          448,
          332,
          341
        ],
        "backWidth": 84
      }
    },
    "playTent": {
      "name": "星光小帐篷",
      "category": "furniture",
      "price": 6,
      "comfort": 4,
      "tags": [
        "cover",
        "rest"
      ],
      "chewRole": "immune",
      "currency": "happyPoop",
      "placement": {
        "crop": [
          46,
          843,
          357,
          368
        ],
        "width": 116,
        "x": 122,
        "depth": 0.56,
        "sheet": "cottage"
      },
      "views": {
        "side": [
          477,
          843,
          300,
          367
        ],
        "sideWidth": 98,
        "back": [
          840,
          843,
          362,
          367
        ],
        "backWidth": 118
      },
      "cushions": [
        [
          0,
          16
        ],
        null,
        null,
        null
      ]
    },
    "chewWreath": {
      "name": "麦穗磨牙环",
      "category": "chew",
      "price": 7,
      "tags": [
        "chew"
      ],
      "chewRole": "decoy",
      "repeatable": true,
      "consumable": true,
      "attraction": 22,
      "durability": 12,
      "chewBonus": {
        "health": 3,
        "love": 5,
        "bond": 3,
        "giftReduce": 6
      },
      "placement": {
        "crop": [
          865,
          450,
          331,
          327
        ],
        "width": 46,
        "x": 94,
        "depth": 0.72,
        "sheet": "treats"
      }
    },
    "woodCarrot": {
      "name": "木刻小萝卜",
      "category": "chew",
      "price": 5,
      "tags": [
        "chew"
      ],
      "chewRole": "decoy",
      "repeatable": true,
      "consumable": true,
      "attraction": 28,
      "durability": 9,
      "chewBonus": {
        "health": 2,
        "love": 4,
        "bond": 3,
        "giftReduce": 4
      },
      "placement": {
        "crop": [
          67,
          882,
          299,
          304
        ],
        "width": 42,
        "x": 286,
        "depth": 0.72,
        "sheet": "treats"
      }
    },
    "rattanBell": {
      "name": "藤编铃铛球",
      "category": "toy",
      "price": 20,
      "tags": [
        "toy"
      ],
      "chewRole": "immune",
      "shared": true,
      "playBonus": {
        "love": 7,
        "health": 2,
        "bond": 4
      },
      "placement": {
        "crop": [
          457,
          875,
          320,
          315
        ],
        "width": 42,
        "x": 142,
        "depth": 0.72,
        "sheet": "treats"
      }
    },
    "starFeltBall": {
      "name": "星星毛毡球",
      "category": "toy",
      "price": 22,
      "tags": [
        "toy"
      ],
      "chewRole": "immune",
      "shared": true,
      "playBonus": {
        "love": 6,
        "health": 4,
        "bond": 4
      },
      "placement": {
        "crop": [
          865,
          876,
          320,
          313
        ],
        "width": 46,
        "x": 242,
        "depth": 0.72,
        "sheet": "treats"
      }
    }
  },
  "coats": [
    {
      "id": "cream",
      "name": "奶白",
      "tint": "#f7decb"
    },
    {
      "id": "golden",
      "name": "金黄",
      "tint": "#ffe5a8"
    },
    {
      "id": "hooded",
      "name": "黑白",
      "tint": "#dbe5f1"
    },
    {
      "id": "siamese",
      "name": "暹罗",
      "tint": "#f5d4d3"
    }
  ],
  "traits": {
    "timid": {
      "id": "timid",
      "name": "胆小",
      "color": "#f2ded4",
      "summary": "容易受惊躲藏，熟络后特别依恋主人",
      "modifiers": {
        "petCooldownScale": 1,
        "loveGainBonus": 0,
        "roamRadiusScale": 0.78,
        "edgeBias": 0.65,
        "mealThresholdOffset": 0,
        "chewWeight": 0.8,
        "energyDrainScale": 1.05,
        "daySleepBonus": 1.25
      },
      "petLines": {
        "low": [
          "吓一跳…吱！",
          "轻、轻一点呀…"
        ],
        "normal": [
          "吱吱～ 慢慢摸就好",
          "有你在比较安心"
        ],
        "high": [
          "只给你摸哦～",
          "窝在你手心最暖啦"
        ]
      },
      "idleLines": [
        "悄悄看看…",
        "这里好安静呀"
      ],
      "sleepPetLines": [
        "唔…再睡会儿～",
        "（缩进暖处继续睡）",
        "呼呼…好安心♡"
      ],
      "wakeLines": [
        "揉揉眼…是主人呀，安心啦"
      ],
      "behaviorWeights": {
        "flee_hide": 3.4,
        "peek_out": 3.1,
        "groom": 1.5,
        "nap_floor": 1.25,
        "nap_furniture": 0.65,
        "bold_explore": 0.25,
        "play_ball": 0.7,
        "boggle": 1.15
      }
    },
    "brave": {
      "id": "brave",
      "name": "勇敢",
      "color": "#fbe6bc",
      "summary": "爱跳高、爱探险，对一切新奇家具都想闻一闻",
      "modifiers": {
        "petCooldownScale": 1,
        "loveGainBonus": 0,
        "roamRadiusScale": 1.25,
        "edgeBias": 0,
        "mealThresholdOffset": 0,
        "chewWeight": 1.4,
        "energyDrainScale": 0.9,
        "nightActiveBonus": 1.25
      },
      "petLines": {
        "low": [
          "我才不怕！",
          "哼哼，再来一下"
        ],
        "normal": [
          "吱吱！精力满满！",
          "摸完我要去探险啦"
        ],
        "high": [
          "今天也保护好小家！",
          "和你在一起最厉害"
        ]
      },
      "idleLines": [
        "高处视野真好！",
        "让我巡逻一圈～"
      ],
      "sleepPetLines": [
        "呼呼…好暖♡",
        "（蹭了蹭继续睡）",
        "呼呼…梦里也在巡逻…"
      ],
      "wakeLines": [
        "醒啦！马上开始巡逻！"
      ],
      "behaviorWeights": {
        "high_perch": 3.2,
        "bold_explore": 3.2,
        "play_ball": 2.2,
        "popcorn": 1.45,
        "flee_hide": 0.15,
        "peek_out": 0.2
      }
    },
    "smart": {
      "id": "smart",
      "name": "聪明",
      "color": "#dce8f5",
      "summary": "会偷偷藏粮、玩躲猫猫，还会敲盆提醒补给",
      "modifiers": {
        "petCooldownScale": 1,
        "loveGainBonus": 1,
        "roamRadiusScale": 1,
        "edgeBias": 0.15,
        "mealThresholdOffset": 5,
        "chewWeight": 1,
        "energyDrainScale": 1,
        "twilightActiveBonus": 1.25
      },
      "petLines": {
        "low": [
          "嗯？你在观察我吗",
          "歪头…吱"
        ],
        "normal": [
          "吱吱～ 我记住你的味道啦",
          "刚刚发现个好地方"
        ],
        "high": [
          "最懂主人的心意啦",
          "我的小秘密只告诉你"
        ]
      },
      "idleLines": [
        "这里适合藏粮…",
        "来找找我在哪～"
      ],
      "sleepPetLines": [
        "唔…再睡会儿～",
        "（轻晃耳朵继续睡）",
        "呼呼…梦里有小零食…"
      ],
      "wakeLines": [
        "嗯？是有小零食吗？"
      ],
      "behaviorWeights": {
        "stash_food": 3.2,
        "peekaboo": 3.2,
        "bowl_knock": 3.5,
        "sniff": 1.5,
        "bold_explore": 1.3,
        "play_ball": 1.2,
        "flee_hide": 0.6
      }
    },
    "affectionate": {
      "id": "affectionate",
      "name": "亲人",
      "color": "#f7d9dc",
      "summary": "最爱粘着主人和同伴，动不动就贴贴理毛",
      "modifiers": {
        "petCooldownScale": 0.65,
        "loveGainBonus": 2,
        "roamRadiusScale": 0.95,
        "edgeBias": 0,
        "mealThresholdOffset": 0,
        "chewWeight": 0.9,
        "energyDrainScale": 1,
        "cuddleSleepBonus": 1.35
      },
      "petLines": {
        "low": [
          "吱吱～ 多陪陪我嘛",
          "蹭蹭你的手指"
        ],
        "normal": [
          "好喜欢被你摸摸！",
          "贴贴最开心啦"
        ],
        "high": [
          "每天都想黏在你身边♡",
          "吱吱～ 心都要化啦"
        ]
      },
      "idleLines": [
        "主人看看我～",
        "大家靠在一起好暖"
      ],
      "sleepPetLines": [
        "呼呼…好暖♡",
        "（蹭了蹭继续睡）",
        "唔…主人在身边好安心♡"
      ],
      "wakeLines": [
        "唔…主人来找我玩啦♡"
      ],
      "behaviorWeights": {
        "follow_tap": 3.5,
        "social_groom": 3.2,
        "cuddle_pile": 3.1,
        "play_ball": 1.3,
        "tail_wag": 1.45,
        "boggle": 1.35,
        "flee_hide": 0.3
      }
    }
  },
  "starters": [
    {
      "starterId": 0,
      "name": "奶糖",
      "coat": 0,
      "gender": "F",
      "traits": {
        "primary": "timid",
        "recessive": "affectionate",
        "secondary": null
      },
      "behaviorGenes": {
        "habits": [
          "peek_out"
        ],
        "rareAptitudes": [
          "boggle"
        ]
      }
    },
    {
      "starterId": 1,
      "name": "金豆",
      "coat": 1,
      "gender": "M",
      "traits": {
        "primary": "brave",
        "recessive": "smart",
        "secondary": null
      },
      "behaviorGenes": {
        "habits": [
          "bold_explore"
        ],
        "rareAptitudes": [
          "popcorn"
        ]
      }
    },
    {
      "starterId": 2,
      "name": "墨墨",
      "coat": 2,
      "gender": "M",
      "traits": {
        "primary": "smart",
        "recessive": "timid",
        "secondary": null
      },
      "behaviorGenes": {
        "habits": [
          "stash_food"
        ],
        "rareAptitudes": [
          "tail_wag"
        ]
      }
    },
    {
      "starterId": 3,
      "name": "可可",
      "coat": 3,
      "gender": "F",
      "traits": {
        "primary": "affectionate",
        "recessive": "brave",
        "secondary": null
      },
      "behaviorGenes": {
        "habits": [
          "social_groom"
        ],
        "rareAptitudes": [
          "boggle",
          "tail_wag"
        ]
      }
    }
  ],
  "behaviors": {
    "eat": {
      "id": "eat",
      "name": "吃粮",
      "layer": "common",
      "priority": 90,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 2000,
      "energyRate": -0.5,
      "hint": "肚子饿时会走向有余粮的食盆"
    },
    "drink": {
      "id": "drink",
      "name": "喝水",
      "layer": "common",
      "priority": 90,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 2000,
      "energyRate": -0.5,
      "hint": "口渴时会走向有清水的水盆"
    },
    "use_litter": {
      "id": "use_litter",
      "name": "上厕所",
      "layer": "common",
      "priority": 88,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 1600,
      "energyRate": -0.5,
      "hint": "拥有未满的厕所时，鼠鼠会自觉走过去拉便便"
    },
    "hand_feed_snack": {
      "id": "hand_feed_snack",
      "name": "手喂零食",
      "layer": "common",
      "priority": 92,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 2400,
      "energyRate": -0.3,
      "hint": "捧着主人亲手喂的小零食开心咀嚼"
    },
    "hand_feed_dish": {
      "id": "hand_feed_dish",
      "name": "吃手作鲜食",
      "layer": "common",
      "priority": 92,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 2800,
      "energyRate": -0.3,
      "hint": "大口品尝主人刚出锅的鲜食大餐"
    },
    "snack_beg": {
      "id": "snack_beg",
      "name": "闻香求喂",
      "layer": "common",
      "priority": 68,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 3600,
      "energyRate": -0.4,
      "hint": "闻到香喷喷的零食或饭菜小跑过来求投喂"
    },
    "party_feast": {
      "id": "party_feast",
      "name": "零食派对",
      "layer": "common",
      "priority": 93,
      "baseWeight": 0,
      "cooldown": 0,
      "duration": 4500,
      "energyRate": -0.3,
      "hint": "和小伙伴们围圈共享星光零食拼盘"
    },
    "change_room": {
      "id": "change_room",
      "name": "串门走动",
      "layer": "common",
      "priority": 35,
      "baseWeight": 0.42,
      "cooldown": 35,
      "duration": 120,
      "energyRate": -0.5,
      "hint": "自己从门边走到其他已解锁的房间逛逛或找盆"
    },
    "patrol": {
      "id": "patrol",
      "name": "自由漫步",
      "layer": "common",
      "priority": 10,
      "baseWeight": 1,
      "cooldown": 0,
      "duration": 4000,
      "energyRate": -0.5,
      "hint": "在房间地板上悠闲走动"
    },
    "groom": {
      "id": "groom",
      "name": "梳毛洗脸",
      "layer": "common",
      "priority": 15,
      "baseWeight": 1,
      "cooldown": 0,
      "duration": 4500,
      "energyRate": -0.5,
      "hint": "交替舔爪和抹脸清洁自己",
      "durationRange": [
        4000,
        5000
      ]
    },
    "sniff": {
      "id": "sniff",
      "name": "抬头嗅闻",
      "layer": "common",
      "priority": 15,
      "baseWeight": 1,
      "cooldown": 0,
      "duration": 4000,
      "energyRate": -0.5,
      "hint": "抽动鼻尖探索房间气味"
    },
    "nap_floor": {
      "id": "nap_floor",
      "name": "地板小睡",
      "layer": "common",
      "priority": 15,
      "baseWeight": 1,
      "cooldown": 16,
      "duration": 20000,
      "energyRate": 2.5,
      "sleep": true,
      "hint": "趴在地板或地毯上打盹",
      "durationRange": [
        15000,
        25000
      ]
    },
    "nap_furniture": {
      "id": "nap_furniture",
      "name": "家具小睡",
      "layer": "common",
      "priority": 45,
      "baseWeight": 1.3,
      "cooldown": 22,
      "duration": 26000,
      "energyRate": 3,
      "sleep": true,
      "hint": "跳上沙发或小床美美睡上一觉",
      "durationRange": [
        18000,
        32000
      ]
    },
    "chew_decoy": {
      "id": "chew_decoy",
      "name": "乖乖磨牙",
      "layer": "common",
      "priority": 50,
      "baseWeight": 0.9,
      "cooldown": 26,
      "duration": 4000,
      "energyRate": -0.5,
      "hint": "啃咬磨牙玩具解压，回健康、涨心情并加速产便"
    },
    "play_ball": {
      "id": "play_ball",
      "name": "推球玩耍",
      "layer": "trait",
      "priority": 46,
      "baseWeight": 1.05,
      "cooldown": 26,
      "duration": 8000,
      "energyRate": -0.85,
      "hint": "追着小球玩耍，涨心情、回健康并提升羁绊",
      "durationRange": [
        6000,
        10000
      ]
    },
    "flee_hide": {
      "id": "flee_hide",
      "name": "受惊躲藏",
      "layer": "trait",
      "trait": "timid",
      "priority": 60,
      "baseWeight": 0.75,
      "cooldown": 26,
      "duration": 3600,
      "energyRate": -0.5,
      "hint": "受惊或刚换房间时小跑躲到大型家具后"
    },
    "peek_out": {
      "id": "peek_out",
      "name": "探头偷看",
      "layer": "trait",
      "trait": "timid",
      "priority": 40,
      "baseWeight": 0.9,
      "cooldown": 24,
      "duration": 4400,
      "energyRate": -0.5,
      "hint": "躲在家具边缘露出半个小脑袋悄悄观察"
    },
    "high_perch": {
      "id": "high_perch",
      "name": "抢占高地",
      "layer": "trait",
      "trait": "brave",
      "priority": 48,
      "baseWeight": 1.15,
      "cooldown": 20,
      "duration": 15000,
      "energyRate": -0.85,
      "hint": "兴奋小蹦两下后跳上沙发或床巡视领地",
      "durationRange": [
        12000,
        18000
      ]
    },
    "bold_explore": {
      "id": "bold_explore",
      "name": "大胆探险",
      "layer": "trait",
      "trait": "brave",
      "priority": 42,
      "baseWeight": 0.95,
      "cooldown": 28,
      "duration": 6500,
      "energyRate": -0.85,
      "hint": "围着家具四处刨找，偶尔会叼回额外小惊喜",
      "durationRange": [
        5000,
        8000
      ]
    },
    "stash_food": {
      "id": "stash_food",
      "name": "偷偷藏粮",
      "layer": "trait",
      "trait": "smart",
      "priority": 42,
      "baseWeight": 0.9,
      "cooldown": 34,
      "duration": 6500,
      "energyRate": -0.5,
      "hint": "叼一小块奶酪跑到家具脚边偷偷埋起来",
      "durationRange": [
        5000,
        8000
      ]
    },
    "peekaboo": {
      "id": "peekaboo",
      "name": "躲猫猫",
      "layer": "trait",
      "trait": "smart",
      "priority": 52,
      "baseWeight": 0.85,
      "cooldown": 45,
      "duration": 11000,
      "energyRate": -0.85,
      "hint": "钻到家具后面露出晃动的尾巴尖，点中会有奖励",
      "durationRange": [
        10000,
        12000
      ]
    },
    "bowl_knock": {
      "id": "bowl_knock",
      "name": "敲盆催粮",
      "layer": "trait",
      "trait": "smart",
      "priority": 65,
      "baseWeight": 1.3,
      "cooldown": 26,
      "duration": 3800,
      "energyRate": -0.5,
      "hint": "盆空了会主动跑去轻敲盆沿提醒主人"
    },
    "follow_tap": {
      "id": "follow_tap",
      "name": "粘人凑近",
      "layer": "trait",
      "trait": "affectionate",
      "priority": 58,
      "baseWeight": 1.1,
      "cooldown": 12,
      "duration": 3200,
      "energyRate": -0.5,
      "hint": "点地板空处时会兴冲冲小跑过来抬头贴贴"
    },
    "social_groom": {
      "id": "social_groom",
      "name": "互相理毛",
      "layer": "trait",
      "trait": "affectionate",
      "priority": 46,
      "baseWeight": 1,
      "cooldown": 30,
      "duration": 4500,
      "energyRate": -0.5,
      "hint": "主动走向同伴面对面梳毛，一起涨心情",
      "durationRange": [
        4000,
        5000
      ]
    },
    "cuddle_pile": {
      "id": "cuddle_pile",
      "name": "贴贴鼠球",
      "layer": "trait",
      "trait": "affectionate",
      "priority": 46,
      "baseWeight": 1,
      "cooldown": 34,
      "duration": 24000,
      "energyRate": 3,
      "sleep": true,
      "hint": "和同伴紧紧挨在一起呼吸同步打盹",
      "durationRange": [
        18000,
        30000
      ]
    },
    "boggle": {
      "id": "boggle",
      "name": "磨牙鼓眼",
      "layer": "rare",
      "priority": 82,
      "baseWeight": 0.22,
      "cooldown": 55,
      "duration": 2400,
      "energyRate": -0.5,
      "hint": "四维健康且极度开心时（尤其被连摸时）触发的灵魂彩蛋",
      "durationRange": [
        2400,
        3000
      ]
    },
    "tail_wag": {
      "id": "tail_wag",
      "name": "开心摇尾巴",
      "layer": "rare",
      "priority": 80,
      "baseWeight": 0.24,
      "cooldown": 48,
      "duration": 2800,
      "energyRate": -0.5,
      "hint": "非常开心时尾巴高频左右大幅摆动",
      "durationRange": [
        2400,
        3000
      ]
    },
    "popcorn": {
      "id": "popcorn",
      "name": "爆米花连跳",
      "layer": "rare",
      "priority": 78,
      "baseWeight": 0.2,
      "cooldown": 60,
      "duration": 2400,
      "energyRate": -0.85,
      "hint": "状态极佳、房间干净时原地扭身连跳，幼年更常见",
      "durationRange": [
        2400,
        3000
      ]
    },
    "belly_sleep": {
      "id": "belly_sleep",
      "name": "安逸深睡",
      "layer": "rare",
      "priority": 74,
      "baseWeight": 0.18,
      "cooldown": 75,
      "duration": 28000,
      "energyRate": 3.2,
      "sleep": true,
      "hint": "高羁绊与完全信任时触发的甜蜜深睡",
      "durationRange": [
        22000,
        34000
      ]
    }
  },
  "genetics": {
    "coatParentChance": 0.45,
    "secondaryTraitChance": 0.35,
    "habitInheritChance": 0.5,
    "rareBothParentsChance": 0.8,
    "rareSingleParentChance": 0.45,
    "rareMutationChance": 0.1,
    "maxHabits": 2,
    "maxRareAptitudes": 2
  },
  "art": {
    "assets": {
      "living": {
        "path": "living.jpg",
        "width": 1248,
        "height": 1248
      },
      "kitchen": {
        "path": "kitchen.jpg",
        "width": 1248,
        "height": 1248
      },
      "bedroom": {
        "path": "bedroom.jpg",
        "width": 1248,
        "height": 1248
      },
      "rat": {
        "path": "rat.png",
        "width": 1248,
        "height": 1248
      },
      "friends": {
        "path": "friends.png",
        "width": 1248,
        "height": 1248
      },
      "idle": {
        "path": "idle.png",
        "width": 624,
        "height": 624
      },
      "items": {
        "path": "items.png",
        "width": 1248,
        "height": 1248
      },
      "pieces": {
        "path": "furniture/pieces.png",
        "width": 1248,
        "height": 1248
      },
      "side": {
        "path": "furniture/side.png",
        "width": 1248,
        "height": 1248
      },
      "back": {
        "path": "furniture/back.png",
        "width": 1248,
        "height": 1248
      },
      "rare": {
        "path": "rare.png",
        "width": 576,
        "height": 1064
      },
      "care": {
        "path": "care.png",
        "width": 624,
        "height": 750
      },
      "expression": {
        "path": "expression.png",
        "width": 672,
        "height": 2016
      },
      "feeding": {
        "path": "feeding.png",
        "width": 624,
        "height": 900
      },
      "playtime": {
        "path": "playtime.png",
        "width": 624,
        "height": 1044
      },
      "litter": {
        "path": "furniture/litter.png",
        "width": 1600,
        "height": 960
      },
      "nook": {
        "path": "furniture/nook.png",
        "width": 1248,
        "height": 1248
      },
      "cottage": {
        "path": "furniture/cottage.png",
        "width": 1248,
        "height": 1248
      },
      "treats": {
        "path": "treats.png",
        "width": 1248,
        "height": 1248
      }
    },
    "frames": {
      "stand": [
        {
          "sheet": "rat",
          "crop": [
            154,
            154,
            358,
            410
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            98,
            21,
            259,
            278
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            506,
            21,
            257,
            278
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            914,
            21,
            259,
            278
          ]
        }
      ],
      "happy": [
        {
          "sheet": "rat",
          "crop": [
            757,
            154,
            384,
            410
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            96,
            329,
            267,
            291
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            505,
            329,
            264,
            291
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            912,
            329,
            266,
            291
          ]
        }
      ],
      "walk": [
        {
          "sheet": "rat",
          "crop": [
            53,
            855,
            565,
            255
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            42,
            685,
            356,
            165
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            443,
            685,
            359,
            165
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            844,
            685,
            362,
            165
          ]
        }
      ],
      "hold": [
        {
          "sheet": "rat",
          "crop": [
            740,
            744,
            403,
            400
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            101,
            930,
            267,
            284
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            501,
            930,
            265,
            284
          ]
        },
        {
          "sheet": "friends",
          "crop": [
            904,
            930,
            264,
            284
          ]
        }
      ],
      "lick": [
        {
          "sheet": "idle",
          "crop": [
            21,
            41,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            175,
            41,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            328,
            41,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            483,
            41,
            125,
            117
          ]
        }
      ],
      "wash": [
        {
          "sheet": "idle",
          "crop": [
            21,
            196,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            175,
            196,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            328,
            196,
            125,
            117
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            483,
            196,
            125,
            117
          ]
        }
      ],
      "lie": [
        {
          "sheet": "idle",
          "crop": [
            8,
            369,
            146,
            70
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            162,
            369,
            146,
            70
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            316,
            369,
            146,
            70
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            471,
            369,
            146,
            70
          ]
        }
      ],
      "sleep": [
        {
          "sheet": "idle",
          "crop": [
            8,
            526,
            146,
            60
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            162,
            526,
            146,
            60
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            316,
            526,
            146,
            60
          ]
        },
        {
          "sheet": "idle",
          "crop": [
            471,
            526,
            146,
            60
          ]
        }
      ],
      "boggleRest": [
        {
          "sheet": "expression",
          "crop": [
            18,
            0,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            186,
            0,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            354,
            0,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            522,
            0,
            132,
            120
          ]
        }
      ],
      "boggleGrind": [
        {
          "sheet": "expression",
          "crop": [
            18,
            120,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            186,
            120,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            354,
            120,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            522,
            120,
            132,
            120
          ]
        }
      ],
      "bogglePuff": [
        {
          "sheet": "expression",
          "crop": [
            18,
            240,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            186,
            240,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            354,
            240,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            522,
            240,
            132,
            120
          ]
        }
      ],
      "boggleEase": [
        {
          "sheet": "expression",
          "crop": [
            18,
            360,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            186,
            360,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            354,
            360,
            132,
            120
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            522,
            360,
            132,
            120
          ]
        }
      ],
      "wag01": [
        {
          "sheet": "expression",
          "crop": [
            0,
            480,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            480,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            480,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            480,
            168,
            128
          ]
        }
      ],
      "wag02": [
        {
          "sheet": "expression",
          "crop": [
            0,
            608,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            608,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            608,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            608,
            168,
            128
          ]
        }
      ],
      "wag03": [
        {
          "sheet": "expression",
          "crop": [
            0,
            736,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            736,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            736,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            736,
            168,
            128
          ]
        }
      ],
      "wag04": [
        {
          "sheet": "expression",
          "crop": [
            0,
            864,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            864,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            864,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            864,
            168,
            128
          ]
        }
      ],
      "wag05": [
        {
          "sheet": "expression",
          "crop": [
            0,
            992,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            992,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            992,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            992,
            168,
            128
          ]
        }
      ],
      "wag06": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1120,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1120,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1120,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1120,
            168,
            128
          ]
        }
      ],
      "wag07": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1248,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1248,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1248,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1248,
            168,
            128
          ]
        }
      ],
      "wag08": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1376,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1376,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1376,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1376,
            168,
            128
          ]
        }
      ],
      "wag09": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1504,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1504,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1504,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1504,
            168,
            128
          ]
        }
      ],
      "wag10": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1632,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1632,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1632,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1632,
            168,
            128
          ]
        }
      ],
      "wag11": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1760,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1760,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1760,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1760,
            168,
            128
          ]
        }
      ],
      "wag12": [
        {
          "sheet": "expression",
          "crop": [
            0,
            1888,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            168,
            1888,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            336,
            1888,
            168,
            128
          ]
        },
        {
          "sheet": "expression",
          "crop": [
            504,
            1888,
            168,
            128
          ]
        }
      ],
      "popCrouch": [
        {
          "sheet": "rare",
          "crop": [
            6,
            613,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            150,
            613,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            294,
            613,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            438,
            613,
            132,
            101
          ]
        }
      ],
      "popAir": [
        {
          "sheet": "rare",
          "crop": [
            6,
            718,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            150,
            718,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            294,
            718,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            438,
            718,
            132,
            101
          ]
        }
      ],
      "popLand": [
        {
          "sheet": "rare",
          "crop": [
            6,
            823,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            150,
            823,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            294,
            823,
            132,
            101
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            438,
            823,
            132,
            101
          ]
        }
      ],
      "bellyOut": [
        {
          "sheet": "rare",
          "crop": [
            3,
            928,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            147,
            928,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            291,
            928,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            435,
            928,
            137,
            66
          ]
        }
      ],
      "bellyIn": [
        {
          "sheet": "rare",
          "crop": [
            3,
            998,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            147,
            998,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            291,
            998,
            137,
            66
          ]
        },
        {
          "sheet": "rare",
          "crop": [
            435,
            998,
            137,
            66
          ]
        }
      ],
      "litterSquat": [
        {
          "sheet": "care",
          "crop": [
            13,
            2,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            169,
            2,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            325,
            2,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            481,
            2,
            130,
            108
          ]
        }
      ],
      "litterRelax": [
        {
          "sheet": "care",
          "crop": [
            13,
            114,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            169,
            114,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            325,
            114,
            130,
            108
          ]
        },
        {
          "sheet": "care",
          "crop": [
            481,
            114,
            130,
            108
          ]
        }
      ],
      "nuzzleDown": [
        {
          "sheet": "care",
          "crop": [
            3,
            226,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            159,
            226,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            315,
            226,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            471,
            226,
            150,
            70
          ]
        }
      ],
      "nuzzleUp": [
        {
          "sheet": "care",
          "crop": [
            3,
            300,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            159,
            300,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            315,
            300,
            150,
            70
          ]
        },
        {
          "sheet": "care",
          "crop": [
            471,
            300,
            150,
            70
          ]
        }
      ],
      "wakeRub": [
        {
          "sheet": "care",
          "crop": [
            3,
            374,
            150,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            159,
            374,
            150,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            315,
            374,
            150,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            471,
            374,
            150,
            122
          ]
        }
      ],
      "wakeStretch": [
        {
          "sheet": "care",
          "crop": [
            2,
            500,
            152,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            158,
            500,
            152,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            314,
            500,
            152,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            470,
            500,
            152,
            122
          ]
        }
      ],
      "wakeSit": [
        {
          "sheet": "care",
          "crop": [
            17,
            626,
            122,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            173,
            626,
            122,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            329,
            626,
            122,
            122
          ]
        },
        {
          "sheet": "care",
          "crop": [
            485,
            626,
            122,
            122
          ]
        }
      ],
      "snackHold": [
        {
          "sheet": "feeding",
          "crop": [
            10,
            0,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            166,
            0,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            322,
            0,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            478,
            0,
            136,
            124
          ]
        }
      ],
      "snackBite": [
        {
          "sheet": "feeding",
          "crop": [
            10,
            124,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            166,
            124,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            322,
            124,
            136,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            478,
            124,
            136,
            124
          ]
        }
      ],
      "dishLift": [
        {
          "sheet": "feeding",
          "crop": [
            3,
            248,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            159,
            248,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            315,
            248,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            471,
            248,
            150,
            82
          ]
        }
      ],
      "dishBite": [
        {
          "sheet": "feeding",
          "crop": [
            3,
            330,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            159,
            330,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            315,
            330,
            150,
            82
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            471,
            330,
            150,
            82
          ]
        }
      ],
      "loveClasp": [
        {
          "sheet": "feeding",
          "crop": [
            9,
            412,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            165,
            412,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            321,
            412,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            477,
            412,
            138,
            124
          ]
        }
      ],
      "loveCheeks": [
        {
          "sheet": "feeding",
          "crop": [
            9,
            536,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            165,
            536,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            321,
            536,
            138,
            124
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            477,
            536,
            138,
            124
          ]
        }
      ],
      "dislikeSniff": [
        {
          "sheet": "feeding",
          "crop": [
            3,
            660,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            159,
            660,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            315,
            660,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            471,
            660,
            150,
            120
          ]
        }
      ],
      "dislikePush": [
        {
          "sheet": "feeding",
          "crop": [
            3,
            780,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            159,
            780,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            315,
            780,
            150,
            120
          ]
        },
        {
          "sheet": "feeding",
          "crop": [
            471,
            780,
            150,
            120
          ]
        }
      ],
      "chewGrip": [
        {
          "sheet": "playtime",
          "crop": [
            10,
            0,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            166,
            0,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            322,
            0,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            478,
            0,
            136,
            110
          ]
        }
      ],
      "chewBite": [
        {
          "sheet": "playtime",
          "crop": [
            10,
            110,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            166,
            110,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            322,
            110,
            136,
            110
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            478,
            110,
            136,
            110
          ]
        }
      ],
      "ballPush": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            220,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            220,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            220,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            220,
            150,
            82
          ]
        }
      ],
      "ballLeap": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            302,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            302,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            302,
            150,
            82
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            302,
            150,
            82
          ]
        }
      ],
      "hideCurl": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            384,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            384,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            384,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            384,
            150,
            124
          ]
        }
      ],
      "hideFlick": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            508,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            508,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            508,
            150,
            124
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            508,
            150,
            124
          ]
        }
      ],
      "startleHop": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            632,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            632,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            632,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            632,
            150,
            114
          ]
        }
      ],
      "hideCrouch": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            746,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            746,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            746,
            150,
            114
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            746,
            150,
            114
          ]
        }
      ],
      "peekLow": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            860,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            860,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            860,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            860,
            150,
            92
          ]
        }
      ],
      "peekHigh": [
        {
          "sheet": "playtime",
          "crop": [
            3,
            952,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            159,
            952,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            315,
            952,
            150,
            92
          ]
        },
        {
          "sheet": "playtime",
          "crop": [
            471,
            952,
            150,
            92
          ]
        }
      ]
    },
    "clips": {
      "boggle": {
        "frames": [
          "boggleRest",
          "boggleGrind",
          "bogglePuff",
          "boggleEase",
          "boggleRest",
          "boggleGrind",
          "bogglePuff",
          "boggleEase",
          "boggleRest",
          "boggleGrind",
          "bogglePuff",
          "boggleEase",
          "boggleRest",
          "boggleRest",
          "boggleRest",
          "boggleRest"
        ],
        "ms": 55,
        "mode": "loop",
        "height": 0.94,
        "name": "磨牙鼓眼",
        "code": "A01",
        "rank": "已有"
      },
      "tail_wag": {
        "frames": [
          "wag01",
          "wag02",
          "wag03",
          "wag04",
          "wag05",
          "wag06",
          "wag07",
          "wag08",
          "wag09",
          "wag10",
          "wag11",
          "wag12"
        ],
        "ms": 42,
        "mode": "loop",
        "height": 0.95,
        "name": "开心摇尾",
        "code": "A02",
        "rank": "已有"
      },
      "popcorn": {
        "frames": [
          "popCrouch",
          "popAir",
          "popAir",
          "popLand"
        ],
        "ms": 120,
        "mode": "loop",
        "height": 0.85,
        "name": "爆米花连跳",
        "code": "A03",
        "rank": "已有"
      },
      "belly_sleep": {
        "frames": [
          "bellyOut",
          "bellyIn"
        ],
        "ms": 650,
        "mode": "loop",
        "height": 0.56,
        "name": "仰躺深睡",
        "code": "A04",
        "rank": "已有"
      },
      "hand_feed_snack": {
        "frames": [
          "snackHold",
          "snackBite"
        ],
        "ms": 150,
        "mode": "loop",
        "height": 0.976377953,
        "name": "手捧零食",
        "code": "A05",
        "rank": "已有"
      },
      "hand_feed_dish": {
        "frames": [
          "dishLift",
          "dishBite"
        ],
        "ms": 200,
        "mode": "loop",
        "height": 0.645669291,
        "name": "俯身吃鲜食",
        "code": "A06",
        "rank": "已有"
      },
      "taste_love": {
        "frames": [
          "loveClasp",
          "loveCheeks"
        ],
        "ms": 200,
        "mode": "loop",
        "height": 0.976377953,
        "name": "最爱狂喜",
        "code": "A07",
        "rank": "已有"
      },
      "taste_dislike": {
        "frames": [
          "dislikeSniff",
          "dislikePush"
        ],
        "ms": 450,
        "mode": "once",
        "height": 0.94488189,
        "name": "嗅闻推开",
        "code": "A08",
        "rank": "已有"
      },
      "use_litter": {
        "frames": [
          "litterSquat",
          "litterRelax",
          "litterSquat",
          "litterRelax"
        ],
        "ms": 400,
        "mode": "once",
        "height": 0.850393701,
        "name": "上厕所",
        "code": "A09",
        "rank": "已有"
      },
      "sleep_pet": {
        "frames": [
          "nuzzleDown",
          "nuzzleUp",
          "nuzzleDown"
        ],
        "ms": 450,
        "mode": "once",
        "height": 0.551181102,
        "name": "轻摸睡鼠",
        "code": "A10",
        "rank": "已有"
      },
      "sleep_wake": {
        "frames": [
          "wakeRub",
          "wakeStretch",
          "wakeSit"
        ],
        "ms": 300,
        "mode": "once",
        "height": 0.960629921,
        "name": "轻唤醒",
        "code": "A11",
        "rank": "已有"
      },
      "chew_decoy": {
        "frames": [
          "chewGrip",
          "chewBite"
        ],
        "ms": 160,
        "mode": "loop",
        "height": 0.866141732,
        "name": "啃磨牙玩具",
        "code": "A12",
        "rank": "已有"
      },
      "play_ball": {
        "frames": [
          "ballPush",
          "ballLeap"
        ],
        "ms": 300,
        "mode": "loop",
        "height": 0.645669291,
        "name": "推球玩耍",
        "code": "A13",
        "rank": "已有"
      },
      "peekaboo": {
        "frames": [
          "hideCurl",
          "hideFlick"
        ],
        "ms": 340,
        "mode": "loop",
        "height": 0.976377953,
        "name": "躲猫猫",
        "code": "A14",
        "rank": "已有"
      },
      "flee_hide": {
        "frames": [
          "startleHop",
          "hideCrouch"
        ],
        "ms": 260,
        "mode": "once",
        "height": 0.897637795,
        "name": "受惊躲藏",
        "code": "A15",
        "rank": "已有"
      },
      "peek_out": {
        "frames": [
          "peekLow",
          "peekHigh"
        ],
        "ms": 430,
        "mode": "loop",
        "height": 0.724409449,
        "name": "探头偷看",
        "code": "A16",
        "rank": "已有"
      },
      "snack_beg": {
        "frames": [
          "stand"
        ],
        "ms": 220,
        "mode": "loop",
        "height": 1,
        "name": "闻香求喂",
        "code": "A17",
        "rank": "P1"
      },
      "party_feast": {
        "frames": [
          "hold"
        ],
        "ms": 170,
        "mode": "loop",
        "height": 1,
        "name": "派对围吃",
        "code": "A18",
        "rank": "P1"
      },
      "cook_watch": {
        "frames": [
          "stand"
        ],
        "ms": 320,
        "mode": "loop",
        "height": 1,
        "name": "灶台围观",
        "code": "A19",
        "rank": "可选"
      },
      "bold_explore": {
        "frames": [
          "stand"
        ],
        "ms": 280,
        "mode": "loop",
        "height": 1,
        "name": "大胆探索",
        "code": "A20",
        "rank": "P2"
      },
      "stash_food": {
        "frames": [
          "hold"
        ],
        "ms": 240,
        "mode": "loop",
        "height": 1,
        "name": "偷偷藏粮",
        "code": "A21",
        "rank": "P2"
      },
      "bowl_knock": {
        "frames": [
          "stand"
        ],
        "ms": 180,
        "mode": "loop",
        "height": 1,
        "name": "敲盆催粮",
        "code": "A22",
        "rank": "P2"
      },
      "follow_tap": {
        "frames": [
          "happy"
        ],
        "ms": 260,
        "mode": "loop",
        "height": 1,
        "name": "凑近求摸",
        "code": "A23",
        "rank": "P2"
      },
      "social_groom": {
        "frames": [
          "stand"
        ],
        "ms": 240,
        "mode": "loop",
        "height": 1,
        "name": "理毛发起",
        "code": "A24a",
        "rank": "P2"
      },
      "social_groom_receive": {
        "frames": [
          "stand"
        ],
        "ms": 240,
        "mode": "loop",
        "height": 1,
        "name": "理毛接收",
        "code": "A24b",
        "rank": "P2"
      },
      "cuddle_pile": {
        "frames": [
          "sleep"
        ],
        "ms": 650,
        "mode": "loop",
        "height": 0.472440945,
        "name": "贴贴鼠球",
        "code": "A25",
        "rank": "P2"
      },
      "high_perch": {
        "frames": [
          "stand"
        ],
        "ms": 500,
        "mode": "loop",
        "height": 1,
        "name": "高处巡视",
        "code": "A26",
        "rank": "P2"
      },
      "walk": {
        "frames": [
          "walk"
        ],
        "ms": 140,
        "mode": "loop",
        "height": 0.55,
        "name": "四足行走",
        "code": "B01",
        "rank": "建议"
      },
      "run": {
        "frames": [
          "walk"
        ],
        "ms": 90,
        "mode": "loop",
        "height": 0.55,
        "name": "小跑",
        "code": "B02",
        "rank": "建议"
      },
      "drink": {
        "frames": [
          "walk"
        ],
        "ms": 150,
        "mode": "loop",
        "height": 0.58,
        "name": "盆边喝水",
        "code": "B03",
        "rank": "建议"
      },
      "eat": {
        "frames": [
          "hold"
        ],
        "ms": 140,
        "mode": "loop",
        "height": 1,
        "name": "盆边吃粮",
        "code": "B04",
        "rank": "建议"
      },
      "stand": {
        "frames": [
          "stand"
        ],
        "ms": 500,
        "mode": "loop",
        "height": 1,
        "name": "待机眨眼",
        "code": "B05",
        "rank": "建议"
      },
      "happy": {
        "frames": [
          "happy"
        ],
        "ms": 250,
        "mode": "loop",
        "height": 1,
        "name": "摸摸满足",
        "code": "C01",
        "rank": "已有"
      },
      "jump": {
        "frames": [
          "walk"
        ],
        "ms": 200,
        "mode": "loop",
        "height": 0.55,
        "name": "家具跳跃",
        "code": "C02",
        "rank": "已有"
      },
      "lick": {
        "frames": [
          "lick"
        ],
        "ms": 200,
        "mode": "loop",
        "height": 0.9,
        "name": "舔爪",
        "code": "C03",
        "rank": "已有"
      },
      "wash": {
        "frames": [
          "wash"
        ],
        "ms": 200,
        "mode": "loop",
        "height": 0.9,
        "name": "洗脸",
        "code": "C04",
        "rank": "已有"
      },
      "lie": {
        "frames": [
          "lie"
        ],
        "ms": 500,
        "mode": "loop",
        "height": 0.551181102,
        "name": "趴卧",
        "code": "C05",
        "rank": "已有"
      },
      "sleep": {
        "frames": [
          "sleep"
        ],
        "ms": 500,
        "mode": "loop",
        "height": 0.472440945,
        "name": "趴睡",
        "code": "C06",
        "rank": "已有"
      }
    },
    "icons": [
      {
        "sheet": "items",
        "crop": [
          0,
          0,
          335,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          335,
          0,
          289,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          624,
          0,
          300,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          924,
          0,
          324,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          0,
          312,
          335,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          335,
          312,
          289,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          624,
          312,
          300,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          924,
          312,
          324,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          0,
          624,
          335,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          335,
          624,
          289,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          624,
          624,
          300,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          924,
          624,
          324,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          0,
          936,
          335,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          335,
          936,
          289,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          624,
          936,
          300,
          312
        ]
      },
      {
        "sheet": "items",
        "crop": [
          924,
          936,
          324,
          312
        ]
      }
    ],
    "food": {
      "cornPuff": {
        "sheet": "treats",
        "crop": [
          0,
          0,
          416,
          416
        ]
      },
      "carrotCrisp": {
        "sheet": "treats",
        "crop": [
          416,
          0,
          416,
          416
        ]
      },
      "tofuCube": {
        "sheet": "treats",
        "crop": [
          832,
          0,
          416,
          416
        ]
      },
      "blueberryFreeze": {
        "sheet": "treats",
        "crop": [
          0,
          416,
          416,
          416
        ]
      },
      "pumpkinTart": {
        "sheet": "treats",
        "crop": [
          416,
          416,
          416,
          416
        ]
      }
    }
  },
  "touch": {
    "normal": {
      "id": "normal",
      "name": "普通抚摸",
      "love": 8,
      "bond": 3
    },
    "sleep": {
      "id": "sleep",
      "name": "睡眠轻摸",
      "love": 4,
      "bond": 2
    },
    "wake": {
      "id": "wake",
      "name": "叫醒",
      "love": 2,
      "bond": 1
    },
    "pair": {
      "id": "pair",
      "name": "首次摸贴贴睡的伙伴",
      "love": 5,
      "bond": 3
    },
    "chew": {
      "id": "chew",
      "name": "夸奖磨牙",
      "love": 3,
      "bond": 2
    },
    "peek": {
      "id": "peek",
      "name": "找到躲猫猫的鼠鼠",
      "love": 6,
      "bond": 5
    },
    "hide": {
      "id": "hide",
      "name": "安抚躲藏的鼠鼠",
      "love": 10,
      "bond": 5
    }
  },
  "tasteTitles": [
    {
      "order": 1,
      "name": "干饭小黑洞",
      "likes": 0,
      "favorites": 0,
      "dislikes": 0,
      "maxDislikes": 0
    },
    {
      "order": 2,
      "name": "干饭小黑洞",
      "likes": 14,
      "favorites": 0,
      "dislikes": 0
    },
    {
      "order": 3,
      "name": "傲娇美食家",
      "likes": 0,
      "favorites": 2,
      "dislikes": 9
    },
    {
      "order": 4,
      "name": "专情挑嘴鼠",
      "likes": 0,
      "favorites": 0,
      "dislikes": 8
    },
    {
      "order": 5,
      "name": "快乐小馋猫",
      "likes": 11,
      "favorites": 0,
      "dislikes": 0
    },
    {
      "order": 6,
      "name": "随性小食客",
      "likes": 0,
      "favorites": 0,
      "dislikes": 0
    }
  ],
  "appetiteAdjustments": [
    {
      "id": "foodieA",
      "traits": [
        "affectionate",
        "brave"
      ],
      "appetite": "foodie",
      "delta": 0.06,
      "floor": 0
    },
    {
      "id": "foodieB",
      "traits": [
        "timid",
        "smart"
      ],
      "appetite": "foodie",
      "delta": -0.06,
      "floor": 0.08
    },
    {
      "id": "pickyA",
      "traits": [
        "affectionate",
        "brave"
      ],
      "appetite": "picky",
      "delta": -0.04,
      "floor": 0.05
    },
    {
      "id": "pickyB",
      "traits": [
        "timid",
        "smart"
      ],
      "appetite": "picky",
      "delta": 0.04,
      "floor": 0
    },
    {
      "id": "gourmetA",
      "traits": [
        "affectionate",
        "brave"
      ],
      "appetite": "gourmet",
      "delta": -0.02,
      "floor": 0.04
    },
    {
      "id": "gourmetB",
      "traits": [
        "timid",
        "smart"
      ],
      "appetite": "gourmet",
      "delta": 0.02,
      "floor": 0
    }
  ],
  "actions": {
    "id": "home",
    "idleActions": [
      "groom",
      "nap",
      "sniff",
      "groom",
      "stand",
      "nap",
      "sniff"
    ],
    "awakeIdleActions": [
      "groom",
      "sniff",
      "groom",
      "stand",
      "sniff"
    ],
    "feedRare": [
      "boggle",
      "tail_wag",
      "popcorn"
    ]
  },
  "recipeClues": {
    "egg": "带壳的金黄小太阳",
    "lettuce": "脆生生的绿叶",
    "sweetPotato": "烤出蜜的薯块",
    "broccoli": "翠绿的小树",
    "corn": "一粒粒甜金豆",
    "chicken": "白嫩的禽肉",
    "cheese": "会拉丝的奶香方块",
    "oatFlour": "磨成粉的麦子"
  },
  "tasteLines": {
    "favorite": {
      "id": "favorite",
      "snack": "天呐是最爱的{食物}💖",
      "dish": "太好吃啦！人间美味💖"
    },
    "like": {
      "id": "like",
      "snack": "好好吃！嚼嚼嚼💛",
      "dish": "真香呀，大口干饭💛"
    },
    "neutral": {
      "id": "neutral",
      "snack": "谢谢主人～嚼嚼",
      "dish": "嗯，味道还不错～"
    },
    "dislike": {
      "id": "dislike",
      "snack": "这个味道怪怪的，我不要吃啦…",
      "dish": "这个味道怪怪的，我不要吃啦…"
    }
  },
  "themes": {
    "blossom": {
      "id": "blossom",
      "name": "春樱来信",
      "price": 180,
      "wall": "#f69cba44",
      "rug": [
        "#f4c5c8",
        "#b57c8a",
        "#be7287"
      ],
      "accent": "#fff1e9"
    },
    "maple": {
      "id": "maple",
      "name": "枫糖午后",
      "price": 260,
      "wall": "#eda24355",
      "rug": [
        "#eeba80",
        "#af694a",
        "#a96244"
      ],
      "accent": "#b65333"
    },
    "frost": {
      "id": "frost",
      "name": "初雪星夜",
      "price": 360,
      "wall": "#80a3e565",
      "rug": [
        "#acccdc",
        "#6986ac",
        "#637a99"
      ],
      "accent": "#ffffff"
    }
  },
  "interactions": {
    "recordConsole": {
      "id": "recordConsole",
      "seconds": 300,
      "effect": "love",
      "amount": 3,
      "hint": "轻点转动黑胶，同房鼠鼠心情 +3",
      "message": "跟着节拍摇一摇 · 心情 +3"
    },
    "miniFridge": {
      "id": "miniFridge",
      "seconds": 900,
      "effect": "ingredient",
      "amount": 1,
      "hint": "轻点取出新鲜食材 ×1",
      "message": "打开保鲜格 · {食物} +1"
    },
    "teaTrolley": {
      "id": "teaTrolley",
      "seconds": 600,
      "effect": "snack",
      "amount": 1,
      "pool": [
        "sunflower",
        "oats"
      ],
      "hint": "轻点开茶会，领零食吸引鼠鼠",
      "message": "下午茶时间 · {食物} +1"
    },
    "lamp": {
      "id": "lamp",
      "seconds": 300,
      "effect": "energy",
      "amount": 8,
      "hint": "轻点洒下星光，同房鼠鼠精力 +8",
      "message": "星光小憩 · 精力 +8"
    }
  },
  "zones": [
    {
      "key": "play",
      "name": "游戏角",
      "anchor": "cardboardBox",
      "tag": "toy",
      "radius": 135,
      "friendBonus": 0,
      "hint": "把球和纸箱窝摆在一起",
      "effect": "更爱玩球、躲猫猫"
    },
    {
      "key": "sleep",
      "name": "安睡角",
      "anchor": "lamp",
      "tag": "rest",
      "radius": 135,
      "friendBonus": 0,
      "hint": "把小花夜灯放在睡处旁",
      "effect": "更爱在灯下睡，容易贴贴"
    },
    {
      "key": "meal",
      "name": "聚餐角",
      "anchor": "foodBowl",
      "bowl": "water",
      "radius": 135,
      "friendBonus": 1,
      "hint": "把食盆和水盆摆在一起",
      "effect": "更爱理毛，同餐亲密度 +1"
    }
  ],
  "secrets": {
    "id": "home",
    "materials": [
      "棉花",
      "碎纸",
      "小毛毯",
      "旧衣服",
      "柔软垫材"
    ],
    "hidingPlaces": [
      "basket",
      "stool",
      "tea",
      "bookcase",
      "nightstand"
    ],
    "basket": {
      "x": 325,
      "depth": 0.82
    },
    "habits": {
      "feed": "会回到老地方等你喂饭",
      "sleep": "最爱在熟悉的小窝睡觉",
      "ball": "睡醒就想找球玩",
      "stash": "习惯存下几口夜宵",
      "explore": "喜欢独自去探险",
      "follow": "喜欢跟着你的指尖跑",
      "shy": "见到陌生家具会先躲起来"
    },
    "incidents": {
      "cushion": "把抱枕推歪了",
      "tissue": "把纸巾撕了一地",
      "bag": "把零食袋拖到了角落",
      "ball": "把球推进了沙发底下",
      "squat": "偷偷占了伙伴的小窝"
    }
  },
  "accessories": {
    "none": "不佩戴",
    "bow": "蝴蝶结",
    "scarf": "小围巾",
    "crown": "小皇冠"
  },
  "achievements": [
    {
      "id": "rooms",
      "name": "温馨小家",
      "hint": "解锁全部房间",
      "icon": 4
    },
    {
      "id": "snacks",
      "name": "零食鉴赏家",
      "hint": "尝遍所有零食",
      "icon": 12
    },
    {
      "id": "kitchen",
      "name": "厨房小能手",
      "hint": "研发全部招牌菜系",
      "icon": 0
    },
    {
      "id": "rare",
      "name": "鼠鼠观察员",
      "hint": "发现全部稀有行为",
      "icon": 7
    }
  ]
}

if (typeof module !== 'undefined') module.exports = GAME_DATA

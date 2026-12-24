(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FancyRatTheme = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const COLORS = {
    trunk: '#A5754F',
    wallCream: '#FDF4DF',
    wallTop: '#F3E3C2',
    wallSide: '#EAD4B0',
    wallMint: '#B8D9A8',
    wallMintDark: '#99BF88',
    wallCoral: '#EA9D82',
    floorTileA: '#F5F4E2',
    floorTileB: '#E2EDE1',
    floorWood: '#D8A677',
    floorWoodLine: '#C6905E',
    floorLocked: '#B9B5AC',
    floorLockedDark: '#9F9B92',
    wallLocked: '#D6D1C6',
    rugBg: '#C6E4E2',
    rugStripe: '#EFF8F7',
    ink: '#5A4032',
    uiCream: '#FFF8E8',
    uiBorder: '#5A4032',
    accentYellow: '#F8CE5E',
    accentOrange: '#F59B42',
    accentMint: '#8DD6B0',
    accentCoral: '#EF6F78',
    toastBg: 'rgba(74, 57, 44, 0.80)'
  };

  const ATMOSPHERES = {
    day: {
      id: 'day',
      label: '暖阳日间',
      overlay: 'rgba(255, 245, 215, 0.0)',
      lampGlow: false
    },
    dusk: {
      id: 'dusk',
      label: '蜜桃黄昏',
      overlay: 'rgba(242, 146, 92, 0.16)',
      lampGlow: true
    },
    night: {
      id: 'night',
      label: '静谧夜晚',
      overlay: 'rgba(54, 72, 128, 0.32)',
      lampGlow: true
    }
  };

  const RAT_TEMPLATES = [
    {
      id: 'naitang',
      name: '奶糖',
      personality: '胆小',
      personalityTag: '胆小 · 爱钻纸筒',
      favoriteFurniture: 'paper_tube',
      bodyColor: '#FFFDF7',
      bellyColor: '#FFF6EB',
      earInner: '#F9C0C8',
      cheekColor: '#F9B3BE',
      patchColor: null,
      tailColor: '#F7B7C2',
      recruitCost: 0,
      clue: '初始领养的小伙伴',
      story: '从快递纸盒里探出粉色小鼻尖，最喜欢躲进纸筒里偷偷观察你。'
    },
    {
      id: 'meiqiu',
      name: '煤球',
      personality: '勇敢',
      personalityTag: '勇敢 · 爱爬木桥',
      favoriteFurniture: 'wood_bridge',
      bodyColor: '#4B4443',
      bellyColor: '#635B59',
      earInner: '#C9959A',
      cheekColor: '#E89BA5',
      patchColor: null,
      tailColor: '#B8898E',
      recruitCost: 180,
      clue: '放置磨牙木或木桥后更容易吸引煤球来访',
      story: '黑亮豆豆眼总闪着好奇高光，最爱爬上最高点俯瞰整间小屋。'
    },
    {
      id: 'jindou',
      name: '金豆',
      personality: '贪吃',
      personalityTag: '贪吃 · 产便能手',
      favoriteFurniture: 'food_bowl',
      bodyColor: '#EFC678',
      bellyColor: '#FBE6B8',
      earInner: '#F6B4B8',
      cheekColor: '#F49EA8',
      patchColor: '#DCA751',
      tailColor: '#EBB0B4',
      recruitCost: 220,
      clue: '连续喂食 3 次即可解锁金豆来访线索',
      story: '圆滚滚的奶油金肚皮藏不住食欲，吃饱后开心便便产量格外高。'
    },
    {
      id: 'xianluo',
      name: '暹罗',
      personality: '聪明',
      personalityTag: '聪明 · 爱藏坚果',
      favoriteFurniture: 'storage_box',
      bodyColor: '#F5E9D6',
      bellyColor: '#FFF7EA',
      earInner: '#B89B8B',
      cheekColor: '#E8A8AE',
      patchColor: '#6B5246',
      tailColor: '#7C6154',
      recruitCost: 280,
      clue: '夜晚时段探索小屋时容易发现它的藏食线索',
      story: '脸颊和尾端自带重点深咖色，总能找到房间里最隐蔽的藏坚果角落。'
    },
    {
      id: 'bandian',
      name: '斑点',
      personality: '社交',
      personalityTag: '社交 · 爱贴贴合窝',
      favoriteFurniture: 'cozy_nest',
      bodyColor: '#FFFDF8',
      bellyColor: '#FFF8F0',
      earInner: '#F6BAC2',
      cheekColor: '#F5A5B0',
      patchColor: '#9D7B63',
      tailColor: '#F2B2BC',
      recruitCost: 340,
      clue: '小屋内拥有 2 只以上鼠鼠时主动前来贴贴',
      story: '背上有不规则奶茶斑纹，见到同伴就想钻进同一个小窝打呼噜。'
    },
    {
      id: 'naigai',
      name: '奶盖',
      personality: '爱干净',
      personalityTag: '爱干净 · 浴沙达人',
      favoriteFurniture: 'sand_bath',
      bodyColor: '#D6D9DF',
      bellyColor: '#EEF0F4',
      earInner: '#F4BCC4',
      cheekColor: '#F4A9B4',
      patchColor: '#AEB4BE',
      tailColor: '#EAB5BD',
      recruitCost: 420,
      clue: '放置浴沙盆并完成清洁后吸引爱干净的奶盖',
      story: '银灰色毛发永远蓬松顺滑，每天必去浴沙盆打滚才肯睡觉。'
    }
  ];

  const FURNITURE_CATALOG = [
    {
      id: 'food_bowl',
      footprint: { width: 2, height: 2 },
      name: '奶油食盆',
      category: '照料',
      price: 40,
      rateBonus: 18,
      safeScore: 0,
      desc: '装满谷物与葵花籽，提升饱食度与产出效率'
    },
    {
      id: 'water_bottle',
      footprint: { width: 2, height: 2 },
      name: '滚珠水壶',
      category: '照料',
      price: 45,
      rateBonus: 16,
      safeScore: 1,
      desc: '挂式清凉滚珠水壶，稳定补充饮水度'
    },
    {
      id: 'cozy_nest',
      footprint: { width: 2, height: 2 },
      name: '抹茶小被窝',
      category: '生活',
      price: 60,
      rateBonus: 22,
      safeScore: 0,
      desc: '软绵绵的星星棉被窝，鼠鼠午睡与恢复健康的最爱'
    },
    {
      id: 'paper_tube',
      footprint: { width: 2, height: 1 },
      name: '牛皮纸筒',
      category: '玩乐',
      price: 55,
      rateBonus: 20,
      safeScore: 0,
      desc: '胆小鼠的安全小隧道，放风时最爱钻进去偷看'
    },
    {
      id: 'wheel_basic',
      footprint: { width: 2, height: 2 },
      name: '静音大跑轮',
      category: '玩乐',
      price: 90,
      rateBonus: 38,
      safeScore: 0,
      desc: '跑起来咔哒咔哒超解压，显著降低贪玩度并提升产率'
    },
    {
      id: 'wood_bridge',
      footprint: { width: 2, height: 2 },
      name: '拱形原木桥',
      category: '玩乐',
      price: 85,
      rateBonus: 30,
      safeScore: 1,
      desc: '胆小鼠躲桥底、勇敢鼠爬桥顶、聪明鼠桥边藏坚果'
    },
    {
      id: 'sand_bath',
      footprint: { width: 2, height: 2 },
      name: '云朵浴沙盆',
      category: '生活',
      price: 95,
      rateBonus: 32,
      safeScore: 1,
      desc: '细软香香浴沙，提升健康度并解锁爱干净行为'
    },
    {
      id: 'chew_wood',
      footprint: { width: 2, height: 1 },
      name: '苹果磨牙木',
      category: '安全',
      price: 70,
      rateBonus: 24,
      safeScore: 1,
      desc: '安全放风必备设施，防止鼠鼠放风时啃坏桌角'
    },
    {
      id: 'storage_box',
      footprint: { width: 2, height: 2 },
      name: '坚果储藏箱',
      category: '装饰',
      price: 110,
      rateBonus: 42,
      safeScore: 1,
      desc: '散发坚果香气的木箱，储藏室核心收纳与藏食互动点'
    }
  ];

  const QUEST_CHAIN = [
    {
      id: 'q_care_1',
      title: '照料奶糖',
      type: 'care',
      target: 2,
      rewardPoop: 90,
      rewardExp: 45
    },
    {
      id: 'q_roam_1',
      title: '带鼠鼠放风',
      type: 'mode_roam',
      target: 1,
      rewardPoop: 110,
      rewardExp: 55
    },
    {
      id: 'q_buy_1',
      title: '摆放新家具',
      type: 'buy_furniture',
      target: 1,
      rewardPoop: 140,
      rewardExp: 65
    },
    {
      id: 'q_unlock_wheel',
      title: '解锁跑轮房',
      type: 'unlock_room',
      target: 1,
      rewardPoop: 220,
      rewardExp: 90
    },
    {
      id: 'q_recruit_1',
      title: '领养新伙伴',
      type: 'recruit_rat',
      target: 1,
      rewardPoop: 260,
      rewardExp: 110
    }
  ];

  const CODEX_BEHAVIORS = [
    { id: 'bh_eat', title: '双手捧粮咔嚓吃', ratName: '通用', hint: '在奶油食盆附近喂食时发现' },
    { id: 'bh_tube', title: '纸筒里探头偷看', ratName: '奶糖', hint: '放风模式下靠近牛皮纸筒触发' },
    { id: 'bh_wheel', title: '风火轮夜跑冲刺', ratName: '通用', hint: '摆放静音大跑轮后运动触发' },
    { id: 'bh_poop', title: '亮晶晶开心便便', ratName: '金豆', hint: '点击场景中出现的开心便便气泡' },
    { id: 'bh_sleep', title: '抹茶被窝打呼噜', ratName: '通用', hint: '饱食与饮水充足时在被窝打盹' },
    { id: 'bh_bridge', title: '木桥探险与藏食', ratName: '煤球/暹罗', hint: '摆放拱形原木桥并在放风中观察' }
  ];

  return {
    COLORS,
    ATMOSPHERES,
    RAT_TEMPLATES,
    FURNITURE_CATALOG,
    QUEST_CHAIN,
    CODEX_BEHAVIORS
  };
}));

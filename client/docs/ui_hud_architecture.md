# 《养鼠鼠》竖屏五区 HUD 客户端架构说明

> 对应文档：《养鼠鼠_美术文档_v0.1.docx》第 6 章、《养鼠鼠_开发文档_v0.2.docx》第 5.2 节。
> 代码位置：`client/assets/scripts/ui/`。
> 范围：仅客户端 UI 表现层与布局适配；不包含玩法结算、服务端权威状态或真实美术贴图。

## 1. 设计基准与引擎设置

| 项目 | 约定 |
| --- | --- |
| 引擎 | Cocos Creator 3.8 + TypeScript |
| 设计分辨率 | 750 × 1334，`ResolutionPolicy.FIXED_WIDTH`（按宽适配） |
| 实际设计高度 | `designHeight = screenHeight × (750 / screenWidth)`，随屏幕比例变化 |
| 坐标系 | 计算层采用「左上角原点、x 向右、y 向下」的设计单位；落到 Cocos 时统一转为 `anchor=(0,1)`、`position=(x, -y)` |
| 根节点 | `Canvas/ui_hud_root`（挂 `HudRoot`），锚点 `(0,1)`，位于可见区域左上角 `(-visibleWidth/2, visibleHeight/2)` |
| 安全区来源 | 微信 `wx.getWindowInfo()` + `wx.getMenuButtonBoundingClientRect()`，逻辑像素 |

`HudRoot.adaptToScreen()` 是唯一的布局入口：读取屏幕指标 → `computeHudLayout()` → 分发到六个分区组件；`start()`、`canvas-resize`、`rebindHierarchy()` 都会触发它。布局不依赖具体美术资源，仅计算并写入每个节点的 `UITransform` 尺寸、锚点与位置。

## 2. UI 层级图（程序化装配结构）

`HudSceneAssembler.assembleHudHierarchy(canvasNode)` 生成以下结构，可在无美术资源时用于开发期预览；正式 .prefab 建议沿用同样的节点名与层级，在 Inspector 里绑定各组件属性即可。

```text
Canvas
└── ui_hud_root                                  [HudRoot]  anchor(0,1)，贴可见区左上
    ├── ui_hud_top_status                        [TopStatusBar] 顶部状态栏容器
    │   ├── ui_hud_level_badge                    圆形小屋等级星章 + lbl_level
    │   ├── ui_hud_currency_pill                  开心便便胶囊 + lbl_happy_poop
    │   ├── btn_currency_plus                     + 按钮热区(88×88)
    │   ├── ui_hud_rate_pill                      实时产率胶囊 + lbl_rate
    │   ├── ui_hud_rat_capacity_pill              鼠鼠容量胶囊 + lbl_rats
    │   ├── ui_hud_facility_pill                  设施/放风状态胶囊 + lbl_facility
    │   ├── ui_hud_secondary_pill                 坚果零食胶囊 + lbl_nut_token
    │   ├── btn_secondary_plus                    + 按钮热区(88×88)
    │   └── btn_settings                         设置热区(88×88) + ui_settings_red_dot
    ├── ui_hud_live_feed                         [LiveFeedBanner] 左上轻播报容器
    │   ├── ui_toast_row_0                        提示条 1 + lbl_toast_0
    │   └── ui_toast_row_1                        提示条 2 + lbl_toast_1
    ├── ui_hud_right_drawer                      [RightDrawerTray] 右侧可折叠托盘容器
    │   ├── ui_drawer_expanded                    展开态
    │   │   ├── ui_drawer_header                    鼠鼠头饰标题区("奖励中心")
    │   │   ├── ui_drawer_entry_0..3                竖排入口 + lbl_drawer_entry_i + 红点
    │   │   └── ui_drawer_collapse_btn              底部收起热区(88×88)
    │   └── ui_drawer_collapsed                   收起态页签(64×112 可视，88×112 热区)
    ├── ui_hud_goal_bar                          [GoalTrackerBar] 左下目标追踪条
    │   ├── ui_goal_icon                          便签图标
    │   ├── lbl_goal_title                        当前目标文本
    │   ├── lbl_goal_progress                     进度(2/3 或 可领取)
    │   ├── ui_goal_progress_fill                 进度填充条
    │   ├── ui_goal_claim_badge                   可领取角标
    │   └── btn_goal_hit_area                     88 高点击热区
    ├── ui_hud_bottom_nav                        [BottomNavBar] 底部左侧四入口
    │   ├── ui_nav_shop / ui_nav_codex / ui_nav_rats / ui_nav_decor
    │   │   └── lbl_nav_* + ui_nav_*_dot          标签（≥26 设计字号）+ 红点
    └── ui_hud_primary_fab                       [PrimaryFabButton] 右下核心大圆钮(148×148)
        └── ui_fab_visual                         圆形表盘视觉根节点 + lbl_fab_mode
```

## 3. 五区几何规范（750 宽设计单位）

设左右屏边距 `marginX = 20`，右边界 `rightEdge = designWidth - 20`。

### 3.1 顶部状态栏 `ui_hud_top_status`

先计算顶部起点：

```text
scale = designWidth / screenWidth
capsuleBottomDesign = capsule ? capsule.bottom × scale : 0
topY = max(safeTopDesign, capsule ? capsuleBottomDesign + 8 : 0) + 10
```

顶部状态栏 `topBar = { x: 20, y: topY, w: designWidth - 40, h: 96 }`，所有子槽位相对 `topBar` 左上角定位：

| 槽位 | 相对 topBar x | 相对 y | w × h | 说明 |
| --- | ---: | ---: | --- | --- |
| badge | 0 | 0 | 96 × 96 | 圆形小屋等级星章，含环形进度 |
| currencyPill | 108 | 0 | 228 × 48 | 开心便便总量 + 橙色加号 |
| ratePill | 108 | 54 | 200 × 40 | 实时产出速率（如 `2.06K/时`） |
| statusPillTop | 346 | 2 | 112 × 44 | 鼠鼠容量（`2/6`） |
| statusPillBottom | 346 | 52 | 112 × 40 | 设施/放风状态（`1/1`） |
| secondaryPill | 466 | 2 | 148 × 44 | 坚果零食 + 加号 |
| settingsHit | 622 | 4 | 88 × 88 | 设置热区；可视齿轮 56×56 居中 |
| currencyPlusHit | 248 | -20 | 88 × 88 | 加号热区贴 pill 右边界、垂直居中，向上下外扩超出 48 高胶囊 |
| secondaryPlusHit | 526 | -20 | 88 × 88 | 次级货币加号热区，规则同上 |

同行槽位之间保持 8–10 设计单位间距，校验器会断言任意两个槽位矩形不重叠。

### 3.2 左上动态播报 `ui_hud_live_feed`

- 起点：`x = 20`，`y = topBar.bottom + 12`；容器 `330 × 120`（两行 `56 + 8 + 56`）。
- 最多同屏 2 条；第 3 条到来时顶掉最早一条；每条 `5s` 后按 `id` 过期（默认 `HUD_METRICS.liveFeedDurationSec`）。
- 每条为半透明深棕圆角胶囊 `#4A392C`（约 80% 不透明度），带小喇叭/状态图标；点击触发 `onToastTap(item)`，由控制器把镜头聚焦到对应鼠鼠/家具/房间。

### 3.3 右侧可折叠托盘 `ui_hud_right_drawer`

- 展开态：`x = rightEdge - 88 = designWidth - 108`，`y = topBar.bottom + 20`，宽 `88`。
- 垂直组成：header `92` + N 个入口（每个 `88×88`，间距 `6`）+ footer 收起热区 `88`。默认 `N = 4`，全高 `550`。
- 收起态：可视页签 `64×112` 贴右边缘（相对展开原点 `x = +24`），热区 `88×112`。
- 超过 `goalBar.y - 12` 可用高度时 `scrollable = true`，展开高度截断为视口高度，入口列表改由 ScrollView 承载；收起热区移到顶部。
- 折叠偏好只存客户端本地；不触发服务器请求。折叠动效 `0.22s`（`backOut` 图标回弹 + 透明度淡入）。

### 3.4 左下目标追踪条 `ui_hud_goal_bar`

先计算底部：

```text
bottomInset = max(safeBottomDesign, 8) + 12
navBottom   = designHeight - bottomInset
navY        = navBottom - 96
```

- 目标条可视：`x = 20`，`y = navY - 12 - 64`，`340×64`。
- 点击热区：`340×88`，以可视条垂直居中（上下各外扩 12）。
- 固定展示 1 条优先任务；`claimable = true` 时进度文字变为「可领取」并点亮角标，点击触发 `onGoalTap` 提交 `quest/claim` 意图。

### 3.5 底部导航与右下主圆钮

| 节点 | x | y | w × h | 规则 |
| --- | --- | --- | --- | --- |
| bottomNav 容器 | 20 | navY | 710 × 96 | 贴底部安全区上方 12 |
| nav 商店 | 0 | 0 | 96 × 96 | 相对容器；四个入口间距 12 |
| nav 图鉴 | 108 | 0 | 96 × 96 | |
| nav 鼠鼠 | 216 | 0 | 96 × 96 | |
| nav 装修 | 324 | 0 | 96 × 96 | |
| primaryFab | `designWidth - 24 - 148` | `navBottom - 148` | 148 × 148 | 底边与导航底边齐平，上凸 52；`x≈578`，与导航列（右边界 440）无重叠 |

主圆钮默认绑定「关笼 → 普通放风 → 安全放风」循环切换（`PrimaryFabButton.cycleMode()`），按压缩放 `0.94 → 1.0` 回弹；若产品确认改为「快捷照料」，只需替换 `onFabTap` 行为与表盘贴图，不动布局。真实联调时应由 `events.onFabTap` 发 `rat/changeMode` 意图、以服务端确认结果再调 `setFabMode()`，`cycleMode()` 仅作为无控制器时的开发预览。

### 3.6 中部无遮挡核心视口

- `coreViewport` 垂直区间：`[topBar.bottom, navY]`，宽度 710（左右各留 20）。
- 占比 `coreViewportRatio = (navY - topBar.bottom) / designHeight`，硬规则 **≥ 70%**。
- 左下目标条与右下主圆钮仅占下方两角（目标条宽 340、圆钮宽 148，中间留有 218 宽的空档），右侧展开托盘可一键收起，折叠后仅留 `64×112` 页签。

## 4. 适配算法与实测结果

纯函数入口：`computeHudLayout(input, options)`；校验入口：`validateHudLayout(snapshot)`。两者无引擎依赖，可在 Node 单测或 CI 直接调用。微信环境采集见 `collectWechatHudScreenInput()`：

- `safeArea.top` → 顶部安全内边距；
- `safeArea.bottom` → 底部内边距取 `screenHeight - safeArea.bottom`；
- `safeArea.left` → 左内边距；`safeArea.right` → 右内边距取 `screenWidth - safeArea.right`；
- 胶囊矩形非法（`bottom <= top`）时按无胶囊处理。

已执行的多机型校验（抽屉展开/收起两种状态全部通过）：

| 场景 | 逻辑尺寸 | 设计高度 | topY | 无遮挡视口占比 | 最小触控边 | 抽屉滚动 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| iPhone SE 16:9 + 胶囊 | 375×667 | 1334.0 | 130.0 | 74.4% | 88 | 否 |
| iPhone X 刘海屏 | 375×812 | 1624.0 | 178.0 | 72.3% | 88 | 否 |
| 超长屏 19.5:9 | 393×852 | 1626.0 | 176.4 | 72.6% | 88 | 否 |
| 长屏 20:9 | 360×800 | 1666.7 | 163.8 | 74.9% | 88 | 否 |
| 平板竖屏 | 768×1024 | 1000.0 | 64.9 | 72.3% | 88 | 否 |
| 16:9 无胶囊兜底 | 375×667 | 1334.0 | 50.0 | 80.4% | 88 | 否 |

触控最小边 88 设计单位 = 375pt 宽设备上的 44 逻辑像素。校验覆盖：设置按钮、两个加号热区、目标条热区、四个底部入口、主圆钮、抽屉收起/展开热区、所有抽屉入口。若未来超宽/近方形窗口导致 `topBar` 与底部冲突或占比不足 70%，`validateHudLayout()` 会返回明确问题列表，`HudRoot.logLayoutWarnings` 开启时打印 `console.warn`。

## 5. 数据绑定与事件契约

`HudRoot` 只做表现层，不持有权威数值。控制器层（待接入）负责：

1. 把服务端快照映射为 `TopStatusModel`、`GoalTrackerModel`，调用 `updateTopStatus()` / `setGoal()`。
2. 把服务端确认的行为事件映射成 `LiveFeedItem` 交给 `pushToast()`；点击后收到 `onToastTap(item)` 再请求镜头聚焦。
3. 处理 `HudRootEvents` 回调并发起带 `requestId`、`expectedRevision` 的写请求；成功后再刷新数据与红点。

| 事件（`hud.events.*`） | 触发来源 | 推荐对接接口 |
| --- | --- | --- |
| `onCurrencyPlusTap` | 开心便便「+」 | 商城/礼包入口或激励视频入口（按策划口径） |
| `onSecondaryPlusTap` | 坚果零食「+」 | 结算奖励中心或小额礼包 |
| `onSettingsTap` | 设置齿轮 | 打开设置弹窗（音效/静音/隐私） |
| `onToastTap(item)` | 点击左上提示条 | 镜头平滑聚焦 `item.targetType/targetId` |
| `onDrawerEntryTap(index)` | 右侧托盘入口 | 对应 `offlineReport / dailyQuests / checkIn / behaviorCodex` 页面 |
| `onDrawerToggle(expanded)` | 收起/展开托盘 | 仅记录本地偏好，可埋点 `sidebar_toggle` |
| `onGoalTap` | 点击左下目标条 | 未完成时聚焦目标；可领取时提交 `quest/claim` |
| `onTabSelect(tab)` | 底部四入口 | `shop / codex / rats / decor` 页面切换 |
| `onFabTap(mode)` | 右下主圆钮 | 提交 `rat/changeMode`，确认后 `setFabMode()` |

红点接口：`setNavRedDot(tab, visible)`、`setDrawerRedDot(index, visible)`、顶部设置红点通过 `TopStatusModel.hasSettingsRedDot` 控制。

## 6. 接入步骤（Cocos Creator 3.8）

1. 项目设置中把设计分辨率设为 750×1334，Fit Width 勾选、Fit Height 不勾选。
2. 正式项目：在 `Canvas` 下创建 `ui_hud_root` 节点，挂 `HudRoot.ts` 与 `UITransform`；按第 2 节层级建立六个分区子节点并挂对应组件，把子节点/`Label` 拖入 Inspector 属性；将 `ui_hud_root` 的引用回填到 `HudRoot` 六个分区属性。
3. 美术资源就绪后，各分区的背景、图标按《美术文档》第 6 章的奶油贴纸风绘制；代码只负责槽位矩形与文字/红点/状态，不绑定任何临时占位图。
4. 开发期无 prefab 时，可在场景脚本中调用 `assembleHudHierarchy(canvasNode)` 得到纯结构预览，再调用 `hud.previewScreenMetrics({ screenWidth: 375, screenHeight: 812, safeArea: {...}, capsule: {...} })` 模拟任意机型。
5. 控制器启动时调用 `hud.adaptToScreen()`；`wx.onShow` 回到前台时重新调用一次以对账最新屏幕指标（如系统旋转/小窗变化），随后再恢复事件与动画。

## 7. 文件清单

| 文件 | 职责 |
| --- | --- |
| `HudTheme.ts` | 色板、尺寸、禁用词无关的视觉令牌与底部/托盘入口配置 |
| `HudLayoutSpec.ts` | 屏幕输入、矩形、槽位快照与绑定模型类型 |
| `HudLayoutCalculator.ts` | 纯函数布局计算、几何判重与规则校验 |
| `HudFormatters.ts` | 紧凑数字、产率、容量比、目标进度格式化 |
| `HudScreenEnv.ts` | 微信逻辑像素窗口信息与胶囊采集 |
| `HudNodeUtils.ts` | `UITransform` 兜底与左上坐标放置工具 |
| `HudRoot.ts` | 场景视图根组件、布局分发、事件转发与数据门面 |
| `HudSceneAssembler.ts` | 程序化层级装配（开发预览/结构参考） |
| `regions/TopStatusBar.ts` | 顶部状态与资源区 |
| `regions/LiveFeedBanner.ts` | 左上鼠鼠动态轻播报 |
| `regions/RightDrawerTray.ts` | 右侧可折叠快捷托盘 |
| `regions/GoalTrackerBar.ts` | 左下当前主线目标追踪条 |
| `regions/BottomNavBar.ts` | 底部四导航按钮 |
| `regions/PrimaryFabButton.ts` | 右下核心大圆钮 |
| `regions/HudZoneView.ts` | 分区视图基类 |
| `index.ts` | 统一导出 |

## 8. 验证方式与结果

- 严格 TypeScript 检查（`strict`、`noUnusedLocals`、`noUnusedParameters`、`experimentalDecorators`）通过；用临时 `cc` 类型声明编译，未向仓库添加任何依赖或根 `package.json`。
- 布局单测：6 类设备 × 抽屉展开/收起 = 12 组全部通过，最小触控 88、视口占比 72.3%–80.4%。
- 组件运行时冒烟（轻量 `cc` 替身执行装配器）：48 项断言通过，覆盖根节点定位、顶部槽位相对坐标、数值格式化、设置/加号点击、播报 2 条上限与过期、抽屉折叠/展开无重复监听、入口点击索引、目标条进度与可领取态、底部导航选择与红点、主圆钮模式切换、`canvas-resize` 重排保持抽屉状态。

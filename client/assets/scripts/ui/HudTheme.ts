/**
 * HUD visual tokens derived from 《养鼠鼠_美术文档_v0.1.docx》第 2、6 章.
 * All numeric metrics are in design units on the 750 x 1334 (width-fit) canvas.
 */

export const HUD_COLORS = {
    lawnGreen: '#BDD17A',
    creamWall: '#FDF4DF',
    woodBrown: '#C99A6B',
    checkTileA: '#F3F5E4',
    checkTileB: '#DCEBE2',
    creamCard: '#FFF8E8',
    creamCardAlt: '#FBF7F0',
    outlineBrown: '#5A4032',
    hexTextMuted: '#86735F',
    warmYellow: '#F8CE5E',
    orangeAccent: '#F59B42',
    mintGreen: '#8DD6B0',
    coralRed: '#EF6F78',
    toastBackground: '#4A392C',
    toastAlpha: 204, // ~80% opacity
    white: '#FFFFFF',
} as const;

export const HUD_METRICS = {
    designWidth: 750,
    designHeight: 1334,
    screenMarginX: 20,
    topGap: 10,
    capsuleGap: 10,
    /** 44 logical px at 375pt width == 88 design units on a 750 design canvas. */
    minTouchDesign: 88,
    /** Touch target in logical pixels required by the art / product docs. */
    minTouchLogical: 44,
    minBodyFontSize: 24,
    minButtonFontSize: 26,
    captionFontSize: 22,
    cornerRadiusCard: 20,
    cornerRadiusToast: 12,
    outlineWidth: 3,
    drawerToggleDurationSec: 0.22,
    drawerItemCountDefault: 4,
    liveFeedMaxVisible: 2,
    liveFeedDurationSec: 5,
    liveFeedFadeSec: 0.35,
} as const;

export type HudDrawerEntryId =
    | 'offlineReport'
    | 'dailyQuests'
    | 'checkIn'
    | 'behaviorCodex';

export const HUD_DRAWER_ENTRIES: ReadonlyArray<{ id: HudDrawerEntryId; label: string; assetId: string }> = [
    { id: 'offlineReport', label: '生活报告', assetId: 'ui_hud_drawer_report' },
    { id: 'dailyQuests', label: '每日任务', assetId: 'ui_hud_drawer_quest' },
    { id: 'checkIn', label: '七日签到', assetId: 'ui_hud_drawer_checkin' },
    { id: 'behaviorCodex', label: '行为线索', assetId: 'ui_hud_drawer_codex' },
];

export type HudBottomTabId = 'shop' | 'codex' | 'rats' | 'decor';

export const HUD_BOTTOM_TABS: ReadonlyArray<{ id: HudBottomTabId; label: string; assetId: string }> = [
    { id: 'shop', label: '商店', assetId: 'ui_nav_shop' },
    { id: 'codex', label: '图鉴', assetId: 'ui_nav_codex' },
    { id: 'rats', label: '鼠鼠', assetId: 'ui_nav_rats' },
    { id: 'decor', label: '装修', assetId: 'ui_nav_decor' },
];

export type HudLifeMode = 'caged' | 'freeRoam' | 'safeRoam';

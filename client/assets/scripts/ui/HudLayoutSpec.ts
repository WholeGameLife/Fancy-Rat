import type { HudDrawerEntryId, HudLifeMode } from './HudTheme';

/** Rectangle in top-left design coordinates (x right, y down), design units on a 750-wide canvas. */
export interface HudRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface HudCapsuleRect {
    top: number;
    bottom: number;
    left: number;
    right: number;
}

export interface HudSafeInsets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

/**
 * Screen metrics in logical pixels (the unit used by wx.getWindowInfo / wx.getMenuButtonBoundingClientRect).
 * Callers on other platforms can supply values converted from physical pixels.
 */
export interface HudScreenInput {
    screenWidth: number;
    screenHeight: number;
    /** Insets measured inward from each screen edge, logical px. */
    safeArea?: Partial<HudSafeInsets>;
    /** WeChat menu capsule rect in logical px. Null when no capsule exists. */
    capsule?: HudCapsuleRect | null;
    designWidth?: number;
}

export interface HudLayoutOptions {
    drawerItemCount?: number;
    drawerExpanded?: boolean;
}

export interface HudTopStatusSlots {
    badge: HudRect;
    currencyPill: HudRect;
    ratePill: HudRect;
    statusPillTop: HudRect;
    statusPillBottom: HudRect;
    secondaryPill: HudRect;
    settingsHit: HudRect;
    settingsVisual: HudRect;
    currencyPlusHit: HudRect;
    secondaryPlusHit: HudRect;
}

export interface HudLiveFeedSlots {
    container: HudRect;
    rowHeight: number;
    rowGap: number;
    /** Pre-computed slot for the first and second toast rows. */
    rows: [HudRect, HudRect];
}

export interface HudDrawerLayout {
    expanded: HudRect;
    collapsed: HudRect;
    collapsedHit: HudRect;
    expandedToggleHit: HudRect;
    header: HudRect;
    itemSlots: HudRect[];
    /** True when the full drawer is taller than the space above the goal bar; enable ScrollView. */
    scrollable: boolean;
    scrollViewportHeight: number;
}

export interface HudZones {
    topBar: HudRect;
    liveFeed: HudLiveFeedSlots;
    drawer: HudDrawerLayout;
    goalBar: HudRect;
    goalBarHit: HudRect;
    bottomNav: HudRect;
    navButtons: [HudRect, HudRect, HudRect, HudRect];
    primaryFab: HudRect;
    /** Vertical band between the top bar and the bottom cluster, used for the >=70% rule. */
    coreViewport: HudRect;
}

export interface HudLayoutSnapshot {
    designWidth: number;
    designHeight: number;
    /** logical px -> design unit multiplier (designWidth / screenWidth). */
    scale: number;
    safeDesign: HudSafeInsets;
    capsuleBottomDesign: number;
    topOriginY: number;
    bottomInset: number;
    drawerExpanded: boolean;
    drawerItemCount: number;
    topStatus: HudTopStatusSlots;
    zones: HudZones;
    /** Unobstructed band height divided by full design height. Must be >= 0.70. */
    coreViewportRatio: number;
}

export interface HudLayoutValidation {
    ok: boolean;
    issues: string[];
    coreViewportRatio: number;
    minTouchSize: number;
}

export interface TopStatusModel {
    houseLevel: number;
    houseLevelProgress: number;
    happyPoopAmount: number;
    happyPoopRatePerHour: number;
    ratCount: number;
    ratCapacity: number;
    facilityStatus: string;
    nutTokenAmount: number;
    hasSettingsRedDot: boolean;
}

export interface LiveFeedItem {
    id: string;
    text: string;
    targetType?: 'rat' | 'furniture' | 'room';
    targetId?: string;
}

export interface GoalTrackerModel {
    questId: string;
    title: string;
    current: number;
    target: number;
    claimable: boolean;
}

export interface DrawerEntryModel {
    id: HudDrawerEntryId;
    label: string;
    hasRedDot: boolean;
}

export interface PrimaryFabModel {
    mode: HudLifeMode;
    label: string;
}

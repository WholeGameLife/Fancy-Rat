import { HUD_METRICS } from './HudTheme';
import type {
    HudCapsuleRect,
    HudDrawerLayout,
    HudLayoutOptions,
    HudLayoutSnapshot,
    HudLayoutValidation,
    HudLiveFeedSlots,
    HudRect,
    HudScreenInput,
    HudTopStatusSlots,
} from './HudLayoutSpec';

export const HUD_SIZES = {
    topBarHeight: 96,
    badge: 96,
    currencyPillW: 228,
    currencyPillH: 48,
    ratePillW: 200,
    ratePillH: 40,
    statusPillTopW: 112,
    statusPillTopH: 44,
    statusPillBottomW: 112,
    statusPillBottomH: 40,
    secondaryPillW: 148,
    secondaryPillH: 44,
    settingsVisual: 56,
    settingsHit: HUD_METRICS.minTouchDesign,
    liveFeedWidth: 330,
    liveFeedRowHeight: 56,
    liveFeedRowGap: 8,
    liveFeedTopGap: 12,
    drawerWidth: 88,
    drawerTopGap: 20,
    drawerHeaderHeight: 92,
    drawerItemHeight: 88,
    drawerItemGap: 6,
    drawerFooterHeight: 88,
    drawerCollapsedWidth: 64,
    drawerCollapsedHeight: 112,
    goalBarWidth: 340,
    goalBarHeight: 64,
    goalBarHitHeight: HUD_METRICS.minTouchDesign,
    navButtonSize: 96,
    navButtonGap: 12,
    primaryFabDiameter: 148,
    primaryFabRightMargin: 24,
    bottomSafePad: 12,
} as const;

const EPS = 0.01;

export function makeRect(x: number, y: number, w: number, h: number): HudRect {
    return { x, y, w, h };
}

export function rectRight(r: HudRect): number {
    return r.x + r.w;
}

export function rectBottom(r: HudRect): number {
    return r.y + r.h;
}

export function rectsOverlap(a: HudRect, b: HudRect): boolean {
    return a.x < rectRight(b) - EPS && rectRight(a) > b.x + EPS && a.y < rectBottom(b) - EPS && rectBottom(a) > b.y + EPS;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

function normalizeCapsule(capsule: HudCapsuleRect | null | undefined): HudCapsuleRect | null {
    if (!capsule) return null;
    if (!(capsule.bottom > capsule.top) || !(capsule.right > capsule.left)) return null;
    return capsule;
}

/**
 * Converts logical-pixel screen metrics to the 750-wide design space.
 * Width-fit policy (Cocos ResolutionPolicy.FIXED_WIDTH): designWidth stays 750,
 * designHeight grows/shrinks with the device aspect ratio.
 */
export function computeHudLayout(input: HudScreenInput, options: HudLayoutOptions = {}): HudLayoutSnapshot {
    const designWidth = input.designWidth && input.designWidth > 0 ? input.designWidth : HUD_METRICS.designWidth;
    const screenWidth = Math.max(1, input.screenWidth);
    const screenHeight = Math.max(1, input.screenHeight);
    const scale = designWidth / screenWidth;
    const designHeight = screenHeight * scale;

    const safeTop = clamp(input.safeArea?.top ?? 0, 0, input.screenHeight);
    const safeBottom = clamp(input.safeArea?.bottom ?? 0, 0, input.screenHeight);
    const safeLeft = clamp(input.safeArea?.left ?? 0, 0, input.screenWidth);
    const safeRight = clamp(input.safeArea?.right ?? 0, 0, input.screenWidth);
    const safeDesign = {
        top: safeTop * scale,
        right: safeRight * scale,
        bottom: safeBottom * scale,
        left: safeLeft * scale,
    };

    const capsule = normalizeCapsule(input.capsule);
    const capsuleBottomDesign = capsule ? capsule.bottom * scale : 0;
    const capsuleExtraGap = 8;
    const topOriginY =
        Math.max(safeDesign.top, capsule ? capsuleBottomDesign + capsuleExtraGap : 0) + HUD_METRICS.topGap;

    const marginX = HUD_METRICS.screenMarginX;
    const rightEdge = designWidth - marginX;

    // ---- Zone 1: top status strap ----
    const badge = makeRect(marginX, topOriginY, HUD_SIZES.badge, HUD_SIZES.badge);
    const leftStackX = marginX + HUD_SIZES.badge + 12;
    const currencyPill = makeRect(leftStackX, topOriginY, HUD_SIZES.currencyPillW, HUD_SIZES.currencyPillH);
    const ratePill = makeRect(
        leftStackX,
        topOriginY + HUD_SIZES.currencyPillH + 6,
        HUD_SIZES.ratePillW,
        HUD_SIZES.ratePillH,
    );

    const settingsHit = makeRect(
        rightEdge - HUD_SIZES.settingsHit,
        topOriginY + 4,
        HUD_SIZES.settingsHit,
        HUD_SIZES.settingsHit,
    );
    const settingsVisual = makeRect(
        settingsHit.x + (HUD_SIZES.settingsHit - HUD_SIZES.settingsVisual) / 2,
        settingsHit.y + (HUD_SIZES.settingsHit - HUD_SIZES.settingsVisual) / 2,
        HUD_SIZES.settingsVisual,
        HUD_SIZES.settingsVisual,
    );

    const rightPillsEdge = settingsHit.x - 8;
    const secondaryPill = makeRect(
        rightPillsEdge - HUD_SIZES.secondaryPillW,
        topOriginY + 2,
        HUD_SIZES.secondaryPillW,
        HUD_SIZES.secondaryPillH,
    );
    const statusPillTop = makeRect(
        secondaryPill.x - 8 - HUD_SIZES.statusPillTopW,
        topOriginY + 2,
        HUD_SIZES.statusPillTopW,
        HUD_SIZES.statusPillTopH,
    );
    const statusPillBottom = makeRect(
        statusPillTop.x,
        topOriginY + 52,
        HUD_SIZES.statusPillBottomW,
        HUD_SIZES.statusPillBottomH,
    );
    const currencyPlusHit = makeRect(
        currencyPill.x + currencyPill.w - HUD_METRICS.minTouchDesign,
        currencyPill.y + currencyPill.h / 2 - HUD_METRICS.minTouchDesign / 2,
        HUD_METRICS.minTouchDesign,
        HUD_METRICS.minTouchDesign,
    );
    const secondaryPlusHit = makeRect(
        secondaryPill.x + secondaryPill.w - HUD_METRICS.minTouchDesign,
        secondaryPill.y + secondaryPill.h / 2 - HUD_METRICS.minTouchDesign / 2,
        HUD_METRICS.minTouchDesign,
        HUD_METRICS.minTouchDesign,
    );

    const topStatus: HudTopStatusSlots = {
        badge,
        currencyPill,
        ratePill,
        statusPillTop,
        statusPillBottom,
        secondaryPill,
        settingsHit,
        settingsVisual,
        currencyPlusHit,
        secondaryPlusHit,
    };

    const topBar = makeRect(marginX, topOriginY, designWidth - marginX * 2, HUD_SIZES.topBarHeight);

    // ---- Zone 2: live feed toasts (top-left, below top status) ----
    const liveFeedTop = rectBottom(topBar) + HUD_SIZES.liveFeedTopGap;
    const liveRowH = HUD_SIZES.liveFeedRowHeight;
    const liveRowGap = HUD_SIZES.liveFeedRowGap;
    const liveFeed: HudLiveFeedSlots = {
        container: makeRect(marginX, liveFeedTop, HUD_SIZES.liveFeedWidth, liveRowH * 2 + liveRowGap),
        rowHeight: liveRowH,
        rowGap: liveRowGap,
        rows: [
            makeRect(marginX, liveFeedTop, HUD_SIZES.liveFeedWidth, liveRowH),
            makeRect(marginX, liveFeedTop + liveRowH + liveRowGap, HUD_SIZES.liveFeedWidth, liveRowH),
        ],
    };

    // ---- Bottom cluster: goal bar, 4 nav buttons, primary round button ----
    const bottomInset = Math.max(safeDesign.bottom, 8) + HUD_SIZES.bottomSafePad;
    const navH = HUD_SIZES.navButtonSize;
    const navBottom = designHeight - bottomInset;
    const navY = navBottom - navH;

    const goalBar = makeRect(
        marginX,
        navY - 12 - HUD_SIZES.goalBarHeight,
        HUD_SIZES.goalBarWidth,
        HUD_SIZES.goalBarHeight,
    );
    const goalBarHit = makeRect(
        goalBar.x,
        goalBar.y + goalBar.h / 2 - HUD_SIZES.goalBarHitHeight / 2,
        goalBar.w,
        HUD_SIZES.goalBarHitHeight,
    );

    const bottomNav = makeRect(marginX, navY, designWidth - marginX * 2, navH);
    const navButtons = [0, 1, 2, 3].map((index) =>
        makeRect(
            marginX + index * (HUD_SIZES.navButtonSize + HUD_SIZES.navButtonGap),
            navY,
            HUD_SIZES.navButtonSize,
            HUD_SIZES.navButtonSize,
        ),
    ) as [HudRect, HudRect, HudRect, HudRect];

    const fabDiameter = HUD_SIZES.primaryFabDiameter;
    const primaryFab = makeRect(
        designWidth - HUD_SIZES.primaryFabRightMargin - fabDiameter,
        navBottom - fabDiameter,
        fabDiameter,
        fabDiameter,
    );

    // ---- Zone 3: right collapsible tray ----
    const itemCountRaw = options.drawerItemCount ?? HUD_METRICS.drawerItemCountDefault;
    const itemCount = Math.round(clamp(itemCountRaw, 1, 5));
    const drawerTop = rectBottom(topBar) + HUD_SIZES.drawerTopGap;
    const drawerFullHeight =
        HUD_SIZES.drawerHeaderHeight +
        itemCount * HUD_SIZES.drawerItemHeight +
        (itemCount - 1) * HUD_SIZES.drawerItemGap +
        HUD_SIZES.drawerFooterHeight;
    const availableDrawerHeight = Math.max(0, goalBar.y - 12 - drawerTop);
    const scrollable = drawerFullHeight > availableDrawerHeight;
    const drawerVisibleHeight = Math.min(drawerFullHeight, availableDrawerHeight);

    const drawerX = rightEdge - HUD_SIZES.drawerWidth;
    const expanded = makeRect(drawerX, drawerTop, HUD_SIZES.drawerWidth, drawerVisibleHeight);
    const collapsed = makeRect(
        rightEdge - HUD_SIZES.drawerCollapsedWidth,
        drawerTop,
        HUD_SIZES.drawerCollapsedWidth,
        HUD_SIZES.drawerCollapsedHeight,
    );
    const collapsedHit = makeRect(
        rightEdge - HUD_METRICS.minTouchDesign,
        drawerTop,
        HUD_METRICS.minTouchDesign,
        Math.max(HUD_SIZES.drawerCollapsedHeight, HUD_METRICS.minTouchDesign),
    );
    const expandedToggleHit = makeRect(
        drawerX,
        scrollable ? drawerTop : drawerTop + drawerFullHeight - HUD_SIZES.drawerFooterHeight,
        HUD_SIZES.drawerWidth,
        HUD_SIZES.drawerFooterHeight,
    );
    const header = makeRect(drawerX, drawerTop, HUD_SIZES.drawerWidth, HUD_SIZES.drawerHeaderHeight);
    const itemSlots: HudRect[] = [];
    for (let i = 0; i < itemCount; i += 1) {
        itemSlots.push(
            makeRect(
                drawerX,
                drawerTop + HUD_SIZES.drawerHeaderHeight + i * (HUD_SIZES.drawerItemHeight + HUD_SIZES.drawerItemGap),
                HUD_SIZES.drawerWidth,
                HUD_SIZES.drawerItemHeight,
            ),
        );
    }
    const drawer: HudDrawerLayout = {
        expanded,
        collapsed,
        collapsedHit,
        expandedToggleHit,
        header,
        itemSlots,
        scrollable,
        scrollViewportHeight: drawerVisibleHeight,
    };

    // ---- Central free scene band ----
    // Band spans from the bottom of the top strap to the top of the bottom navigation bar.
    // The goal bar (left, 340 wide) and round FAB (right, 148 wide) only occupy the two lower
    // corners, so the full-width vertical band remains the honest ">= 70% free scene" metric.
    const bandTop = rectBottom(topBar);
    const bandBottom = navY;
    const coreViewport = makeRect(marginX, bandTop, designWidth - marginX * 2, Math.max(0, bandBottom - bandTop));
    const coreViewportRatio = designHeight > 0 ? coreViewport.h / designHeight : 0;

    return {
        designWidth,
        designHeight,
        scale,
        safeDesign,
        capsuleBottomDesign,
        topOriginY,
        bottomInset,
        drawerExpanded: options.drawerExpanded ?? true,
        drawerItemCount: itemCount,
        topStatus,
        zones: {
            topBar,
            liveFeed,
            drawer,
            goalBar,
            goalBarHit,
            bottomNav,
            navButtons,
            primaryFab,
            coreViewport,
        },
        coreViewportRatio,
    };
}

/**
 * Sanity checks used by tests and by HudRoot in dev builds.
 * Never throws; returns a list of human-readable issues.
 */
export function validateHudLayout(snapshot: HudLayoutSnapshot, options: HudLayoutOptions = {}): HudLayoutValidation {
    const issues: string[] = [];
    const minTouch = HUD_METRICS.minTouchDesign;
    const touchChecks: Array<[string, HudRect]> = [
        ['settingsHit', snapshot.topStatus.settingsHit],
        ['currencyPlusHit', snapshot.topStatus.currencyPlusHit],
        ['secondaryPlusHit', snapshot.topStatus.secondaryPlusHit],
        ['goalBarHit', snapshot.zones.goalBarHit],
        ['primaryFab', snapshot.zones.primaryFab],
        ['drawerCollapsedHit', snapshot.zones.drawer.collapsedHit],
        ['drawerExpandedToggleHit', snapshot.zones.drawer.expandedToggleHit],
    ];
    snapshot.zones.navButtons.forEach((button, index) => touchChecks.push([`navButton${index}`, button]));
    snapshot.zones.drawer.itemSlots.forEach((slot, index) => touchChecks.push([`drawerItem${index}`, slot]));

    let minTouchSize = Infinity;
    for (const [name, rect] of touchChecks) {
        const minSide = Math.min(rect.w, rect.h);
        minTouchSize = Math.min(minTouchSize, minSide);
        if (minSide + EPS < minTouch) {
            issues.push(`Touch target "${name}" is ${rect.w}x${rect.h}, below ${minTouch} design units (44 logical px)`);
        }
    }

    const topSlots: Array<[string, HudRect]> = [
        ['badge', snapshot.topStatus.badge],
        ['currencyPill', snapshot.topStatus.currencyPill],
        ['ratePill', snapshot.topStatus.ratePill],
        ['statusPillTop', snapshot.topStatus.statusPillTop],
        ['statusPillBottom', snapshot.topStatus.statusPillBottom],
        ['secondaryPill', snapshot.topStatus.secondaryPill],
        ['settingsHit', snapshot.topStatus.settingsHit],
    ];
    for (let i = 0; i < topSlots.length; i += 1) {
        for (let j = i + 1; j < topSlots.length; j += 1) {
            if (rectsOverlap(topSlots[i][1], topSlots[j][1])) {
                issues.push(`Top status overlap: ${topSlots[i][0]} vs ${topSlots[j][0]}`);
            }
        }
    }

    if (snapshot.topOriginY + EPS < snapshot.capsuleBottomDesign) {
        issues.push('Top status bar intrudes into the WeChat capsule');
    }
    if (snapshot.topOriginY + EPS < snapshot.safeDesign.top) {
        issues.push('Top status bar intrudes into top safe area');
    }

    const navBottom = rectBottom(snapshot.zones.bottomNav);
    if (navBottom > snapshot.designHeight - snapshot.safeDesign.bottom + EPS) {
        issues.push('Bottom navigation intrudes into bottom safe area');
    }
    if (rectsOverlap(snapshot.zones.primaryFab, snapshot.zones.goalBar)) {
        issues.push('Primary round button overlaps the goal bar');
    }
    for (let i = 0; i < snapshot.zones.navButtons.length; i += 1) {
        if (rectsOverlap(snapshot.zones.primaryFab, snapshot.zones.navButtons[i])) {
            issues.push(`Primary round button overlaps navButton${i}`);
        }
    }
    if (rectBottom(snapshot.zones.goalBar) > snapshot.zones.bottomNav.y + EPS) {
        issues.push('Goal bar overlaps the bottom navigation');
    }

    if (snapshot.coreViewportRatio + 1e-6 < 0.7) {
        issues.push(`Core scene band ratio ${(snapshot.coreViewportRatio * 100).toFixed(1)}% is below the 70% rule`);
    }

    const drawerExpanded = options.drawerExpanded ?? snapshot.drawerExpanded;
    if (drawerExpanded) {
        const drawerRect = makeRect(
            snapshot.zones.drawer.expanded.x,
            snapshot.zones.drawer.expanded.y,
            snapshot.zones.drawer.expanded.w,
            snapshot.zones.drawer.scrollViewportHeight,
        );
        if (rectBottom(drawerRect) > snapshot.zones.goalBar.y + EPS) {
            issues.push('Expanded drawer intrudes into the goal bar region');
        }
    }

    return {
        ok: issues.length === 0,
        issues,
        coreViewportRatio: snapshot.coreViewportRatio,
        minTouchSize,
    };
}

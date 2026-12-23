import { _decorator, Component, view } from 'cc';
import {
    computeHudLayout,
    validateHudLayout,
} from './HudLayoutCalculator';
import type {
    GoalTrackerModel,
    HudLayoutSnapshot,
    HudScreenInput,
    LiveFeedItem,
    PrimaryFabModel,
    TopStatusModel,
} from './HudLayoutSpec';
import { ensureUITransform } from './HudNodeUtils';
import { collectWechatHudScreenInput } from './HudScreenEnv';
import {
    HUD_DRAWER_ENTRIES,
    HUD_METRICS,
    type HudBottomTabId,
    type HudLifeMode,
} from './HudTheme';
import { BottomNavBar } from './regions/BottomNavBar';
import { GoalTrackerBar } from './regions/GoalTrackerBar';
import { LiveFeedBanner } from './regions/LiveFeedBanner';
import { PrimaryFabButton } from './regions/PrimaryFabButton';
import { RightDrawerTray } from './regions/RightDrawerTray';
import { TopStatusBar } from './regions/TopStatusBar';

const { ccclass, property } = _decorator;

export interface HudRootEvents {
    onCurrencyPlusTap?: () => void;
    onSecondaryPlusTap?: () => void;
    onSettingsTap?: () => void;
    onToastTap?: (item: LiveFeedItem) => void;
    onDrawerEntryTap?: (index: number) => void;
    onDrawerToggle?: (expanded: boolean) => void;
    onGoalTap?: () => void;
    onTabSelect?: (tab: HudBottomTabId) => void;
    onFabTap?: (mode: HudLifeMode) => void;
}

/**
 * Scene view root for the portrait five-zone HUD.
 *
 * Expected engine setup:
 *   - design resolution 750 x 1334, ResolutionPolicy.FIXED_WIDTH (fit width).
 *   - Canvas -> ui_hud_root (this component) with anchor (0,1) placed at screen top-left.
 *
 * HudRoot owns layout only: it reads safe area / WeChat capsule, computes design-space rects,
 * and pushes them into the five zone components. All gameplay authority stays on the server;
 * UI events are forwarded through `events` for the controller layer to submit intents.
 */
@ccclass('HudRoot')
export class HudRoot extends Component {
    @property(TopStatusBar) public topStatusBar: TopStatusBar | null = null;
    @property(LiveFeedBanner) public liveFeed: LiveFeedBanner | null = null;
    @property(RightDrawerTray) public drawer: RightDrawerTray | null = null;
    @property(GoalTrackerBar) public goalBar: GoalTrackerBar | null = null;
    @property(BottomNavBar) public bottomNav: BottomNavBar | null = null;
    @property(PrimaryFabButton) public primaryFab: PrimaryFabButton | null = null;
    @property public drawerInitiallyExpanded: boolean = true;
    @property public logLayoutWarnings: boolean = true;

    public events: HudRootEvents = {};

    private _layout: HudLayoutSnapshot | null = null;
    private _screenOverride: HudScreenInput | null = null;
    private _drawerExpanded = true;

    public get layout(): HudLayoutSnapshot | null {
        return this._layout;
    }

    protected onLoad(): void {
        this._resolveComponents();
        this._drawerExpanded = this.drawerInitiallyExpanded;
        this._bindRegionCallbacks();
    }

    protected onEnable(): void {
        view.on('canvas-resize', this.onCanvasResized, this);
    }

    protected onDisable(): void {
        view.off('canvas-resize', this.onCanvasResized, this);
    }

    protected start(): void {
        this.adaptToScreen();
    }

    /** Recomputes every zone rect from current screen metrics and applies it to child views. */
    public adaptToScreen(input?: HudScreenInput): HudLayoutSnapshot {
        if (input) this._screenOverride = input;
        const screen = this._screenOverride ?? collectWechatHudScreenInput();
        const snapshot = computeHudLayout(screen, {
            drawerExpanded: this._drawerExpanded,
            drawerItemCount: HUD_DRAWER_ENTRIES.length,
        });
        this._layout = snapshot;
        this._applyLayout(snapshot);
        if (this.logLayoutWarnings) {
            const validation = validateHudLayout(snapshot, { drawerExpanded: this._drawerExpanded });
            if (!validation.ok) {
                console.warn('[HudRoot] HUD layout issues detected:', validation.issues);
            }
        }
        return snapshot;
    }

    /** Dev-only helper to preview different device metrics without WeChat devtools. */
    public previewScreenMetrics(input: HudScreenInput): HudLayoutSnapshot {
        return this.adaptToScreen(input);
    }

    /**
     * Call after programmatically attaching zone components (see HudSceneAssembler).
     * Resolves any missing references, rebinds touch handlers and applies the first layout.
     */
    public rebindHierarchy(): void {
        this._resolveComponents();
        this._bindRegionCallbacks();
        if (!this._layout) {
            this.adaptToScreen();
        }
    }

    public onCanvasResized(): void {
        this.adaptToScreen();
    }

    public toggleDrawer(): void {
        this.drawer?.setExpanded(!(this.drawer?.isExpanded ?? this._drawerExpanded));
    }

    public updateTopStatus(model: TopStatusModel): void {
        this.topStatusBar?.setModel(model);
    }

    public pushToast(item: LiveFeedItem): void {
        this.liveFeed?.pushToast(item);
    }

    public setGoal(model: GoalTrackerModel): void {
        this.goalBar?.setGoal(model);
    }

    public setFabMode(model: PrimaryFabModel): void {
        this.primaryFab?.setMode(model);
    }

    public setNavRedDot(tab: HudBottomTabId, visible: boolean): void {
        this.bottomNav?.setRedDot(tab, visible);
    }

    public setDrawerRedDot(index: number, visible: boolean): void {
        this.drawer?.setEntryRedDot(index, visible);
    }

    private _resolveComponents(): void {
        this.topStatusBar = this.topStatusBar ?? this.getComponentInChildren(TopStatusBar);
        this.liveFeed = this.liveFeed ?? this.getComponentInChildren(LiveFeedBanner);
        this.drawer = this.drawer ?? this.getComponentInChildren(RightDrawerTray);
        this.goalBar = this.goalBar ?? this.getComponentInChildren(GoalTrackerBar);
        this.bottomNav = this.bottomNav ?? this.getComponentInChildren(BottomNavBar);
        this.primaryFab = this.primaryFab ?? this.getComponentInChildren(PrimaryFabButton);
    }

    private _bindRegionCallbacks(): void {
        if (this.topStatusBar) {
            this.topStatusBar.onCurrencyPlusTap = () => this.events.onCurrencyPlusTap?.();
            this.topStatusBar.onSecondaryPlusTap = () => this.events.onSecondaryPlusTap?.();
            this.topStatusBar.onSettingsTap = () => this.events.onSettingsTap?.();
            this.topStatusBar.refreshBindings();
        }
        if (this.liveFeed) {
            this.liveFeed.onToastTap = (item) => this.events.onToastTap?.(item);
            this.liveFeed.refreshBindings();
        }
        if (this.drawer) {
            this.drawer.onEntryTap = (index) => this.events.onDrawerEntryTap?.(index);
            this.drawer.onToggle = (expanded) => {
                this._drawerExpanded = expanded;
                this.events.onDrawerToggle?.(expanded);
            };
            this.drawer.refreshBindings();
            this.drawer.setEntries(
                HUD_DRAWER_ENTRIES.map((entry) => ({ id: entry.id, label: entry.label, hasRedDot: false })),
            );
        }
        if (this.goalBar) {
            this.goalBar.onGoalTap = () => this.events.onGoalTap?.();
            this.goalBar.refreshBindings();
        }
        if (this.bottomNav) {
            this.bottomNav.onTabSelect = (tab) => this.events.onTabSelect?.(tab);
            this.bottomNav.refreshBindings();
        }
        if (this.primaryFab) {
            this.primaryFab.onTap = (model) => {
                if (this.events.onFabTap) {
                    this.events.onFabTap(model.mode);
                } else {
                    this.primaryFab?.cycleMode();
                }
            };
            this.primaryFab.refreshBindings();
        }
    }

    private _applyLayout(snapshot: HudLayoutSnapshot): void {
        const rootTransform = ensureUITransform(this.node);
        rootTransform.setAnchorPoint(0, 1);
        rootTransform.setContentSize(snapshot.designWidth, snapshot.designHeight);
        const visible = view.getVisibleSize();
        this.node.setPosition(-visible.width / 2, visible.height / 2, 0);

        this.topStatusBar?.applyLayout(snapshot.zones.topBar, snapshot.topStatus);
        this.liveFeed?.applyLayout(snapshot.zones.liveFeed);
        this.drawer?.applyLayout(snapshot.zones.drawer, this._drawerExpanded);
        this.goalBar?.applyLayout(snapshot.zones.goalBar, snapshot.zones.goalBarHit);
        this.bottomNav?.applyLayout(snapshot.zones.bottomNav, snapshot.zones.navButtons);
        this.primaryFab?.applyLayout(snapshot.zones.primaryFab);
    }
}

export const HUD_DESIGN_METRICS = HUD_METRICS;

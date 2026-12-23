import { _decorator, Label, Node, tween, UIOpacity, Vec3 } from 'cc';
import type { DrawerEntryModel, HudDrawerLayout } from '../HudLayoutSpec';
import { placeTopLeft } from '../HudNodeUtils';
import { HUD_METRICS } from '../HudTheme';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;

/**
 * Zone 3 — right collapsible quick tray (奖励中心 / 离线生活报告入口组).
 * Expanded: vertical cream capsule anchored to the right edge with header, entry buttons and a
 * bottom fold toggle. Collapsed: a 64x112 tab that keeps the center observation view clean.
 */
@ccclass('RightDrawerTray')
export class RightDrawerTray extends HudZoneView {
    @property(Node) public expandedRoot: Node | null = null;
    @property(Node) public collapsedRoot: Node | null = null;
    @property(Node) public headerNode: Node | null = null;
    @property([Node]) public itemNodes: Node[] = [];
    @property([Label]) public itemLabels: Label[] = [];
    @property([Node]) public itemRedDots: Node[] = [];
    @property(Node) public collapseButton: Node | null = null;
    @property(Node) public expandButton: Node | null = null;

    public onToggle: ((expanded: boolean) => void) | null = null;
    public onEntryTap: ((index: number) => void) | null = null;

    private _expanded = true;
    private _hasInitialState = false;
    private _drawer: HudDrawerLayout | null = null;
    private _itemHandlers: Array<() => void> = [];
    private _collapseHandler: (() => void) | null = null;
    private _expandHandler: (() => void) | null = null;

    public get isExpanded(): boolean {
        return this._expanded;
    }

    public get drawerLayout(): HudDrawerLayout | null {
        return this._drawer;
    }

    protected onEnable(): void {
        this._bindInteractions();
    }

    protected onDisable(): void {
        this._unbindInteractions();
    }

    public refreshBindings(): void {
        this._unbindInteractions();
        this._bindInteractions();
    }

    private _bindInteractions(): void {
        this._collapseHandler = () => this.setExpanded(false);
        this._expandHandler = () => this.setExpanded(true);
        this._collapseHandler && this.collapseButton?.on(Node.EventType.TOUCH_END, this._collapseHandler, this);
        const expandTarget = this.expandButton ?? this.collapsedRoot;
        this._expandHandler && expandTarget?.on(Node.EventType.TOUCH_END, this._expandHandler, this);

        this._itemHandlers = this.itemNodes.map((_, index) => () => this.onEntryTap?.(index));
        this.itemNodes.forEach((node, index) => {
            this._itemHandlers[index] && node?.on(Node.EventType.TOUCH_END, this._itemHandlers[index], this);
        });
    }

    private _unbindInteractions(): void {
        this._collapseHandler && this.collapseButton?.off(Node.EventType.TOUCH_END, this._collapseHandler, this);
        const expandTarget = this.expandButton ?? this.collapsedRoot;
        this._expandHandler && expandTarget?.off(Node.EventType.TOUCH_END, this._expandHandler, this);
        this.itemNodes.forEach((node, index) => {
            this._itemHandlers[index] && node?.off(Node.EventType.TOUCH_END, this._itemHandlers[index], this);
        });
        this._itemHandlers = [];
    }

    public applyLayout(drawer: HudDrawerLayout, expanded: boolean = this._expanded): void {
        this._drawer = drawer;
        this._expanded = expanded;
        const containerHeight = Math.max(drawer.scrollViewportHeight, drawer.collapsed.h);
        this.applyRect({
            x: drawer.expanded.x,
            y: drawer.expanded.y,
            w: drawer.expanded.w,
            h: containerHeight,
        });

        if (this.expandedRoot) {
            placeTopLeft(this.expandedRoot, { x: 0, y: 0, w: drawer.expanded.w, h: drawer.expanded.h });
        }
        if (this.headerNode && drawer.header) {
            placeTopLeft(this.headerNode, {
                x: drawer.header.x - drawer.expanded.x,
                y: drawer.header.y - drawer.expanded.y,
                w: drawer.header.w,
                h: drawer.header.h,
            });
        }
        const count = Math.min(this.itemNodes.length, drawer.itemSlots.length);
        this.itemNodes.forEach((node, index) => {
            if (!node) return;
            if (index >= count) {
                node.active = false;
                return;
            }
            node.active = true;
            const slot = drawer.itemSlots[index];
            placeTopLeft(node, {
                x: slot.x - drawer.expanded.x,
                y: slot.y - drawer.expanded.y,
                w: slot.w,
                h: slot.h,
            });
        });

        if (this.collapseButton) {
            const toggle = drawer.expandedToggleHit;
            placeTopLeft(this.collapseButton, {
                x: toggle.x - drawer.expanded.x,
                y: toggle.y - drawer.expanded.y,
                w: toggle.w,
                h: toggle.h,
            });
        }
        if (this.collapsedRoot) {
            placeTopLeft(this.collapsedRoot, {
                x: drawer.collapsed.x - drawer.expanded.x,
                y: drawer.collapsed.y - drawer.expanded.y,
                w: drawer.collapsedHit.w,
                h: drawer.collapsedHit.h,
            });
        }
        if (this.expandButton && this.expandButton !== this.collapsedRoot) {
            placeTopLeft(this.expandButton, {
                x: drawer.collapsedHit.x - drawer.expanded.x,
                y: drawer.collapsedHit.y - drawer.expanded.y,
                w: drawer.collapsedHit.w,
                h: drawer.collapsedHit.h,
            });
        }

        this._applyExpandedState(!this._hasInitialState);
        this._hasInitialState = true;
    }

    public setExpanded(expanded: boolean, notify: boolean = true): void {
        if (this._expanded === expanded) return;
        this._expanded = expanded;
        this._applyExpandedState(false);
        if (notify) this.onToggle?.(expanded);
    }

    public setEntries(entries: ReadonlyArray<DrawerEntryModel>): void {
        entries.forEach((entry, index) => {
            if (this.itemLabels[index]) this.itemLabels[index].string = entry.label;
            if (this.itemRedDots[index]) this.itemRedDots[index].active = entry.hasRedDot;
        });
    }

    public setEntryRedDot(index: number, visible: boolean): void {
        const dot = this.itemRedDots[index];
        if (dot) dot.active = visible;
    }

    private _applyExpandedState(immediate: boolean): void {
        const showExpanded = this._expanded;
        if (this.expandedRoot) {
            this.expandedRoot.active = showExpanded;
            if (showExpanded) {
                const opacity = this.expandedRoot.getComponent(UIOpacity) ?? this.expandedRoot.addComponent(UIOpacity);
                if (immediate) {
                    opacity.opacity = 255;
                    this.expandedRoot.setScale(1, 1, 1);
                } else {
                    opacity.opacity = 0;
                    this.expandedRoot.setScale(0.97, 0.97, 1);
                    const duration = HUD_METRICS.drawerToggleDurationSec;
                    tween(opacity).to(duration * 0.8, { opacity: 255 }).start();
                    tween(this.expandedRoot)
                        .to(duration, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
                        .start();
                }
            }
        }
        if (this.collapsedRoot) {
            this.collapsedRoot.active = !showExpanded;
        }
    }
}

import { _decorator, Label, Node } from 'cc';
import type { HudRect } from '../HudLayoutSpec';
import { placeTopLeft } from '../HudNodeUtils';
import { HUD_BOTTOM_TABS, type HudBottomTabId } from '../HudTheme';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;

/**
 * Zone 5a — bottom-left four sticker buttons: 商店 / 图鉴 / 鼠鼠 / 装修.
 * Anchored inside the bottom safe area; every button is 96x96 design units (48 logical pt @375).
 */
@ccclass('BottomNavBar')
export class BottomNavBar extends HudZoneView {
    @property([Node]) public buttonNodes: Node[] = [];
    @property([Label]) public buttonLabels: Label[] = [];
    @property([Node]) public redDots: Node[] = [];

    public onTabSelect: ((tab: HudBottomTabId) => void) | null = null;

    private _handlers: Array<() => void> = [];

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
        this._handlers = this.buttonNodes.map((_, index) => () => {
            const tab = HUD_BOTTOM_TABS[index];
            if (tab) this.onTabSelect?.(tab.id);
        });
        this.buttonNodes.forEach((node, index) => {
            this._handlers[index] && node?.on(Node.EventType.TOUCH_END, this._handlers[index], this);
        });
    }

    private _unbindInteractions(): void {
        this.buttonNodes.forEach((node, index) => {
            this._handlers[index] && node?.off(Node.EventType.TOUCH_END, this._handlers[index], this);
        });
        this._handlers = [];
    }

    public applyLayout(container: HudRect, buttonRects: [HudRect, HudRect, HudRect, HudRect]): void {
        this.applyRect(container);
        this.buttonNodes.forEach((node, index) => {
            const rect = buttonRects[index];
            if (!node || !rect) return;
            placeTopLeft(node, { x: rect.x - container.x, y: rect.y - container.y, w: rect.w, h: rect.h });
        });
    }

    public setRedDot(tab: HudBottomTabId, visible: boolean): void {
        const index = HUD_BOTTOM_TABS.findIndex((entry) => entry.id === tab);
        if (index >= 0 && this.redDots[index]) this.redDots[index].active = visible;
    }
}

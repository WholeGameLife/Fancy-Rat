import { _decorator, Label, Node, UIOpacity } from 'cc';
import type { HudLiveFeedSlots, LiveFeedItem } from '../HudLayoutSpec';
import { placeRelativeTo } from '../HudNodeUtils';
import { HUD_METRICS } from '../HudTheme';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;

/**
 * Zone 2 — top-left live feed toasts.
 * Keeps at most two translucent dark-brown rounded pills visible; each expires after a few seconds.
 * Tapping a toast focuses the camera on the referenced rat / furniture / room.
 */
@ccclass('LiveFeedBanner')
export class LiveFeedBanner extends HudZoneView {
    @property([Node]) public rowNodes: Node[] = [];
    @property([Label]) public rowLabels: Label[] = [];
    @property public toastDurationSec: number = HUD_METRICS.liveFeedDurationSec;

    public onToastTap: ((item: LiveFeedItem) => void) | null = null;

    private _items: LiveFeedItem[] = [];
    private _slots: HudLiveFeedSlots | null = null;
    private _rowHandlers: Array<() => void> = [];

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
        this._rowHandlers = this.rowNodes.map((_, index) => () => this._handleRowTap(index));
        this.rowNodes.forEach((row, index) => {
            row?.on(Node.EventType.TOUCH_END, this._rowHandlers[index], this);
        });
    }

    private _unbindInteractions(): void {
        const handlers = this._rowHandlers;
        this.rowNodes.forEach((row, index) => {
            handlers[index] && row?.off(Node.EventType.TOUCH_END, handlers[index], this);
        });
        this._rowHandlers = [];
    }

    public applyLayout(slots: HudLiveFeedSlots): void {
        this._slots = slots;
        this.applyRect(slots.container);
        const maxRows = Math.min(this.rowNodes.length, slots.rows.length);
        for (let i = 0; i < maxRows; i += 1) {
            placeRelativeTo(this.rowNodes[i], slots.rows[i], slots.container.x, slots.container.y);
        }
        this._refreshRows();
    }

    public pushToast(item: LiveFeedItem): void {
        if (this._items.length >= HUD_METRICS.liveFeedMaxVisible) {
            this._items.shift();
        }
        this._items.push(item);
        this._refreshRows();
        this.scheduleOnce(() => this._expireById(item.id), this.toastDurationSec);
    }

    public clearToasts(): void {
        this._items = [];
        this._refreshRows();
    }

    private _expireById(id: string): void {
        const index = this._items.findIndex((entry) => entry.id === id);
        if (index < 0) return;
        this._items.splice(index, 1);
        this._refreshRows();
    }

    private _refreshRows(): void {
        this.rowNodes.forEach((row, index) => {
            const item = this._items[index];
            const active = Boolean(item);
            row.active = active;
            if (!active) return;
            if (this.rowLabels[index]) this.rowLabels[index].string = item!.text;
            const opacity = row.getComponent(UIOpacity) ?? row.addComponent(UIOpacity);
            opacity.opacity = 255;
            const slots = this._slots;
            if (slots && slots.rows[index]) {
                placeRelativeTo(row, slots.rows[index], slots.container.x, slots.container.y);
            }
        });
    }

    private _handleRowTap(index: number): void {
        const item = this._items[index];
        if (!item) return;
        this.onToastTap?.(item);
    }
}

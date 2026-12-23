import { _decorator, Label, Node } from 'cc';
import {
    formatCompactNumber,
    formatLevel,
    formatRatePerHour,
    formatRatio,
} from '../HudFormatters';
import type { HudRect, HudTopStatusSlots, TopStatusModel } from '../HudLayoutSpec';
import { placeRelativeTo, placeTopLeft } from '../HudNodeUtils';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;

/**
 * Zone 1 — top status strap.
 * Left: circular house-level star badge + two stacked pills (happyPoop total, live rate/hour).
 * Right: rat capacity pill, facility status pill, secondary currency (nutToken) + add,
 * and a settings gear. The whole strap sits below max(safeTop, capsule.bottom).
 */
@ccclass('TopStatusBar')
export class TopStatusBar extends HudZoneView {
    @property(Node) public badgeNode: Node | null = null;
    @property(Label) public badgeLevelLabel: Label | null = null;
    @property(Node) public currencyPillNode: Node | null = null;
    @property(Label) public currencyLabel: Label | null = null;
    @property(Node) public currencyPlusButton: Node | null = null;
    @property(Node) public ratePillNode: Node | null = null;
    @property(Label) public rateLabel: Label | null = null;
    @property(Node) public statusPillTopNode: Node | null = null;
    @property(Label) public ratCountLabel: Label | null = null;
    @property(Node) public statusPillBottomNode: Node | null = null;
    @property(Label) public facilityLabel: Label | null = null;
    @property(Node) public secondaryPillNode: Node | null = null;
    @property(Label) public nutTokenLabel: Label | null = null;
    @property(Node) public secondaryPlusButton: Node | null = null;
    @property(Node) public settingsButton: Node | null = null;
    @property(Node) public settingsRedDot: Node | null = null;

    public onCurrencyPlusTap: (() => void) | null = null;
    public onSecondaryPlusTap: (() => void) | null = null;
    public onSettingsTap: (() => void) | null = null;

    private _model: TopStatusModel = {
        houseLevel: 1,
        houseLevelProgress: 0,
        happyPoopAmount: 120,
        happyPoopRatePerHour: 0,
        ratCount: 1,
        ratCapacity: 6,
        facilityStatus: '0/1',
        nutTokenAmount: 0,
        hasSettingsRedDot: false,
    };

    protected onEnable(): void {
        this._bindInteractions();
    }

    protected onDisable(): void {
        this._unbindInteractions();
    }

    /** Re-binds after runtime assembly (addComponent fires onEnable before sibling refs are assigned). */
    public refreshBindings(): void {
        this._unbindInteractions();
        this._bindInteractions();
    }

    private _bindInteractions(): void {
        this.currencyPlusButton?.on(Node.EventType.TOUCH_END, this._handleCurrencyPlusTap, this);
        this.secondaryPlusButton?.on(Node.EventType.TOUCH_END, this._handleSecondaryPlusTap, this);
        this.settingsButton?.on(Node.EventType.TOUCH_END, this._handleSettingsTap, this);
    }

    private _unbindInteractions(): void {
        this.currencyPlusButton?.off(Node.EventType.TOUCH_END, this._handleCurrencyPlusTap, this);
        this.secondaryPlusButton?.off(Node.EventType.TOUCH_END, this._handleSecondaryPlusTap, this);
        this.settingsButton?.off(Node.EventType.TOUCH_END, this._handleSettingsTap, this);
    }

    public applyLayout(topBar: HudRect, slots: HudTopStatusSlots): void {
        this.applyRect(topBar);
        placeRelativeTo(this.badgeNode, slots.badge, topBar.x, topBar.y);
        placeRelativeTo(this.currencyPillNode, slots.currencyPill, topBar.x, topBar.y);
        placeRelativeTo(this.ratePillNode, slots.ratePill, topBar.x, topBar.y);
        placeRelativeTo(this.statusPillTopNode, slots.statusPillTop, topBar.x, topBar.y);
        placeRelativeTo(this.statusPillBottomNode, slots.statusPillBottom, topBar.x, topBar.y);
        placeRelativeTo(this.secondaryPillNode, slots.secondaryPill, topBar.x, topBar.y);
        placeTopLeft(this.settingsButton, {
            x: slots.settingsHit.x - topBar.x,
            y: slots.settingsHit.y - topBar.y,
            w: slots.settingsHit.w,
            h: slots.settingsHit.h,
        });
        if (this.currencyPlusButton) {
            placeTopLeft(this.currencyPlusButton, {
                x: slots.currencyPlusHit.x - topBar.x,
                y: slots.currencyPlusHit.y - topBar.y,
                w: slots.currencyPlusHit.w,
                h: slots.currencyPlusHit.h,
            });
        }
        if (this.secondaryPlusButton) {
            placeTopLeft(this.secondaryPlusButton, {
                x: slots.secondaryPlusHit.x - topBar.x,
                y: slots.secondaryPlusHit.y - topBar.y,
                w: slots.secondaryPlusHit.w,
                h: slots.secondaryPlusHit.h,
            });
        }
    }

    public setModel(model: TopStatusModel): void {
        this._model = { ...model };
        this._refreshLabels();
        if (this.settingsRedDot) this.settingsRedDot.active = model.hasSettingsRedDot;
    }

    private _refreshLabels(): void {
        const m = this._model;
        if (this.badgeLevelLabel) this.badgeLevelLabel.string = formatLevel(m.houseLevel);
        if (this.currencyLabel) this.currencyLabel.string = formatCompactNumber(m.happyPoopAmount);
        if (this.rateLabel) this.rateLabel.string = formatRatePerHour(m.happyPoopRatePerHour);
        if (this.ratCountLabel) this.ratCountLabel.string = formatRatio(m.ratCount, m.ratCapacity);
        if (this.facilityLabel) this.facilityLabel.string = m.facilityStatus;
        if (this.nutTokenLabel) this.nutTokenLabel.string = formatCompactNumber(m.nutTokenAmount);
    }

    private _handleCurrencyPlusTap(): void {
        this.onCurrencyPlusTap?.();
    }

    private _handleSecondaryPlusTap(): void {
        this.onSecondaryPlusTap?.();
    }

    private _handleSettingsTap(): void {
        this.onSettingsTap?.();
    }
}

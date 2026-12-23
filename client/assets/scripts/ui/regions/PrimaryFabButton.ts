import { _decorator, Label, Node, tween, Vec3 } from 'cc';
import type { HudRect, PrimaryFabModel } from '../HudLayoutSpec';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;

/**
 * Zone 5b — large circular primary action button at bottom-right (one-thumb focal point).
 * Default binding: cyclic life-mode toggle 关笼 -> 普通放风 -> 安全放风
 * (can be switched to quick-care by product decision; see doc section 13).
 */
@ccclass('PrimaryFabButton')
export class PrimaryFabButton extends HudZoneView {
    @property(Node) public visualNode: Node | null = null;
    @property(Node) public dialRingNode: Node | null = null;
    @property(Label) public modeLabel: Label | null = null;

    public onTap: ((model: PrimaryFabModel) => void) | null = null;

    private _mode: PrimaryFabModel['mode'] = 'caged';

    public get mode(): PrimaryFabModel['mode'] {
        return this._mode;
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
        this.node.on(Node.EventType.TOUCH_START, this._handleTouchStart, this);
        this.node.on(Node.EventType.TOUCH_END, this._handleTap, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this._handleTouchEnd, this);
    }

    private _unbindInteractions(): void {
        this.node.off(Node.EventType.TOUCH_START, this._handleTouchStart, this);
        this.node.off(Node.EventType.TOUCH_END, this._handleTap, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this._handleTouchEnd, this);
    }

    public applyLayout(rect: HudRect): void {
        this.applyRect(rect);
        if (this.visualNode) {
            this.visualNode.setPosition(rect.w / 2, -rect.h / 2, 0);
        }
    }

    public setMode(model: PrimaryFabModel): void {
        this._mode = model.mode;
        if (this.modeLabel) this.modeLabel.string = model.label;
    }

    public cycleMode(): PrimaryFabModel['mode'] {
        const next: Record<PrimaryFabModel['mode'], PrimaryFabModel['mode']> = {
            caged: 'freeRoam',
            freeRoam: 'safeRoam',
            safeRoam: 'caged',
        };
        this._mode = next[this._mode];
        const labels: Record<PrimaryFabModel['mode'], string> = {
            caged: '关笼',
            freeRoam: '放风',
            safeRoam: '安全放风',
        };
        if (this.modeLabel) this.modeLabel.string = labels[this._mode];
        return this._mode;
    }

    private _handleTouchStart(): void {
        if (!this.visualNode) return;
        tween(this.visualNode).stop();
        tween(this.visualNode).to(0.08, { scale: new Vec3(0.94, 0.94, 1) }).start();
    }

    private _handleTouchEnd(): void {
        if (!this.visualNode) return;
        tween(this.visualNode).to(0.12, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' }).start();
    }

    private _handleTap(): void {
        this._handleTouchEnd();
        this.onTap?.({ mode: this._mode, label: this.modeLabel?.string ?? '' });
    }
}

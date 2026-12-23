import { _decorator, Label, Node } from 'cc';
import { formatGoalProgress } from '../HudFormatters';
import type { GoalTrackerModel, HudRect } from '../HudLayoutSpec';
import { placeTopLeft } from '../HudNodeUtils';
import { HudZoneView } from './HudZoneView';

const { ccclass, property } = _decorator;
const ICON_SIZE = 56;

/**
 * Zone 4 — bottom-left current goal tracker bar.
 * Shows exactly one prioritized quest with a note-board icon and translucent brown progress pill.
 */
@ccclass('GoalTrackerBar')
export class GoalTrackerBar extends HudZoneView {
    @property(Node) public iconNode: Node | null = null;
    @property(Node) public hitAreaNode: Node | null = null;
    @property(Label) public titleLabel: Label | null = null;
    @property(Label) public progressLabel: Label | null = null;
    @property(Node) public progressFillNode: Node | null = null;
    @property(Node) public claimBadgeNode: Node | null = null;
    @property(Node) public checkIconNode: Node | null = null;

    public onGoalTap: (() => void) | null = null;

    private _model: GoalTrackerModel = {
        questId: '',
        title: '',
        current: 0,
        target: 1,
        claimable: false,
    };
    private _hitHandler: (() => void) | null = null;

    public get goal(): GoalTrackerModel {
        return this._model;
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
        this._hitHandler = () => this.onGoalTap?.();
        this._hitHandler && this.hitAreaNode?.on(Node.EventType.TOUCH_END, this._hitHandler, this);
    }

    private _unbindInteractions(): void {
        this._hitHandler && this.hitAreaNode?.off(Node.EventType.TOUCH_END, this._hitHandler, this);
    }

    public applyLayout(goalBar: HudRect, goalBarHit: HudRect): void {
        this.applyRect(goalBar);
        if (this.iconNode) {
            placeTopLeft(this.iconNode, { x: 0, y: 4, w: ICON_SIZE, h: ICON_SIZE });
        }
        if (this.hitAreaNode) {
            placeTopLeft(this.hitAreaNode, {
                x: 0,
                y: goalBarHit.y - goalBar.y,
                w: goalBarHit.w,
                h: goalBarHit.h,
            });
        }
    }

    public setGoal(model: GoalTrackerModel): void {
        this._model = { ...model };
        if (this.titleLabel) this.titleLabel.string = model.title;
        if (this.progressLabel) {
            this.progressLabel.string = formatGoalProgress(model.current, model.target, model.claimable);
        }
        const ratio = model.claimable ? 1 : Math.min(1, Math.max(0, model.current / Math.max(1, model.target)));
        if (this.progressFillNode) {
            this.progressFillNode.setScale(ratio, 1, 1);
        }
        if (this.claimBadgeNode) this.claimBadgeNode.active = model.claimable;
        if (this.checkIconNode) this.checkIconNode.active = model.claimable;
    }
}

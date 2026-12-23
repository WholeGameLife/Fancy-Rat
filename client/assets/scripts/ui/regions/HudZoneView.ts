import { _decorator, Component } from 'cc';
import type { HudRect } from '../HudLayoutSpec';
import { placeTopLeft } from '../HudNodeUtils';

const { ccclass } = _decorator;

/** Shared base for top-level five-zone HUD views. */
@ccclass('HudZoneView')
export class HudZoneView extends Component {
    /** Positions this zone relative to the HudRoot top-left origin. */
    public applyRect(rect: HudRect): void {
        placeTopLeft(this.node, rect);
    }
}

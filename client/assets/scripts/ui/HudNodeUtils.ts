import { Node, UITransform } from 'cc';
import type { HudRect } from './HudLayoutSpec';

export function ensureUITransform(node: Node): UITransform {
    return node.getComponent(UITransform) ?? node.addComponent(UITransform);
}

/**
 * Places a node using top-left coordinates in its parent's design space.
 * The node is given anchor (0,1) so position (x, -y) maps to its top-left corner.
 */
export function placeTopLeft(node: Node | null, rect: HudRect): void {
    if (!node) return;
    const transform = ensureUITransform(node);
    transform.setAnchorPoint(0, 1);
    transform.setContentSize(rect.w, rect.h);
    node.setPosition(rect.x, -rect.y, 0);
}

/** Places a node using rect coordinates relative to an ancestor top-left rect origin. */
export function placeRelativeTo(node: Node | null, rect: HudRect, originX: number, originY: number): void {
    placeTopLeft(node, { x: rect.x - originX, y: rect.y - originY, w: rect.w, h: rect.h });
}

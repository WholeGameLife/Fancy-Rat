import type { HudCapsuleRect, HudSafeInsets, HudScreenInput } from './HudLayoutSpec';

interface WxRect {
    top: number;
    bottom: number;
    left: number;
    right: number;
    width?: number;
    height?: number;
}

interface WxWindowInfo {
    screenWidth?: number;
    screenHeight?: number;
    windowWidth?: number;
    windowHeight?: number;
    safeArea?: WxRect;
    statusBarHeight?: number;
}

interface WxLike {
    getWindowInfo?: () => WxWindowInfo;
    getMenuButtonBoundingClientRect?: () => WxRect;
}

function getWx(): WxLike | null {
    const candidate = (globalThis as unknown as { wx?: WxLike }).wx;
    return candidate && typeof candidate === 'object' ? candidate : null;
}

function normalizeCapsule(rect: WxRect | null | undefined): HudCapsuleRect | null {
    if (!rect) return null;
    if (!Number.isFinite(rect.top) || !Number.isFinite(rect.bottom)) return null;
    if (rect.bottom <= rect.top) return null;
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
}

/**
 * Reads WeChat mini-game window info in logical pixels.
 * safeArea from wx.getWindowInfo() is a rect measured from the top-left of the screen:
 *   top = status/notch inset from top
 *   bottom = y coordinate of safe-area bottom (inset from bottom = screenHeight - safeArea.bottom)
 *   left/right = x coordinates (right inset = screenWidth - safeArea.right)
 */
export function collectWechatHudScreenInput(): HudScreenInput {
    const wx = getWx();
    const win = wx?.getWindowInfo?.() ?? {};
    const screenWidth = win.screenWidth ?? win.windowWidth ?? 375;
    const screenHeight = win.screenHeight ?? win.windowHeight ?? 667;

    let safeArea: HudSafeInsets | undefined;
    if (win.safeArea && win.safeArea.bottom > win.safeArea.top) {
        safeArea = {
            top: Math.max(0, win.safeArea.top),
            left: Math.max(0, win.safeArea.left),
            right: Math.max(0, screenWidth - win.safeArea.right),
            bottom: Math.max(0, screenHeight - win.safeArea.bottom),
        };
    } else if (typeof win.statusBarHeight === 'number') {
        safeArea = { top: win.statusBarHeight, left: 0, right: 0, bottom: 0 };
    }

    const capsule = normalizeCapsule(wx?.getMenuButtonBoundingClientRect?.());
    return { screenWidth, screenHeight, safeArea, capsule };
}

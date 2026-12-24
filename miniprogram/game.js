'use strict';

const { FancyRatGameEngine, STORAGE_KEY } = require('./engine/gameEngine.js');
const { FancyRatSceneRenderer, createTextureLoader } = require('./engine/sceneRenderer.js');
const GameHud = require('./engine/gameHud.js');

// The first canvas created in a WeChat Game is the visible screen.
const canvas = wx.createCanvas();
if (wx.setPreferredFramesPerSecond) wx.setPreferredFramesPerSecond(60);
const ctx = canvas.getContext('2d');
const engine = new FancyRatGameEngine(loadGame());
const texture = createTextureLoader(() => wx.createImage(), 'assets/ui/');
const scene = new FancyRatSceneRenderer(engine, texture);
const hud = new GameHud(engine, scene, saveGame);
let pressed = null;
let pinch = 0;
let frameId = null;
let lastFrame = 0;

function loadGame() {
  try {
    const data = wx.getStorageSync(STORAGE_KEY);
    if (data && Array.isArray(data.rooms) && data.rooms.length) return data;
  } catch (error) {
    console.warn('读取存档失败', error);
  }
  return null;
}

function saveGame() {
  try {
    engine.state.lastSettledAt = Date.now();
    wx.setStorageSync(STORAGE_KEY, engine.state);
  } catch (error) {
    console.warn('保存进度失败', error);
  }
}

function resize() {
  cancelTouch();
  const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  const width = info.windowWidth;
  const height = info.windowHeight;
  const ratio = Math.min(info.pixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
  const safe = info.safeArea || { top: 0, bottom: height };
  const top = Math.max(safe.top + 6, menu && menu.bottom ? menu.bottom + 6 : 44);
  const bottom = Math.max(12, height - safe.bottom + 4);
  hud.resize(width, height, top, bottom);
}

function present(controls) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const control of controls) {
    const down = pressed && pressed.button.id === control.id && control.id !== 'dismiss';
    if (down) {
      ctx.save();
      ctx.translate((control.x + control.w / 2) * 0.06, (control.y + control.h / 2) * 0.06);
      ctx.scale(0.94, 0.94);
    }
    for (const part of control.parts) {
      const x = control.x + part.x;
      const y = control.y + part.y;
      ctx.globalAlpha = part.opacity;
      if (part.asset) {
        const image = texture(part.asset);
        if (image) ctx.drawImage(image, x, y, part.w, part.h);
      } else {
        ctx.font = (part.weight >= 600 ? 'bold ' : '') + part.font + 'px sans-serif';
        ctx.fillStyle = part.color;
        ctx.fillText(part.value, x + part.w / 2, y + part.h / 2, part.w);
      }
    }
    if (down) ctx.restore();
  }
  ctx.restore();
}

function cancelTouch() {
  pressed = null;
  pinch = 0;
  scene.cancelGesture();
}

function updatePinch(touches) {
  pressed = null;
  scene.cancelGesture();
  if (hud.panel) return;
  const [a, b] = touches;
  const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  if (pinch > 10 && distance > 10) scene.zoomBy(distance / pinch);
  pinch = distance;
}

wx.onTouchStart(({ touches }) => {
  if (!touches.length) return;
  if (touches.length > 1) return updatePinch(touches);
  hud.refresh();
  const { clientX: x, clientY: y } = touches[0];
  const button = hud.hitTest(x, y);
  if (button) pressed = { button, x, y };
  else scene.beginGesture(x, y);
});

wx.onTouchMove(({ touches }) => {
  if (!touches.length) return;
  if (touches.length > 1) return updatePinch(touches);
  const { clientX: x, clientY: y } = touches[0];
  if (pressed && Math.hypot(x - pressed.x, y - pressed.y) > 12) pressed = null;
  scene.moveGesture(x, y);
});

wx.onTouchEnd(({ touches, changedTouches }) => {
  if (pinch || touches.length || !changedTouches.length) return cancelTouch();
  const { clientX: x, clientY: y } = changedTouches[0];
  if (pressed) {
    const { button } = pressed;
    pressed = null;
    if (hud.contains(button, x, y)) hud.tap(button.id);
    return;
  }
  const hit = scene.endGesture(x, y);
  if (hit) hud.handleSceneHit(hit);
});
wx.onTouchCancel(cancelTouch);

function frame() {
  const now = Date.now();
  const dt = Math.max(0, Math.min(0.1, (now - lastFrame) / 1000));
  lastFrame = now;
  engine.tick(dt);
  scene.render(ctx, dt);
  hud.refresh(now);
  present(hud.markers());
  present(hud.controls);
  frameId = requestAnimationFrame(frame);
}

function start() {
  if (frameId !== null) return;
  lastFrame = Date.now();
  engine.settleOfflineSince(engine.state.lastSettledAt, lastFrame);
  resize();
  frame();
}

wx.onHide(() => {
  if (frameId === null) return;
  cancelAnimationFrame(frameId);
  frameId = null;
  cancelTouch();
  saveGame();
});
wx.onShow(start);
if (wx.onWindowResize) wx.onWindowResize(resize);
start();

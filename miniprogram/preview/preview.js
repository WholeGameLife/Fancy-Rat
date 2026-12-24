'use strict';

const saveKey = FancyRatEngine.STORAGE_KEY + '_preview';

function loadPreview() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (data?.rooms?.length && Array.isArray(data.furniture)) {
      return { ...data, particles: [], floatingTexts: [], liveFeed: [] };
    }
  } catch (error) {
    console.warn('读取预览存档失败', error);
  }
  return null;
}

function savePreview() {
  try {
    const { particles, floatingTexts, liveFeed, ...progress } = engine.state;
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch (error) {
    console.warn('保存预览进度失败', error);
  }
}

const engine = new FancyRatEngine.FancyRatGameEngine(loadPreview());
const texture = FancyRatRenderer.createTextureLoader(() => new Image(), '../assets/ui/');
const renderer = new FancyRatRenderer.FancyRatSceneRenderer(engine, texture);
const hud = new GameHud(engine, renderer, savePreview);
const phone = document.getElementById('phone');
const canvas = document.getElementById('sceneCanvas');
const ctx = canvas.getContext('2d');
const safe = document.getElementById('safeArea');
const controls = document.getElementById('hud');
const markers = document.getElementById('markers');
const tools = document.getElementById('tools');

function position(node, rect) {
  node.style.left = rect.x + 'px';
  node.style.top = rect.y + 'px';
  node.style.width = rect.w + 'px';
  node.style.height = rect.h + 'px';
}

function createPart(part) {
  const node = document.createElement(part.asset ? 'img' : 'span');
  position(node, part);
  if (part.asset) {
    node.alt = '';
    node.draggable = false;
    node.src = '../assets/ui/' + part.asset + '.png';
    node.style.opacity = part.opacity;
  } else {
    node.textContent = part.value;
    node.style.fontSize = part.font + 'px';
    node.style.lineHeight = part.h + 'px';
    node.style.fontWeight = part.weight;
    node.style.color = part.color;
  }
  return node;
}

// Keep existing buttons in place during status changes and move the live
// callouts without reloading their images on every animation frame.
function syncLayer(layer, items) {
  const old = new Map(Array.from(layer.children, node => [node.dataset.id, node]));
  items.forEach((item, index) => {
    const tag = item.interactive ? 'button' : 'div';
    let node = old.get(item.id);
    // Each new announcement starts its own fade, even for repeated messages.
    if (!node || node.localName !== tag || node.feedId !== item.feedId) {
      if (node) node.remove();
      node = document.createElement(tag);
      node.className = 'control';
      node.dataset.id = item.id;
      node.feedId = item.feedId;
    }
    old.delete(item.id);
    if (node !== layer.children[index]) layer.insertBefore(node, layer.children[index] || null);
    position(node, item);
    const content = JSON.stringify(item.parts);
    if (node.contentKey === content) return;
    node.contentKey = content;
    if (item.interactive) {
      node.setAttribute('aria-label', item.label);
      node.title = item.label;
    }
    if (item.id === 'toast') node.setAttribute('role', 'status');
    node.replaceChildren(...item.parts.map(createPart));
  });
  for (const node of old.values()) node.remove();
}

function syncHud() {
  if (hud.refresh()) syncLayer(controls, hud.controls);
}

controls.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  hud.tap(button.dataset.id);
  syncHud();
});
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || tools.open) return;
  if (hud.panel) hud.close();
  else if (renderer.placement || renderer.arranging) hud.cancelLayout();
  syncHud();
});

function resizeCanvas() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const inset = getComputedStyle(safe);
  hud.resize(width, height, parseFloat(inset.top), parseFloat(inset.bottom));
  syncHud();
}

function setDevice(width, height) {
  phone.classList.toggle('device', width > 0);
  phone.style.width = width ? width + 'px' : '';
  phone.style.height = height ? height + 'px' : '';
  resizeCanvas();
}

hud.extraSetting = {
  label: '预览工具',
  tap() {
    hud.close();
    tools.showModal();
  }
};
document.getElementById('device').addEventListener('change', event => {
  setDevice(...event.target.value.split(',').map(Number));
});
document.getElementById('giftDebug').addEventListener('click', () => {
  engine.state.happyPoop += 500;
  engine.addHouseExp(engine.state.houseExpMax);
  tools.close();
  hud.notify('便便 +500，小屋升一星');
});

const pointers = new Map();
let pinch = 0;
function trackPointer(event) {
  const rect = canvas.getBoundingClientRect();
  const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  pointers.set(event.pointerId, point);
  return point;
}

function updatePinch() {
  renderer.cancelGesture();
  const [a, b] = pointers.values();
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  if (pinch > 10 && distance > 10) renderer.zoomBy(distance / pinch);
  pinch = distance;
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || hud.panel) return;
  canvas.setPointerCapture(event.pointerId);
  const point = trackPointer(event);
  if (pointers.size > 1) updatePinch();
  else renderer.beginGesture(point.x, point.y);
});
canvas.addEventListener('pointermove', event => {
  if (!pointers.has(event.pointerId)) return;
  const point = trackPointer(event);
  if (pointers.size > 1) updatePinch();
  else renderer.moveGesture(point.x, point.y);
});
canvas.addEventListener('pointerup', event => {
  if (!pointers.has(event.pointerId)) return;
  const point = trackPointer(event);
  pointers.delete(event.pointerId);
  if (pointers.size || pinch) {
    pinch = 0;
    renderer.cancelGesture();
    return;
  }
  hud.handleSceneHit(renderer.endGesture(point.x, point.y));
  syncHud();
});
canvas.addEventListener('lostpointercapture', event => {
  if (!pointers.delete(event.pointerId)) return;
  pinch = 0;
  renderer.cancelGesture();
});
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  if (!hud.panel) renderer.zoomBy(event.deltaY < 0 ? 1.08 : 0.92);
}, { passive: false });

resizeCanvas();
if (window.ResizeObserver) new ResizeObserver(resizeCanvas).observe(canvas);
else window.addEventListener('resize', resizeCanvas);
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1));
  last = now;
  engine.tick(dt);
  renderer.render(ctx, dt);
  syncLayer(markers, hud.markers());
  syncHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

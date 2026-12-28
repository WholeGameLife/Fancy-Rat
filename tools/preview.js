'use strict'

const $ = id => document.getElementById(id)
const scene = $('scene')
const ctx = scene.getContext('2d')
const images = {}
const { art, coats, rooms } = GAME_DATA
const animator = createRatAnimator(art)
const ids = Object.keys(art.clips)
const entries = new Map()
let id = 'boggle'
let coat = -1
let clip, duration, currentFrame
let elapsed = 0
let playing = true
let lastTick = 0
let flipped = false
let guides = false

function loadSheet(sheet) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const path = 'game/assets/' + art.assets[sheet].path
    image.onload = () => { images[sheet] = image; resolve() }
    image.onerror = () => reject(new Error('图片加载失败 ' + path))
    image.src = path
  })
}

function sprite(context, region, x, y, width, height) {
  const image = images[region.sheet]
  const ratio = image.width / art.assets[region.sheet].width
  const [left, top, w, h] = region.crop
  context.drawImage(image, left * ratio, top * ratio, w * ratio, h * ratio, x, y, width, height)
}

function thumbnail(region, width, height, canvas = document.createElement('canvas')) {
  canvas.width = width * 2
  canvas.height = height * 2
  if (!region) return canvas
  const [, , w, h] = region.crop
  const scale = Math.min(canvas.width / w, canvas.height / h)
  sprite(canvas.getContext('2d'), region, (canvas.width - w * scale) / 2,
    (canvas.height - h * scale) / 2, w * scale, h * scale)
  return canvas
}

function addLibrary() {
  thumbnail(art.frames.happy[0], 37, 37, $('logo'))
  for (const key of ids) {
    const entry = art.clips[key]
    const button = document.createElement('button')
    const desc = document.createElement('span')
    desc.textContent = entry.name
    const info = document.createElement('small')
    info.textContent = entry.code + ' · ' + entry.frames.length + ' 帧'
    desc.append(info)
    const status = document.createElement('em')
    status.textContent = entry.rank
    if (entry.rank === '已有') status.className = 'done'
    button.append(thumbnail(art.frames[entry.frames[0]][0], 44, 42), desc, status)
    button.title = key
    button.onclick = () => select(key)
    entries.set(key, button)
    $('list').append(button)
  }
  for (let i = -1; i < coats.length; i++) {
    const button = document.createElement('button')
    if (i >= 0) button.append(thumbnail(art.frames.stand[i], 26, 26))
    button.append(i < 0 ? '四色' : coats[i].name)
    button.onclick = () => { coat = i; updateCoat() }
    $('coats').append(button)
  }
}

function filterLibrary() {
  const query = $('search').value.trim().toLowerCase()
  const mode = $('filter').value
  let count = 0
  for (const [key, button] of entries) {
    const entry = art.clips[key]
    const matches = [key, entry.code, entry.name, entry.rank, ...entry.frames].join(' ').toLowerCase().includes(query)
    const done = entry.rank === '已有'
    const show = matches && (mode === 'all' || (mode === 'ready' && done) ||
      (mode === 'todo' && !done) || (mode === 'multi' && entry.frames.length > 1))
    button.hidden = !show
    if (show) count++
  }
  $('count').textContent = '动画库 · ' + count
  $('empty').hidden = count > 0
}

function select(key) {
  entries.get(id).removeAttribute('aria-current')
  id = key
  clip = art.clips[id]
  const button = entries.get(id)
  button.setAttribute('aria-current', 'true')
  const list = $('list')
  if (button.offsetTop < list.scrollTop || button.offsetTop + button.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = button.offsetTop - list.clientHeight / 2
  }
  if (button.offsetLeft < list.scrollLeft || button.offsetLeft + button.offsetWidth > list.scrollLeft + list.clientWidth) {
    list.scrollLeft = button.offsetLeft - list.clientWidth / 2
  }
  $('name').textContent = clip.name
  $('key').textContent = clip.code + '  /  ' + id
  $('status').className = clip.rank === '已有' ? 'done' : ''
  $('status').textContent = clip.rank === '已有' ? '已有' : clip.rank + ' · 待制作'
  $('meta').textContent = clip.ms + ' ms / 帧　' + (clip.mode === 'loop' ? '配置循环' : '配置单次') +
    '　身高 ×' + Number(clip.height.toFixed(3))
  elapsed = 0
  configureDuration()
  updateCoat()
  setPlaying(true)
}

function configureDuration() {
  // 家具跳跃包含起跳准备和落地，单张图也能按完整轨迹检查。
  duration = clip.ms * clip.frames.length
  if (id === 'jump' && $('motion').checked) duration = Math.max(duration, 1000)
  $('duration').textContent = duration + ' ms'
  $('seek').max = duration
}

function updateCoat() {
  Array.from($('coats').children).forEach((button, i) => button.setAttribute('aria-pressed', i - 1 === coat))
  $('frames').replaceChildren()
  clip.frames.forEach((key, i) => {
    const button = document.createElement('button')
    const label = document.createElement('small')
    label.textContent = i + 1
    button.append(label, thumbnail(art.frames[key][Math.max(coat, 0)], 86, 63), key)
    button.onclick = () => seek(i * clip.ms)
    $('frames').append(button)
  })
  currentFrame = -1
  render()
}

function regions() {
  const group = art.frames[clip.frames[currentFrame]]
  return coat < 0 ? group : [group[coat]]
}

function showFrame(index) {
  currentFrame = index
  $('index').textContent = (index + 1) + ' / ' + clip.frames.length
  const strip = $('frames')
  Array.from(strip.children).forEach((button, i) => button.setAttribute('aria-current', i === index))
  const active = strip.children[index]
  if (active.offsetLeft < strip.scrollLeft || active.offsetLeft + active.offsetWidth > strip.scrollLeft + strip.clientWidth) {
    strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2
  }
  $('crop').textContent = [...new Set(regions().map(({sheet, crop}) =>
    art.assets[sheet].path + ' [' + crop.join(', ') + ']'))].join(' · ')
}

function inspect() {
  setPlaying(false)
  $('inspect').replaceChildren()
  const sheets = [...new Set(regions().map(region => region.sheet))]
  $('file').textContent = clip.frames[currentFrame] + ' · ' + sheets.map(sheet => art.assets[sheet].path).join(' / ')
  for (const sheet of sheets) {
    const canvas = document.createElement('canvas')
    const { width, height } = art.assets[sheet]
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.drawImage(images[sheet], 0, 0, width, height)
    context.fillStyle = '#20181688'
    context.fillRect(0, 0, width, height)
    context.strokeStyle = '#e54826'
    context.lineWidth = 3
    for (const region of regions().filter(region => region.sheet === sheet)) {
      context.clearRect(...region.crop)
      sprite(context, region, ...region.crop)
      context.strokeRect(...region.crop)
    }
    $('inspect').append(canvas)
  }
  $('detail').showModal()
}

// 构造对应的游戏动作输入。连续动效用播放时钟，图集按本轮时间换帧。
function effect(time) {
  if (!$('motion').checked) return { arc: 0, lift: 0, bounce: 1, tilt: 0 }
  const motion = { behavior: id, behaviorMs: time, behaviorDuration: duration }
  let feedback = null
  if (id === 'sleep_pet') {
    motion.behavior = 'nap_floor'
    feedback = { sleepPet: true }
  } else if (id === 'walk' || id === 'run') {
    motion.walking = true
    motion.walkMs = time
    if (id === 'run') motion.behavior = 'flee_hide'
  } else if (id === 'jump') {
    const progress = Math.max(0, Math.min(1, (time - 220) / 620))
    motion.jumping = true
    motion.jumpMs = time
    motion.arc = 4 * progress * (1 - progress)
    motion.tilt = motion.arc * (0.48 - 0.65 * progress)
  } else if (id === 'drink' || id === 'eat') {
    motion.serving = id === 'eat' ? 'food' : 'water'
  } else if (id === 'cook_watch') {
    motion.behavior = 'snack_beg'
    motion.extra = { cookWatch: true }
  } else if (id === 'taste_love' || id === 'taste_dislike') {
    motion.behavior = 'hand_feed_snack'
    motion.extra = { taste: id === 'taste_love' ? 'favorite' : 'dislike' }
    if (id === 'taste_love') motion.behaviorMs += animator.favoriteDelay
  } else if (id === 'lick' || id === 'wash') {
    motion.behavior = null
    motion.idle = 'groom'
    motion.idleMs = 240 + (id === 'wash' ? 440 : 0) + time
  }
  return animator.sample(motion, elapsed, 0, feedback, time, id === 'sleep_wake' ? time : null)
}

function drawBackdrop(width, height) {
  ctx.clearRect(0, 0, width, height)
  const room = rooms.find(item => item.image === $('background').value)
  if (!room) return
  const image = images[room.image]
  const seam = room.wallSeam / art.assets[room.image].height
  const side = Math.max(width, height * 0.57 / seam, height * 0.43 / (1 - seam))
  const top = height * 0.57 - side * seam
  ctx.drawImage(image, (width - side) / 2, top, side, side)
}

function render() {
  const atEnd = elapsed >= duration && (!$('loop').checked || (!playing && elapsed === duration))
  const position = atEnd ? duration - 1 : Math.floor(elapsed % duration)
  const index = animator.frameIndex(clip, position)
  if (index !== currentFrame) showFrame(index)
  $('seek').value = atEnd ? duration : position
  $('time').textContent = $('seek').value + ' ms'
  const width = scene.clientWidth
  const height = scene.clientHeight
  drawBackdrop(width, height)
  const { bounce, arc, lift, tilt, groundOffset = 0, reach: shift = 0 } = effect(position)
  const row = regions()
  const cell = width / row.length
  const base = height * (groundOffset ? 0.68 : 0.78)
  const zoom = $('zoom').value
  const ratio = Math.max(...clip.frames.flatMap(name => art.frames[name].map(({crop}) => crop[2] / crop[3])))
  const reach = id === 'jump' ? animator.jumpHeight : id === 'popcorn' ? animator.jumpHeight * animator.popcornPeak : 0
  const scale = zoom === 'auto' ? Math.min(cell * 0.83 / (48 * clip.height * ratio),
    (base - 60) / (48 * clip.height * 1.1 + reach), 4.5) : Number(zoom)
  const h = 48 * clip.height * scale
  row.forEach((region, i) => {
    const x = (i + 0.5) * cell + (flipped ? shift : -shift) * scale
    const w = h * region.crop[2] / region.crop[3]
    const y = base - (arc * animator.jumpHeight + lift) * scale + h * groundOffset
    ctx.save()
    ctx.beginPath()
    ctx.rect(i * cell, 0, cell, height)
    ctx.clip()
    if ($('motion').checked) {
      ctx.fillStyle = '#6e4c622c'
      ctx.beginPath()
      ctx.ellipse(x, base - 3 * scale, w * (0.43 - arc * 0.18), 7 * scale, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (guides) {
      ctx.strokeStyle = '#198c89'
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(0, base); ctx.lineTo(width, base)
      ctx.moveTo(x, 0); ctx.lineTo(x, height)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.translate(x, y)
    ctx.scale(flipped ? -1 : 1, bounce)
    ctx.rotate(tilt)
    sprite(ctx, region, -w / 2, -h, w, h)
    if (guides) {
      ctx.strokeStyle = '#d8512e'
      ctx.strokeRect(-w / 2, -h, w, h)
    }
    ctx.restore()
    if (coat < 0) {
      ctx.font = 'bold 13px Microsoft YaHei, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = $('background').value === 'dark' ? '#fff' : '#65493c'
      ctx.fillText(coats[i].name, x, height - 15)
    }
  })
}

function resize() {
  const ratio = window.devicePixelRatio || 1
  scene.width = Math.round(scene.clientWidth * ratio)
  scene.height = Math.round(scene.clientHeight * ratio)
  ctx.scale(ratio, ratio)
  render()
}

function setPlaying(active) {
  playing = active
  lastTick = performance.now()
  $('play').textContent = playing ? '暂停' : '播放'
}

function seek(ms) {
  setPlaying(false)
  elapsed = ms
  render()
}

function step(direction) {
  const count = clip.frames.length
  seek(((currentFrame + direction + count) % count) * clip.ms)
}

function changeClip(direction) {
  const visible = ids.filter(key => !entries.get(key).hidden)
  if (!visible.length) return
  const i = visible.indexOf(id)
  select(visible[i < 0 ? 0 : (i + direction + visible.length) % visible.length])
}

function tick(now) {
  if (playing) {
    elapsed += Math.max(0, now - lastTick) * parseFloat($('speed').value)
    if (!$('loop').checked && elapsed >= duration) {
      elapsed = duration
      setPlaying(false)
    }
    render()
  }
  lastTick = now
  requestAnimationFrame(tick)
}

function controls() {
  $('search').oninput = $('filter').onchange = filterLibrary
  $('play').onclick = () => {
    if (!playing && elapsed >= duration && !$('loop').checked) elapsed = 0
    setPlaying(!playing)
  }
  $('restart').onclick = () => { seek(0); setPlaying(true) }
  $('prev').onclick = () => step(-1)
  $('next').onclick = () => step(1)
  $('seek').oninput = () => seek(Number($('seek').value))
  $('loop').onchange = () => { elapsed %= duration; render() }
  $('motion').onchange = () => {
    const position = Number($('seek').value)
    const resume = playing
    configureDuration()
    seek(Math.min(position, duration))
    setPlaying(resume)
  }
  $('flip').onclick = () => {
    flipped = !flipped
    $('flip').setAttribute('aria-pressed', flipped)
    render()
  }
  $('guides').onclick = () => {
    guides = !guides
    $('guides').setAttribute('aria-pressed', guides)
    render()
  }
  $('background').onchange = () => { $('stage').className = $('background').value; render() }
  $('zoom').onchange = render
  $('atlas').onclick = inspect
  $('close').onclick = () => $('detail').close()
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || $('detail').open || event.isComposing) return
    if (event.target.matches('input[type=search],select')) return
    if (event.code === 'Space' && event.target.type === 'checkbox') return
    const shortcuts = { Space: 'play', ArrowLeft: 'prev', ArrowRight: 'next', KeyR: 'restart' }
    if (shortcuts[event.code]) $(shortcuts[event.code]).click()
    else if (event.code === 'ArrowDown') changeClip(1)
    else if (event.code === 'ArrowUp') changeClip(-1)
    else return
    event.preventDefault()
  })
  document.addEventListener('visibilitychange', () => { lastTick = performance.now() })
}

async function start() {
  const sheets = new Set(Object.values(art.frames).flat().map(region => region.sheet))
  rooms.forEach(room => sheets.add(room.image))
  await Promise.all(Array.from(sheets, loadSheet))
  $('error').hidden = true
  addLibrary()
  filterLibrary()
  controls()
  select(id)
  new ResizeObserver(resize).observe(scene)
  requestAnimationFrame(tick)
}

start().catch(error => {
  $('error').textContent = error.message
  $('error').hidden = false
  console.error(error)
})

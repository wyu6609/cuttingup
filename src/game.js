import { levels, createRace, stepRace, steer } from './race.js'
import { sound } from './sound.js'
import { steerKey } from './controls.js'

const storageKey = 'cuttingup-v1'
export const digits = (n) => String(n).padStart(2, '0')
export const points = (value) => value.toLocaleString('en-US')
function load() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {}
  } catch {
    return {}
  }
}

const saved = load()
const settings = {
  level: Number.isInteger(saved.level) && levels[saved.level] ? saved.level : 0,
  best: levels.map((_, i) => Number(saved.best?.[i]) || 0),
  complete: levels.map((_, i) => !!saved.complete?.[i]),
  audible: saved.audible !== false,
  cockpit: saved.cockpit === true,
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings))
  } catch {
    /* Session only */
  }
}

let snapshot = { ...settings, screen: 'home', count: 0, pausedFrom: null, record: false }
const listeners = new Set()
export const subscribe = (cb) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
export const current = () => snapshot
function notify(patch = {}) {
  snapshot = { ...snapshot, ...settings, ...patch }
  for (const cb of listeners) cb()
}

let canvas,
  stage,
  race,
  frame = 0,
  last = 0,
  remaining = 0,
  loading = 0,
  modules
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const active = () => ['race', 'countdown'].includes(snapshot.screen)
const importStage = () =>
  (modules ??= Promise.all([import('./scene.js'), import('./drive/world.js')]))
function unlock() {
  sound.enable(settings.audible)
}
function resetClock() {
  last = 0
  cancelAnimationFrame(frame)
}
function draw(dt = 0) {
  if (!race || !stage) return
  const d = race.drive
  d.preset = settings.cockpit ? 'cabin' : 'chase'
  d.reduced = reduced.matches
  stage.draw(0, 0, 1, { drive: d, view: settings.cockpit ? 'cabin' : 'exterior', dt })
}

function updateHud() {
  const bar = document.getElementById('run-progress')
  if (bar) bar.style.transform = 'scaleX(' + race.progress + ')'
  const counter = document.getElementById('score')
  if (counter) counter.textContent = points(race.score)
}
function praise(text) {
  const callout = document.getElementById('callout')
  if (!callout) return
  callout.textContent = text
  for (const animation of callout.getAnimations()) animation.cancel()
  callout.animate(
    [
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, offset: 0.16, transform: 'translateY(0)' },
      { opacity: 1, offset: 0.65 },
      { opacity: 0, transform: reduced.matches ? 'none' : 'translateY(-10px)' },
    ],
    { duration: 730 },
  )
}
function finish() {
  const i = race.index,
    won = race.status === 'clear'
  sound.stop()
  sound.cue(race.status)
  const record = race.score > settings.best[i]
  settings.best[i] = Math.max(settings.best[i], race.score)
  if (won) {
    settings.complete[i] = true
    settings.level = i + 1 < levels.length ? i + 1 : 0
  }
  save()
  notify({ screen: race.status, record, run: race })
}

function tick(now) {
  if (!active()) return
  // A delayed frame during shader compilation must not consume a reaction window.
  const dt = last ? Math.min(0.09, Math.max(0, (now - last) / 1000)) : 0
  last = now
  if (snapshot.screen === 'countdown') {
    remaining -= dt
    const count = Math.ceil(remaining / 0.58)
    if (count <= 0) {
      race.drive.paused = false
      sound.start(race.drive)
      sound.cue('go')
      notify({ screen: 'race', count: 0 })
      praise('GO!')
    } else if (count !== snapshot.count) {
      sound.cue('tick')
      notify({ count })
    }
  } else {
    const previous = race.passed,
      near = race.nearMisses
    stepRace(race, dt)
    draw(dt)
    if (race.nearMisses !== near) {
      sound.cue('close')
      praise('CLOSE CALL +150')
    }
    if (previous !== race.passed) updateHud()
    if (race.status !== 'running') return finish()
  }
  updateHud()
  frame = requestAnimationFrame(tick)
}

async function start(index = settings.level) {
  if (!levels[index]) return
  unlock()
  resetClock()
  sound.stop()
  settings.level = index
  save()
  const ticket = ++loading
  notify({ screen: 'loading', run: null })
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  try {
    const [{ createScene }, { createHighway }] = await importStage()
    if (ticket !== loading) return
    if (!stage) {
      stage = createScene(canvas)
      stage.prepareDrive(createHighway)
    }
    race = createRace(index)
    race.drive.paused = true
    draw()
    // Wait for the first 3D frame before starting the countdown.
    await new Promise((r) => requestAnimationFrame(r))
    if (ticket !== loading) return
    remaining = 3 * 0.58
    sound.cue('tick')
    notify({ screen: 'countdown', count: 3, run: race })
    if (document.hidden) pause()
    else frame = requestAnimationFrame(tick)
  } catch (err) {
    console.error(err)
    if (ticket === loading) notify({ screen: 'error' })
  }
}

function pause() {
  if (!active()) return
  resetClock()
  race.drive.paused = true
  sound.pause(true)
  notify({ screen: 'pause', pausedFrom: snapshot.screen })
}
function resume() {
  if (snapshot.screen !== 'pause') return
  unlock()
  if (snapshot.pausedFrom === 'race') {
    race.drive.paused = false
    sound.pause(false)
  }
  notify({ screen: snapshot.pausedFrom })
  last = 0
  frame = requestAnimationFrame(tick)
}
function move(dir) {
  if (snapshot.screen === 'race') steer(race, dir)
  else if (snapshot.screen === 'countdown' && !race.move) {
    race.drive.paused = false
    steer(race, dir)
    race.drive.paused = true
  }
}
function menu(screen = 'home') {
  ++loading
  resetClock()
  sound.stop()
  race = null
  notify({ screen, run: null, count: 0 })
}
function camera() {
  settings.cockpit = !settings.cockpit
  save()
  notify()
  if (race) draw()
  last = 0
}
function toggleAudio() {
  settings.audible = !settings.audible
  save()
  unlock()
  sound.cue('tap')
  notify()
}

function keydown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const screen = snapshot.screen
  const key = e.key.toLowerCase()
  if (active() && (key === 'arrowleft' || key === 'arrowright')) {
    e.preventDefault()
    const dir = steerKey(e)
    if (dir) move(dir)
    return
  }
  if (e.repeat) return
  if (key === 'm') return toggleAudio()
  if (key === 'c' && (active() || screen === 'pause' || screen === 'home')) return camera()
  if (key === 'escape' || key === 'p' || key === ' ') {
    if (key === ' ' && e.target.closest?.('button')) return
    e.preventDefault()
    if (active()) pause()
    else if (screen === 'pause') resume()
    else if (key === 'escape') menu()
    else if (screen === 'home') start()
  }
  if (key === 'r' && race) start(race.index)
  if (key === 'enter' && !e.target.closest?.('button')) {
    if (screen === 'pause') resume()
    else if (screen === 'home' || screen === 'crash' || screen === 'clear') start()
  }
}

function attach(node) {
  canvas = node
  const resize = new ResizeObserver(() => {
    if (stage && race) draw()
  })
  resize.observe(node)
  const abort = new AbortController()
  const listen = (object, event, fn) => object.addEventListener(event, fn, { signal: abort.signal })
  listen(window, 'keydown', keydown)
  listen(window, 'blur', pause)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) pause()
  })
  listen(node, 'webglcontextlost', () => {
    resetClock()
    sound.stop()
    notify({ screen: 'error' })
  })
  // Fetch the 3D modules while the player looks at the menu.
  importStage().catch(() => {
    modules = null
  })
  return () => {
    abort.abort()
    resize.disconnect()
    resetClock()
    stage?.dispose()
    sound.stop()
  }
}

export const game = { attach, start, pause, resume, move, menu, camera, toggleAudio }

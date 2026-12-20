import { createDriveAudio } from './drive/audio.js'

let ctx, output, drive, crunch
let enabled = false
let paused = false
const playing = new Set()
const audible = () => enabled && !document.hidden

function sync() {
  if (!ctx) return
  if (!audible()) {
    drive?.audio?.setActive(false)
    output.gain.value = 0
    for (const node of playing) node.stop()
    playing.clear()
    ctx.suspend().catch(() => {})
    return
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  output.gain.value = 0.85
  if (!drive) return

  if (!drive.audio && !paused && ctx.createStereoPanner) {
    // All vehicles stay in their original traffic lanes throughout the run.
    const lanes = new Map()
    for (const spot of drive.spots) {
      if (!lanes.has(spot.z)) lanes.set(spot.z, [])
      lanes.get(spot.z).push(spot)
    }
    // A missing engine sample still leaves tires, traffic and cues audible.
    drive.audio = createDriveAudio([...lanes.values()], () => {}, ctx, output)
  }
  drive.audio?.setActive(!paused)
}

function enable(value) {
  enabled = !!value
  if (enabled && !ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      ctx = new Audio()
      output = ctx.createGain()
      output.connect(ctx.destination)
      document.addEventListener('visibilitychange', sync)
    } catch {
      ctx = null
      return
    }
  }
  sync()
}

function stop() {
  if (drive?.audio) {
    drive.audio.close()
    drive.audio = null
  }
  drive = null
}

function start(next) {
  stop()
  drive = next
  paused = false
  sync()
}

function pause(value) {
  paused = !!value
  sync()
}

// Each note has its own short envelope, including the filtered noise
// transients that follow the low impact on a collision.
function play(source, destination, time, duration, volume) {
  const envelope = ctx.createGain()
  envelope.gain.setValueAtTime(0, time)
  envelope.gain.linearRampToValueAtTime(volume, time + 0.005)
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration)
  destination.connect(envelope).connect(output)
  playing.add(source)
  source.onended = () => playing.delete(source)
  source.start(time)
  source.stop(time + duration)
}

function cue(name) {
  if (!ctx || !audible()) return
  const now = ctx.currentTime
  function tone(hz, duration, volume, delay = 0, end = hz) {
    const oscillator = ctx.createOscillator()
    oscillator.type = 'triangle'
    oscillator.frequency.setValueAtTime(hz, now + delay)
    oscillator.frequency.exponentialRampToValueAtTime(end, now + delay + duration)
    play(oscillator, oscillator, now + delay, duration, volume)
  }
  switch (name) {
    case 'tap':
      tone(690, 0.085, 0.07, 0, 390)
      break
    case 'tick':
      tone(440, 0.2, 0.13)
      break
    case 'go':
      tone(880, 0.42, 0.16)
      tone(1320, 0.32, 0.04)
      break
    case 'close':
      tone(980, 0.14, 0.065, 0, 1540)
      break
    case 'clear':
      ;[523, 659, 784, 1047].forEach((hz, i) => tone(hz, 0.46, 0.105, i * 0.086))
      break
    case 'crash':
      tone(146, 0.5, 0.36, 0, 30)
      if (!crunch) {
        crunch = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate)
        const samples = crunch.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      for (const [delay, hz, level] of [
        [0, 2400, 0.53],
        [0.057, 930, 0.44],
        [0.11, 3600, 0.13],
      ]) {
        const burst = ctx.createBufferSource()
        burst.buffer = crunch
        const filter = ctx.createBiquadFilter()
        filter.frequency.setValueAtTime(hz, now + delay)
        filter.frequency.exponentialRampToValueAtTime(120, now + delay + 0.32)
        play(burst, burst.connect(filter), now + delay, 0.4, level)
      }
      break
  }
}

export const sound = { enable, start, pause, stop, cue }

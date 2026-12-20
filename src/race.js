// World coordinates follow Pearl Garage: forward is -X, driver's left is +Z.
// Keep simulation time independent of display refresh and the camera.
import { laneWidth } from './drive/route.js'
import { createConditions } from './drive/weather.js'

const hz = 120
const mphToMeters = 0.44704
const laneZ = (lane) => (1 - lane) * laneWidth
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))

// Highway station in metres, local hour, forecast roll. The clock and weather
// are fixed per course so retries get the same visibility and road conditions.
const courses = [
  ['Liberty Run', 1170, 10, 0.1],
  ['Boardwalk', 2630, 15, 0.2],
  ['Ocean Parkway', 3760, 8, 0.48],
  ['Brooklyn Bridge', 5920, 17.9, 0.14],
  ['Sandy Hook', 18120, 11, 0.51],
  ['Port Newark', 21180, 14, 0.76],
  ['Meadowlands', 24270, 6.1, 0.26],
  ['Palisades', 27440, 16, 0.15],
  ['Newark Airport', 22120, 20, 0.38],
  ['Belt Parkway', 2100, 12, 0.86],
  ['Jersey Shore', 19110, 17.95, 0.08],
  ['Prospect Park', 4400, 13, 0.45],
  ['Fort Lee', 26120, 21, 0.11],
  ['Denville', 14400, 9, 0.89],
  ['Verrazzano', 900, 18.1, 0.15],
  ['Hudson Cliffs', 28420, 11, 0.65],
  ['NJ Turnpike', 20350, 22, 0.49],
  ['Coney Island', 1860, 16, 0.87],
  ['Brooklyn Heights', 4950, 5.95, 0.08],
  ['Manhattan Rush', 5490, 23, 0.21],
]

export const levels = courses.map(([name, start, hour, roll], index) => {
  const date = new Date(2026, 5, 15, Math.floor(hour), Math.round((hour % 1) * 60))
  const sky = createConditions(date.getTime(), roll)
  const waves = 9 + index + Math.floor((index * index) / 29)
  return {
    name,
    start,
    weather: sky.weather,
    sky,
    mph: 72 + 2 * index,
    duration: 30 + index,
    waves,
    pairs: Math.floor((waves - 1) * (0.2 + (0.8 * index) / 19)),
    shiftTicks: Math.round(51 - index * 0.65),
    closing: 15.5 + index * 0.62,
  }
})

// Plan one playable line first. Each row closes the previous escape lane.
// Later courses demand two consecutive moves, with extra room between
// rows for those switches. The opening lets the player pick either side.
function makeWaves(level, index, random) {
  let previous = 1,
    side = random() < 0.5 ? 0 : 2
  let total = 0
  const count = level.waves
  const pairsThrough = (n) => Math.floor((n * level.pairs) / (count - 1))
  const waves = Array.from({ length: count }, (_, i) => {
    let safe
    if (previous === 1) {
      safe = side
      if (i < 4 || random() < 0.7) side = 2 - side
    } else if (index > 4 && i >= 3 && random() < 0.08 + 0.024 * index) {
      safe = 2 - previous
    } else safe = 1
    const lanes = [previous]
    if (i > 0 && pairsThrough(i) > pairsThrough(i - 1)) lanes.push(3 - previous - safe)
    if (i > 0) total += 0.94 + random() * 0.12 + (Math.abs(safe - previous) === 2 ? 0.3 : 0)
    previous = safe
    return { at: total, safe, lanes }
  })
  const first = 3.15 - index * 0.04
  for (const wave of waves) wave.at = first + ((level.duration - 1.25 - first) * wave.at) / total
  return waves
}

// The renderer builds its wheel rigs and light buffers once, so slot count
// and vehicle type at every index stay identical across levels and retries.
const fleet = [
  'car',
  'car',
  'pickup',
  'car',
  'van',
  'car',
  'car',
  'box',
  'car',
  'car',
  'van',
  'car',
]
const maxSlots = levels.at(-1).waves * 2
const dimensions = {
  car: [
    [4.92, 1.84],
    [4.97, 1.86],
    [4.695, 1.866],
    [4.39, 1.825],
  ],
  pickup: [[5.6, 2.02]],
  van: [[6.2, 2.03]],
  box: [[8, 2.38]],
  semi: [[21, 2.58]],
}

function vehicle(kind, style, z, speed) {
  const variants = dimensions[kind]
  const [length, width] = variants[style % variants.length]
  return {
    kind,
    style,
    speed,
    z,
    x: 0,
    y: 0,
    yaw: 0,
    pitch: 0,
    blink: 0,
    braking: false,
    hidden: false,
    travel: 0,
    halfLength: length / 2,
    halfWidth: width / 2,
  }
}

function makeTraffic(level, waves, random) {
  const speed = level.mph * mphToMeters
  const cruise = speed - level.closing
  const spots = []
  for (const wave of waves) {
    for (const lane of wave.lanes) {
      const kind = fleet[spots.length % fleet.length]
      const car = vehicle(kind, Math.floor(random() * 13), laneZ(lane), cruise)
      spots.push(
        Object.assign(car, {
          at: wave.at,
          stagger: (random() - 0.5) * 3.6,
          phase: random() * Math.PI * 2,
          nearest: Infinity,
          passed: false,
        }),
      )
    }
  }
  const obstacles = spots.length
  while (spots.length < maxSlots) {
    const car = vehicle(fleet[spots.length % fleet.length], 0, 0, cruise)
    car.hidden = true
    spots.push(car)
  }
  // Traffic already behind Pearl is visible in the mirrors on the opening
  // straight. Keep oncoming vehicles across the concrete median.
  for (const lane of [0, 1, 2]) {
    const car = vehicle('car', Math.floor(random() * 12), laneZ(lane), cruise)
    car.origin = 11 + random() * 24
    spots.push(car)
  }
  for (let lane = 0; lane < 3; lane++) {
    for (let i = 0; i < 8; i++) {
      const kind = lane === 2 && i % 4 === 0 ? 'semi' : fleet[(i + 3 * lane) % fleet.length]
      const car = vehicle(kind, Math.floor(random() * 12), 9 + lane * laneWidth, -29 + lane * 4)
      car.origin = i * 70 + random() * 28 + lane * 17
      spots.push(car)
    }
  }
  return { spots, obstacles }
}

export function createRace(index = 0) {
  if (!Number.isInteger(index) || !levels[index]) throw new RangeError('Unknown level')
  const level = levels[index]
  let seed = 453781 + index * 99991
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const waves = makeWaves(level, index, random)
  const { spots, obstacles } = makeTraffic(level, waves, random)
  const drive = {
    game: true,
    preset: 'chase',
    tour: null,
    paused: false,
    reduced: false,
    elapsed: 0,
    distance: level.start,
    wheelDistance: 0,
    offset: 0,
    yaw: 0,
    steering: 0,
    pitch: 0,
    signal: 0,
    blink: 0,
    throttle: 0.62,
    foot: 0,
    transfer: 0,
    braking: false,
    brake: 0,
    load: 0,
    speed: level.mph * mphToMeters,
    mph: level.mph,
    cover: 0,
    spots,
    intersection: { age: -1, active: false, walk: 0, color: 'green' },
    conditions: { ...level.sky },
  }
  const race = {
    index,
    level,
    waves,
    drive,
    obstacles,
    status: 'running',
    lane: 1,
    move: null,
    queued: 0,
    tick: 0,
    remainder: 0,
    progress: 0,
    passed: 0,
    nearMisses: 0,
    score: 0,
  }
  placeTraffic(race)
  return race
}

// -1 for left, +1 for right. Buffer one press to cross two lanes cleanly.
export function steer(race, direction) {
  if (
    race.status !== 'running' ||
    race.drive.paused ||
    race.queued ||
    Math.abs(direction) !== 1 ||
    typeof direction !== 'number'
  )
    return false
  const to = race.lane + direction
  if (to < 0 || to > 2) return false
  if (race.move) race.queued = direction
  else {
    race.move = { from: race.lane, started: race.tick }
    race.lane = to
  }
  return true
}

function position(race) {
  if (!race.move) return
  const { drive, move, level, lane } = race
  const t = clamp((race.tick - move.started) / level.shiftTicks, 0, 1)
  const sign = move.from - lane
  drive.offset = laneZ(move.from) + sign * laneWidth * t * t * (3 - 2 * t)
  drive.yaw = sign * 0.09 * 4 * t * (1 - t)
  drive.steering = sign * 0.38 * Math.sin(2 * Math.PI * t)
  drive.signal = drive.blink = sign
  if (t === 1) {
    drive.offset = laneZ(lane)
    drive.signal = drive.blink = drive.steering = drive.yaw = 0
    race.move = null
    const next = race.queued
    race.queued = 0
    if (next) steer(race, next)
  }
}

// Four separating axes for the yawed RAV4 and an aligned vehicle. Slightly
// inset Pearl's corners so a brush of the mirror still earns a close call.
function clearance(spot, offset, c, s) {
  const { x, halfLength: l, halfWidth: w } = spot
  const z = spot.z - offset,
    a = Math.abs(s)
  const length = 2.18,
    width = 0.85
  return Math.max(
    Math.abs(x) - l - length * c - width * a,
    Math.abs(z) - w - length * a - width * c,
    Math.abs(x * c - z * s) - length - l * c - w * a,
    Math.abs(x * s + z * c) - width - l * a - w * c,
  )
}

function placeTraffic(race) {
  const { drive, obstacles, level } = race
  const { elapsed: t, offset, yaw, spots, speed } = drive
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const cruise = speed - level.closing
  for (let i = 0; i < obstacles; i++) {
    const car = spots[i]
    const age = t - car.at
    if (Math.abs(age * level.closing) > 250) {
      car.hidden = true
      continue
    }
    car.hidden = false
    // Mild variations in cruise speed keep adjacent cars staggered, with
    // bounded drift so an opening can never close up unexpectedly.
    const phase = car.phase + t * 0.65
    const drift = 1.75 * Math.sin(phase)
    car.travel = cruise * t + drift
    car.speed = cruise + 1.75 * 0.65 * Math.cos(phase)
    car.x = age * level.closing + car.stagger - drift
    if (car.passed || car.x < -car.halfLength - 3) continue
    const gap = clearance(car, offset, c, s)
    if (gap < 0) {
      race.status = 'crash'
      drive.braking = true
      drive.brake = 1
      drive.throttle = 0
      continue
    }
    car.nearest = Math.min(car.nearest, gap)
    if (car.x > car.halfLength + 2.35) {
      car.passed = true
      race.passed++
      race.score += 100
      if (car.nearest < 0.58) {
        race.nearMisses++
        race.score += 150
      }
    }
  }
  for (let i = maxSlots; i < spots.length; i++) {
    const car = spots[i]
    car.travel = car.speed * t
    const x = car.origin + speed * t - car.travel
    car.x = car.speed < 0 ? ((x + 280) % 560) - 280 : x
    car.hidden = car.x > 250 && car.speed > 0
  }
}

export function stepRace(race, dt) {
  const { drive, level } = race
  if (race.status !== 'running' || drive.paused || !(dt > 0) || !Number.isFinite(dt)) return race
  const ticks = dt * hz + race.remainder
  const steps = Math.floor(ticks + 1e-9)
  race.remainder = ticks - steps
  for (let i = 0; i < steps && race.status === 'running'; i++) {
    race.tick++
    drive.elapsed = race.tick / hz
    race.progress = drive.elapsed / level.duration
    drive.wheelDistance = drive.elapsed * drive.speed
    drive.distance = level.start + drive.wheelDistance
    drive.conditions.cloudShift = (level.sky.phase + drive.elapsed * 0.00038) % 1
    position(race)
    placeTraffic(race)
    if (race.progress >= 1 && race.status === 'running') race.status = 'clear'
  }
  return race
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels, createRace, steer, stepRace } from './race.js'
import { laneWidth } from './drive/route.js'

// Follow the known clear line using only the public player commands, never
// assigning Pearl a position. Center each change between successive waves.
function runCourse(index, frameTime) {
  const race = createRace(index)
  const slots = race.drive.spots.slice()
  let next = 0
  while (race.status === 'running') {
    const wave = race.waves[next]
    if (wave) {
      const previous = race.waves[next - 1]?.at ?? 0
      const count = Math.abs(wave.safe - race.lane)
      const start = (previous + wave.at - (count * race.level.shiftTicks) / 120) * 0.5
      if (race.drive.elapsed >= start) {
        const direction = Math.sign(wave.safe - race.lane)
        for (let i = 0; i < count; i++) assert.ok(steer(race, direction))
        next++
      }
    }
    stepRace(race, frameTime)
    if (!race.drive.paused && race.drive.elapsed > race.level.duration) assert.fail('missed finish')
  }
  assert.equal(race.status, 'clear', race.level.name)
  assert.equal(race.progress, 1)
  assert.equal(race.drive.elapsed, race.level.duration)
  assert.equal(race.passed, race.level.waves + race.level.pairs)
  assert.equal(race.score, 100 * race.passed + 150 * race.nearMisses)
  assert.ok(slots.every((slot, n) => slot === race.drive.spots[n]))
  return race
}

test('all twenty levels raise speed and traffic density, with tighter timing', () => {
  assert.equal(levels.length, 20)
  assert.equal(new Set(levels.map((level) => level.name)).size, 20)
  const roster = createRace(0).drive.spots.map((s) => s.kind)
  let rowsPerSecond = 0,
    carsPerSecond = 0,
    previousSpeed = 0
  for (const [index, level] of levels.entries()) {
    const race = createRace(index)
    assert.ok(level.mph > previousSpeed)
    assert.ok(level.waves / level.duration > rowsPerSecond)
    assert.ok(race.obstacles / level.duration > carsPerSecond)
    assert.deepEqual(
      race.drive.spots.map((s) => s.kind),
      roster,
    )
    assert.ok(race.waves.every((wave) => wave.lanes.length < 3 && !wave.lanes.includes(wave.safe)))
    previousSpeed = level.mph
    rowsPerSecond = level.waves / level.duration
    carsPerSecond = race.obstacles / level.duration
  }
})

test('every level can be cleared with lane inputs alone at 20 and 60 fps', () => {
  for (const index of levels.keys()) {
    const slow = runCourse(index, 1 / 20)
    const fast = runCourse(index, 1 / 60)
    assert.equal(slow.drive.distance, fast.drive.distance)
    assert.deepEqual(slow.waves, fast.waves)
  }
})

test('both edges stop further steering and one queued move permits a double cut', () => {
  for (const direction of [-1, 1]) {
    const race = createRace()
    assert.ok(steer(race, direction))
    assert.ok(!steer(race, direction))
    stepRace(race, 0.2)
    assert.ok(Math.abs(race.drive.offset) > 0 && Math.abs(race.drive.offset) < laneWidth)
    stepRace(race, 0.3)
    assert.equal(race.drive.offset, -direction * laneWidth)
    assert.equal(race.drive.yaw, 0)
    assert.ok(steer(race, -direction))
    assert.ok(steer(race, -direction))
    assert.ok(!steer(race, direction))
    stepRace(race, 1)
    assert.equal(race.drive.offset, direction * laneWidth)
    assert.equal(race.move, null)
    assert.equal(race.queued, 0)
  }
})

test('a close cut earns a single bonus and a later cut hits the car mid-shift', () => {
  const race = createRace(0)
  stepRace(race, 2.5)
  steer(race, -1)
  stepRace(race, 1.5)
  assert.equal(race.status, 'running')
  assert.equal(race.nearMisses, 1)
  assert.equal(race.score, 250)
  stepRace(race, 0.5)
  assert.equal(race.score, 250)
  const late = createRace(0)
  stepRace(late, 2.6)
  steer(late, -1)
  stepRace(late, 1.5)
  assert.equal(late.status, 'crash')
  assert.ok(late.drive.offset > 0 && late.drive.offset < laneWidth)
  assert.equal(late.score, 0)
})

test('pause, collision and finish all freeze time, score, traffic and input', () => {
  const paused = createRace()
  paused.drive.paused = true
  const crashed = createRace()
  stepRace(crashed, 10)
  assert.equal(crashed.status, 'crash')
  assert.ok(crashed.drive.elapsed < crashed.waves[0].at)
  for (const race of [paused, crashed, runCourse(19, 1 / 30)]) {
    const before = structuredClone(race)
    assert.ok(!steer(race, -1))
    stepRace(race, 1)
    assert.deepEqual(race, before)
  }
})

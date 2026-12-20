import { test } from 'node:test'
import assert from 'node:assert/strict'
import { steerKey, swipe } from './controls.js'

test('one left or right keypress gives one lane input', () => {
  assert.equal(steerKey({ key: 'ArrowLeft' }), -1)
  assert.equal(steerKey({ key: 'ArrowRight' }), 1)
  for (const other of [
    { key: 'ArrowLeft', repeat: true },
    { key: 'ArrowUp' },
    { key: 'ArrowRight', altKey: true },
  ])
    assert.equal(steerKey(other), 0)
})
test('fast swipes and long drags send one direction, taps and vertical gestures do nothing', () => {
  const moves = []
  const g = swipe((n) => moves.push(n))
  const event = (x, y = 0, id = 1) => ({
    clientX: x,
    clientY: y,
    isPrimary: true,
    button: 0,
    pointerId: id,
    currentTarget: {},
  })
  g.onPointerDown(event(10))
  g.onPointerMove(event(36, 6))
  assert.deepEqual(moves, [1])
  g.onPointerMove(event(80))
  g.onPointerUp(event(120))
  g.onPointerDown(event(52))
  g.onPointerUp(event(22))
  g.onPointerDown(event(120))
  g.onPointerMove(event(82, 2, 4))
  g.onPointerUp(event(110))
  g.onPointerDown(event(20))
  g.onPointerMove(event(38, 40))
  g.onPointerUp(event(100))
  g.onPointerDown(event(120))
  g.onPointerCancel(event(100))
  g.onPointerUp(event(20))
  assert.deepEqual(moves, [1, -1])
})

// Use the first decisive horizontal motion, without waiting for a finger to
// lift. A long flick and its pointerup event should still mean just one lane.
export function swipe(onMove) {
  let gesture = null
  const move = (e) => {
    if (!gesture || gesture.id !== e.pointerId) return
    const x = e.clientX - gesture.x,
      y = e.clientY - gesture.y
    if (Math.abs(y) > 22 && Math.abs(y) > Math.abs(x)) {
      gesture = null
    } else if (Math.abs(x) >= 24 && Math.abs(x) > 1.25 * Math.abs(y)) {
      gesture = null
      onMove(Math.sign(x))
    }
  }
  const cancel = (e) => {
    if (gesture?.id === e.pointerId) gesture = null
  }
  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture?.(e.pointerId)
    },
    onPointerMove: move,
    onPointerUp(e) {
      move(e)
      cancel(e)
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  }
}

export function steerKey(e) {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return 0
  return e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
}

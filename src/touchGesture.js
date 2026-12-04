export const createTouchGesture = () => ({ pointers: [], suppressed: false, pendingEdits: [] });

// Pointer-down tools (placement, erasing, closing a polygon) must wait until
// release: a second finger can still turn this contact into a camera gesture.
export function queueTouchEdit(gesture, edit) {
  return gesture.pointers.length === 1 && !gesture.suppressed
    ? { ...gesture, pendingEdits: [...gesture.pendingEdits, edit] }
    : gesture;
}

const centroid = pointers => ({
  x: pointers.reduce((sum, p) => sum + p.x, 0) / pointers.length,
  y: pointers.reduce((sum, p) => sum + p.y, 0) / pointers.length,
});

// Points use the root SVG coordinate system, so camera movement follows the
// screen at every canvas size and zoom. Adding/removing contacts rebases the
// centroid without moving the camera; suppression lasts until ALL contacts end.
export function advanceTouchGesture(gesture, phase, pointer) {
  const index = gesture.pointers.findIndex(p => p.pointerId === pointer.pointerId);
  const tracked = phase === 'down' || index !== -1;
  let pointers = gesture.pointers;
  if (phase === 'down' && index === -1) pointers = [...pointers, pointer];
  if (phase === 'move' && index !== -1) pointers = pointers.map((p, i) => i === index ? pointer : p);
  if ((phase === 'up' || phase === 'cancel') && index !== -1) pointers = pointers.filter((_, i) => i !== index);

  const suppressed = gesture.suppressed || pointers.length >= 2 || (phase === 'cancel' && tracked);
  let delta = null;
  if (phase === 'move' && tracked && suppressed && pointers.length >= 2) {
    const before = centroid(gesture.pointers), after = centroid(pointers);
    delta = { x: after.x - before.x, y: after.y - before.y };
  }
  return {
    gesture: {
      pointers,
      suppressed: pointers.length > 0 && suppressed,
      pendingEdits: suppressed || pointers.length === 0 ? [] : gesture.pendingEdits,
    },
    startedPan: !gesture.suppressed && pointers.length >= 2,
    panning: suppressed && pointers.length >= 2,
    suppressEdit: !tracked || suppressed,
    delta,
    edits: phase === 'up' && tracked && !suppressed ? gesture.pendingEdits : [],
  };
}

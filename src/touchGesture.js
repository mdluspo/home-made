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
const spread = (pointers, center) => Math.sqrt(pointers.reduce((sum, p) => sum + (p.x - center.x) ** 2 + (p.y - center.y) ** 2, 0) / pointers.length);

export function transformTouchView(view, transform) {
  const zoom = Math.max(.2, Math.min(3, view.zoom * transform.scale)), ratio = zoom / view.zoom;
  // Keep the world point under the fingers fixed while zooming and panning.
  return {zoom, camera: {
    x: transform.after.x - 540 + ratio * (view.camera.x + 540 - transform.before.x),
    y: transform.after.y - 385 + ratio * (view.camera.y + 385 - transform.before.y),
  }};
}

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
  let delta = null, transform = null;
  if (phase === 'move' && tracked && suppressed && pointers.length >= 2) {
    const before = centroid(gesture.pointers), after = centroid(pointers);
    delta = { x: after.x - before.x, y: after.y - before.y };
    const oldSpread = spread(gesture.pointers, before), newSpread = spread(pointers, after);
    transform = {before, after, scale: oldSpread > .01 && newSpread > .01 ? newSpread / oldSpread : 1};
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
    transform,
    edits: phase === 'up' && tracked && !suppressed ? gesture.pendingEdits : [],
  };
}

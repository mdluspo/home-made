import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceTouchGesture,createTouchGesture,queueTouchEdit} from '../src/touchGesture.js';
import {recordHistory} from '../src/history.js';

const pointer = (pointerId, x = 0, y = 0) => ({pointerId, x, y});
const advance = (gesture, phase, id, x, y) => advanceTouchGesture(gesture, phase, pointer(id, x, y));
const down = (gesture, id, x, y) => advance(gesture, 'down', id, x, y).gesture;

test('one finger stays an edit at any swipe distance and releases its deferred action once', () => {
  const edit = home => ({...home, opening: true});
  let gesture = down(createTouchGesture(), 1, 10, 20);
  gesture = queueTouchEdit(gesture, edit);
  const move = advance(gesture, 'move', 1, 500, 600);
  assert.equal(move.suppressEdit, false);
  assert.equal(move.panning, false);
  assert.equal(move.delta, null);
  const up = advance(move.gesture, 'up', 1, 500, 600);
  assert.deepEqual(up.edits, [edit]);
  assert.equal(up.suppressEdit, false);
  assert.deepEqual(up.gesture, createTouchGesture());
  assert.deepEqual(advance(up.gesture, 'up', 1).edits, []);
});

test('the second contact immediately takes over without moving the camera or releasing edits', () => {
  const single = queueTouchEdit(down(createTouchGesture(), 1, 10, 20), () => {});
  const second = advance(single, 'down', 2, 300, 400);
  assert.equal(second.startedPan, true);
  assert.equal(second.suppressEdit, true);
  assert.equal(second.panning, true);
  assert.equal(second.delta, null);
  assert.deepEqual(second.edits, []);
  assert.deepEqual(second.gesture.pendingEdits, []);
  assert.equal(single.pendingEdits.length, 1, 'previous state remains immutable');
});

test('camera follows the centroid in root SVG units, independent of scene zoom', () => {
  const start = down(down(createTouchGesture(), 1, 100, 200), 2, 300, 400);
  const a = advance(start, 'move', 1, 140, 180);
  const b = advance(a.gesture, 'move', 2, 340, 380);
  assert.deepEqual(a.delta, {x: 20, y: -10});
  assert.deepEqual(b.delta, {x: 20, y: -10});
  assert.deepEqual({x: a.delta.x + b.delta.x, y: a.delta.y + b.delta.y}, {x: 40, y: -20});
  assert.deepEqual(start.pointers, [pointer(1, 100, 200), pointer(2, 300, 400)]);
});

test('a stationary hold or symmetric pinch does not drift the camera', () => {
  const start = down(down(createTouchGesture(), 1, 100, 100), 2, 200, 100);
  assert.deepEqual(advance(start, 'move', 1, 100, 100).delta, {x: 0, y: 0});
  const a = advance(start, 'move', 1, 80, 100);
  const b = advance(a.gesture, 'move', 2, 220, 100);
  assert.equal(a.delta.x + b.delta.x, 0);
  assert.equal(a.delta.y + b.delta.y, 0);
});

test('either lift order suppresses the remaining finger until every contact ends', () => {
  for (const first of [1, 2]) {
    const remaining = first === 1 ? 2 : 1;
    const start = down(down(createTouchGesture(), 1), 2);
    const lifted = advance(start, 'up', first);
    assert.equal(lifted.suppressEdit, true);
    assert.equal(lifted.panning, false);
    const moved = advance(lifted.gesture, 'move', remaining, 800, 700);
    assert.equal(moved.suppressEdit, true);
    assert.equal(moved.delta, null);
    assert.equal(queueTouchEdit(moved.gesture, () => {}), moved.gesture);
    const ended = advance(moved.gesture, 'up', remaining);
    assert.equal(ended.suppressEdit, true, 'the final up cannot finish an old edit');
    assert.deepEqual(ended.gesture, createTouchGesture());
    assert.equal(advance(ended.gesture, 'down', 3).suppressEdit, false);
  }
});

test('adding a third finger or replacing a lifted finger rebases without jumps', () => {
  const start = down(down(createTouchGesture(), 1, 10, 20), 2, 30, 40);
  const added = advance(start, 'down', 3, 900, 900);
  assert.equal(added.startedPan, false);
  assert.equal(added.delta, null);
  const moved = advance(added.gesture, 'move', 3, 930, 960);
  assert.deepEqual(moved.delta, {x: 10, y: 20});
  const removed = advance(moved.gesture, 'up', 3);
  assert.equal(removed.delta, null);
  assert.equal(removed.panning, true);
  const one = advance(removed.gesture, 'up', 1);
  const replaced = advance(one.gesture, 'down', 4, -1000, -2000);
  assert.equal(replaced.suppressEdit, true);
  assert.equal(replaced.delta, null);
  assert.deepEqual(advance(replaced.gesture, 'move', 4, -980, -1960).delta, {x: 10, y: 20});
});

test('pointer cancellation or lost capture discards a pending placement', () => {
  const start = queueTouchEdit(down(createTouchGesture(), 1), () => {});
  const cancelled = advance(start, 'cancel', 1);
  assert.equal(cancelled.suppressEdit, true);
  assert.deepEqual(cancelled.edits, []);
  assert.deepEqual(cancelled.gesture, createTouchGesture());
});

test('cancelled contacts leave every remaining contact suppressed', () => {
  const start = down(down(down(createTouchGesture(), 1), 2), 3);
  const cancelled = advance(start, 'cancel', 2);
  assert.equal(cancelled.panning, true);
  const one = advance(cancelled.gesture, 'up', 1);
  assert.equal(advance(one.gesture, 'move', 3, 200, 300).suppressEdit, true);
  assert.deepEqual(advance(one.gesture, 'cancel', 3).gesture, createTouchGesture());
});

test('unknown and duplicate pointer events cannot flush or steal a single-finger edit', () => {
  const edit = () => {};
  const start = queueTouchEdit(down(createTouchGesture(), 1, 10, 20), edit);
  for (const phase of ['move', 'up', 'cancel']) {
    const result = advance(start, phase, 99, 500, 500);
    assert.equal(result.suppressEdit, true);
    assert.equal(result.delta, null);
    assert.deepEqual(result.edits, []);
    assert.deepEqual(result.gesture, start);
  }
  const duplicate = advance(start, 'down', 1, 500, 500);
  assert.deepEqual(duplicate.gesture, start);
  assert.equal(duplicate.startedPan, false);
  assert.deepEqual(advance(duplicate.gesture, 'up', 1).edits, [edit]);
});

test('two-finger takeover never creates an undo entry or clears redo for pointer-down tools', () => {
  for (const kind of ['opening', 'stairs', 'eraser', 'close polygon']) {
    const home = {kind, changed: false}, history = {past: ['older'], future: ['redo']};
    let current = home, currentHistory = history;
    const edit = h => ({...h, changed: true});
    let gesture = queueTouchEdit(down(createTouchGesture(), 1), edit);
    for (const [phase, id] of [['down', 2], ['up', 1], ['up', 2]]) {
      const result = advance(gesture, phase, id);
      gesture = result.gesture;
      for (const update of result.edits) {
        currentHistory = recordHistory(currentHistory, current);
        current = update(current);
      }
    }
    assert.equal(current, home, kind);
    assert.equal(currentHistory, history, kind);
    const single = queueTouchEdit(down(gesture, 3), edit);
    for (const update of advance(single, 'up', 3).edits) {
      currentHistory = recordHistory(currentHistory, current);
      current = update(current);
    }
    assert.equal(current.changed, true);
    assert.deepEqual(currentHistory, {past: ['older', home], future: []});
  }
});

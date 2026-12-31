import test from "node:test";
import assert from "node:assert/strict";
import { createTetrisMode } from "./js/tetris-mode.js";

function createFakeContext() {
  const fills = [];
  let fillStyle = "";
  return {
    fills,
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(val) {
      fillStyle = val;
    },
    strokeStyle: "",
    lineWidth: 1,
    globalAlpha: 1,
    save() {},
    restore() {},
    translate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    strokeRect() {},
    clearRect() {
      fills.length = 0;
    },
    fillRect(x, y, w, h) {
      if (w === 28 && h === 28) {
        fills.push({ x: (x - 1) / 30, y: (y - 1) / 30, color: fillStyle });
      }
    }
  };
}

function createFakeElement(id = "") {
  const listeners = new Map();
  const captured = [];
  const released = [];
  const ctx = createFakeContext();
  return {
    id,
    width: 300,
    height: 600,
    textContent: "",
    dataset: {},
    captured,
    released,
    ctx,
    throwOnCapture: false,
    throwOnRelease: false,
    getContext() {
      return ctx;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) {
        fn({
          preventDefault() {},
          ...event
        });
      }
    },
    setPointerCapture(pointerId) {
      if (this.throwOnCapture) throw new Error("capture failed");
      captured.push(pointerId);
    },
    releasePointerCapture(pointerId) {
      if (this.throwOnRelease) throw new Error("release failed");
      released.push(pointerId);
    }
  };
}

function setupTetrisEnv(t) {
  const prevDocument = globalThis.document;
  const prevWindow = globalThis.window;
  const prevRandom = Math.random;
  const prevPerf = globalThis.performance;

  const elements = new Map([
    ["board", createFakeElement("board")],
    ["hold-canvas", createFakeElement("hold-canvas")],
    ["next-canvas", createFakeElement("next-canvas")],
    ["score", createFakeElement("score")],
    ["high-score", createFakeElement("high-score")],
    ["level", createFakeElement("level")],
    ["lines", createFakeElement("lines")]
  ]);

  const windowListeners = new Map();
  globalThis.document = {
    getElementById(id) {
      return elements.get(id);
    },
    querySelectorAll() {
      return [];
    }
  };
  globalThis.window = {
    matchMedia() {
      return { matches: false };
    },
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(fn);
    }
  };

  let now = 1000;
  Object.defineProperty(globalThis, "performance", {
    configurable: true,
    value: { now: () => now }
  });

  // Deterministic RNG whose first piece is not "O", so rotation changes cells.
  let seed = 7;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  t.after(() => {
    globalThis.document = prevDocument;
    globalThis.window = prevWindow;
    globalThis.Math.random = prevRandom;
    Object.defineProperty(globalThis, "performance", {
      configurable: true,
      value: prevPerf
    });
  });

  let onChangeCount = 0;
  const mode = createTetrisMode({
    onChange: () => {
      onChangeCount += 1;
    }
  });
  mode.activate();

  const board = elements.get("board");
  const getPieceCellsSnapshot = () => {
    board.ctx.fills.length = 0;
    mode.render();
    return board.ctx.fills.map(({ x, y }) => `${x},${y}`).sort();
  };

  return {
    mode,
    board,
    advanceTime: (ms) => {
      now += ms;
    },
    getOnChangeCount: () => onChangeCount,
    getPieceCellsSnapshot
  };
}

test("board tap captures and releases active pointer and rotates CW", (t) => {
  const { board, advanceTime, getOnChangeCount, getPieceCellsSnapshot } = setupTetrisEnv(t);
  const before = getPieceCellsSnapshot();

  board.dispatch("pointerdown", { pointerId: 1, clientX: 100, clientY: 100 });
  assert.deepEqual(board.captured, [1]);

  advanceTime(80);
  board.dispatch("pointerup", { pointerId: 1, clientX: 100, clientY: 100 });
  assert.deepEqual(board.released, [1]);
  assert.equal(getOnChangeCount(), 1);
  assert.notDeepEqual(getPieceCellsSnapshot(), before);
});

test("board ignores secondary pointers during an active gesture", (t) => {
  const { board, advanceTime, getOnChangeCount, getPieceCellsSnapshot } = setupTetrisEnv(t);
  const before = getPieceCellsSnapshot();

  board.dispatch("pointerdown", { pointerId: 1, clientX: 100, clientY: 100 });
  board.dispatch("pointerdown", { pointerId: 2, clientX: 220, clientY: 220 });
  assert.deepEqual(board.captured, [1]);

  board.dispatch("pointermove", { pointerId: 2, clientX: 180, clientY: 220 });
  board.dispatch("pointerup", { pointerId: 2, clientX: 180, clientY: 220 });
  board.dispatch("pointercancel", { pointerId: 2 });
  board.dispatch("lostpointercapture", { pointerId: 2 });
  assert.deepEqual(board.released, []);
  assert.equal(getOnChangeCount(), 0);
  assert.deepEqual(getPieceCellsSnapshot(), before);

  // Original pointer continues working relative to its original start (100, 100).
  board.dispatch("pointermove", { pointerId: 1, clientX: 130, clientY: 100 });
  assert.equal(getOnChangeCount(), 1);

  advanceTime(50);
  board.dispatch("pointerup", { pointerId: 1, clientX: 130, clientY: 100 });
  assert.deepEqual(board.released, [1]);
  // Swipe already happened, so release must not also rotate.
  assert.equal(getOnChangeCount(), 1);
});

test("pointercancel releases capture and resets active gesture", (t) => {
  const { board, advanceTime, getOnChangeCount } = setupTetrisEnv(t);

  board.dispatch("pointerdown", { pointerId: 5, clientX: 100, clientY: 100 });
  board.dispatch("pointercancel", { pointerId: 5 });
  assert.deepEqual(board.released, [5]);
  assert.equal(getOnChangeCount(), 0);

  // Subsequent gesture works cleanly.
  board.dispatch("pointerdown", { pointerId: 6, clientX: 100, clientY: 100 });
  advanceTime(50);
  board.dispatch("pointerup", { pointerId: 6, clientX: 100, clientY: 100 });
  assert.deepEqual(board.captured, [5, 6]);
  assert.deepEqual(board.released, [5, 6]);
  assert.equal(getOnChangeCount(), 1);
});

test("lostpointercapture clears gesture so board never stays stuck", (t) => {
  const { board, advanceTime, getOnChangeCount } = setupTetrisEnv(t);

  board.dispatch("pointerdown", { pointerId: 3, clientX: 100, clientY: 100 });
  board.dispatch("lostpointercapture", { pointerId: 3 });
  assert.deepEqual(board.released, []);

  // Old pointer move/up after capture loss are ignored.
  board.dispatch("pointermove", { pointerId: 3, clientX: 150, clientY: 100 });
  board.dispatch("pointerup", { pointerId: 3, clientX: 150, clientY: 100 });
  assert.equal(getOnChangeCount(), 0);

  // New gesture can start immediately.
  board.dispatch("pointerdown", { pointerId: 4, clientX: 100, clientY: 100 });
  advanceTime(60);
  board.dispatch("pointerup", { pointerId: 4, clientX: 100, clientY: 100 });
  assert.deepEqual(board.captured, [3, 4]);
  assert.deepEqual(board.released, [4]);
  assert.equal(getOnChangeCount(), 1);
});

test("deactivate clears active gesture and releases pointer capture", (t) => {
  const { mode, board, advanceTime, getOnChangeCount } = setupTetrisEnv(t);

  board.dispatch("pointerdown", { pointerId: 7, clientX: 100, clientY: 100 });
  mode.deactivate();
  assert.deepEqual(board.released, [7]);

  mode.activate();
  advanceTime(50);
  board.dispatch("pointerup", { pointerId: 7, clientX: 100, clientY: 100 });
  assert.equal(getOnChangeCount(), 0);
});

test("capture errors from synthetic pointers are ignored safely", (t) => {
  const { board, advanceTime, getOnChangeCount } = setupTetrisEnv(t);
  board.throwOnCapture = true;
  board.throwOnRelease = true;

  assert.doesNotThrow(() => {
    board.dispatch("pointerdown", { pointerId: 9, clientX: 100, clientY: 100 });
    advanceTime(50);
    board.dispatch("pointerup", { pointerId: 9, clientX: 100, clientY: 100 });
  });
  assert.equal(getOnChangeCount(), 1);
});

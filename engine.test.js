import test from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_COLS,
  BOARD_ROWS,
  LOCK_DELAY_MS,
  PIECE_TYPES,
  clearFullLines,
  createBag,
  createEmptyBoard,
  createGameState,
  getDropIntervalMs,
  getGhostY,
  getPieceCells,
  hardDrop,
  hasCollision,
  holdPiece,
  lockCurrentPiece,
  movePiece,
  rotatePiece,
  softDrop,
  tick
} from "./js/engine.js";

function seededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test("7-bag contains each tetromino exactly once", () => {
  const rng = seededRng(123);
  for (let i = 0; i < 10; i++) {
    const bag = createBag(rng);
    assert.equal(bag.length, 7);
    assert.deepEqual([...bag].sort(), [...PIECE_TYPES].sort());
  }
});

test("collision detection respects walls, floor, and occupied cells", () => {
  const board = createEmptyBoard();
  assert.equal(hasCollision(board, { type: "O", rotation: 0, x: -2, y: 0 }), true);
  assert.equal(hasCollision(board, { type: "O", rotation: 0, x: 8, y: 0 }), true);
  assert.equal(hasCollision(board, { type: "O", rotation: 0, x: 3, y: BOARD_ROWS - 1 }), true);
  assert.equal(hasCollision(board, { type: "O", rotation: 0, x: 3, y: 0 }), false);

  board[5][4] = "T";
  assert.equal(hasCollision(board, { type: "O", rotation: 0, x: 3, y: 4 }), true);
});

test("SRS wall kick moves I-piece off the left wall when rotating", () => {
  const state = createGameState({ rng: seededRng(1) });
  // Place vertical I-piece flush against the left wall (column 0)
  state.current = { type: "I", rotation: 3, x: -1, y: 5 };
  assert.equal(hasCollision(state.board, state.current), false);

  const rotated = rotatePiece(state, 1);
  assert.equal(rotated, true);
  assert.equal(state.current.rotation, 0);
  assert.equal(hasCollision(state.board, state.current), false);
  for (const [x] of getPieceCells(state.current)) {
    assert.ok(x >= 0 && x < BOARD_COLS);
  }
});

test("SRS wall kick moves T-piece off the right wall when rotating", () => {
  const state = createGameState({ rng: seededRng(2) });
  state.current = { type: "T", rotation: 1, x: 7, y: 5 };
  assert.equal(hasCollision(state.board, state.current), false);
  // Shift right so its vertical stem sits on column 9
  state.current.x = 7;
  state.current.rotation = 3;
  // Stem on x=8, wing on x=7; shift to x=8 so stem is on x=9
  state.current.x = 8;
  assert.equal(hasCollision(state.board, state.current), false);

  const rotated = rotatePiece(state, 1);
  assert.equal(rotated, true);
  assert.equal(state.current.rotation, 0);
  assert.equal(hasCollision(state.board, state.current), false);
});

test("clearFullLines removes completed rows and preserves order", () => {
  const board = createEmptyBoard();
  board[BOARD_ROWS - 1].fill("I");
  board[BOARD_ROWS - 2][0] = "J";
  board[BOARD_ROWS - 3].fill("L");
  board[BOARD_ROWS - 4][5] = "T";

  const { board: next, clearedIndices } = clearFullLines(board);
  assert.deepEqual(clearedIndices, [BOARD_ROWS - 3, BOARD_ROWS - 1]);
  assert.equal(next[BOARD_ROWS - 1][0], "J");
  assert.equal(next[BOARD_ROWS - 2][5], "T");
  assert.ok(next[0].every((c) => c === null));
  assert.ok(next[1].every((c) => c === null));
});

test("scoring and level progression work for tetris and drop bonuses", () => {
  const state = createGameState({ rng: seededRng(9) });
  // Fill 4 bottom rows except column 0 for an I-piece Tetris
  for (let r = BOARD_ROWS - 4; r < BOARD_ROWS; r++) {
    for (let c = 1; c < BOARD_COLS; c++) {
      state.board[r][c] = "J";
    }
  }
  state.current = { type: "I", rotation: 3, x: -1, y: BOARD_ROWS - 5 };
  const dropRes = hardDrop(state, { rng: seededRng(10) });

  assert.equal(dropRes.distance, 1);
  assert.deepEqual(dropRes.clearedIndices, [16, 17, 18, 19]);
  // 2 pts hard drop + 800 * level 1
  assert.equal(state.score, 802);
  assert.equal(state.lines, 4);
  assert.equal(state.level, 1);

  // Clear 6 more lines to reach 10 total and advance to level 2
  for (let batch = 0; batch < 2; batch++) {
    for (let r = BOARD_ROWS - 3; r < BOARD_ROWS; r++) {
      state.board[r].fill("S");
    }
    state.current = { type: "O", rotation: 0, x: 4, y: 0 };
    lockCurrentPiece(state, { rng: seededRng(11 + batch) });
  }
  assert.equal(state.lines, 10);
  assert.equal(state.level, 2);
  assert.ok(getDropIntervalMs(2) < getDropIntervalMs(1));
});

test("hold swaps piece once per drop and resets on lock", () => {
  const rng = seededRng(55);
  const state = createGameState({ rng });
  const firstType = state.current.type;
  const expectedNext = state.queue[0];

  assert.equal(holdPiece(state, { rng }), true);
  assert.equal(state.hold, firstType);
  assert.equal(state.current.type, expectedNext);
  assert.equal(holdPiece(state, { rng }), false);

  hardDrop(state, { rng });
  assert.equal(state.canHold, true);
  const beforeSwap = state.current.type;
  assert.equal(holdPiece(state, { rng }), true);
  assert.equal(state.current.type, firstType);
  assert.equal(state.hold, beforeSwap);
});

test("ghost piece, soft drop, movement, and lock delay behave correctly", () => {
  const rng = seededRng(77);
  const state = createGameState({ rng });
  state.current = { type: "O", rotation: 0, x: 4, y: 0 };
  assert.equal(getGhostY(state), BOARD_ROWS - 2);

  assert.equal(movePiece(state, -1, 0), true);
  assert.equal(state.current.x, 3);

  const sd = softDrop(state, { rng });
  assert.equal(sd.moved, true);
  assert.equal(state.score, 1);

  // Move to bottom and verify lock delay triggers lock after LOCK_DELAY_MS
  state.current.y = BOARD_ROWS - 2;
  const early = tick(state, LOCK_DELAY_MS - 100, { rng });
  assert.equal(early.locked, false);
  const locked = tick(state, 120, { rng });
  assert.equal(locked.locked, true);
});

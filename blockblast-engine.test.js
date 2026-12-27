import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_CLEAR_BONUS,
  BB_SHAPES,
  BB_SIZE,
  COMBO_GRACE_MOVES,
  TRAY_SIZE,
  canPlaceAny,
  canPlacePiece,
  createBlockBlastState,
  createEmptyBoard,
  findValidPlacement,
  generateTray,
  getCompletedLines,
  placePiece,
  previewClearLines
} from "./js/blockblast-engine.js";

function seededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const DOT = { id: "dot", color: "yellow", cells: [[0, 0]] };
const H2 = { id: "h2", color: "cyan", cells: [[0, 0], [1, 0]] };
const SQ2 = { id: "sq2", color: "yellow", cells: [[0, 0], [1, 0], [0, 1], [1, 1]] };
const SQ3 = {
  id: "sq3",
  color: "orange",
  cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]
};

test("new Block Blast state has 8x8 empty board and playable 3-piece tray", () => {
  const state = createBlockBlastState({ rng: seededRng(1) });
  assert.equal(state.board.length, BB_SIZE);
  assert.equal(state.board[0].length, BB_SIZE);
  assert.equal(state.tray.length, TRAY_SIZE);
  assert.equal(canPlaceAny(state.board, state.tray), true);
  assert.equal(state.gameOver, false);
  assert.equal(state.score, 0);
  assert.equal(state.combo, 0);
});

test("canPlacePiece checks bounds and occupied cells", () => {
  const board = createEmptyBoard();
  assert.equal(canPlacePiece(board, SQ2, 0, 0), true);
  assert.equal(canPlacePiece(board, SQ2, BB_SIZE - 2, BB_SIZE - 2), true);
  assert.equal(canPlacePiece(board, SQ2, -1, 0), false);
  assert.equal(canPlacePiece(board, SQ2, BB_SIZE - 1, 0), false);
  assert.equal(canPlacePiece(board, SQ2, 0, BB_SIZE - 1), false);

  board[1][1] = "red";
  assert.equal(canPlacePiece(board, SQ2, 0, 0), false);
  assert.equal(canPlacePiece(board, SQ2, 2, 0), true);
});

test("simultaneous row and column clear removes both and awards expected points", () => {
  const state = createBlockBlastState({ rng: seededRng(2) });
  state.board = createEmptyBoard();
  for (let i = 0; i < BB_SIZE; i++) {
    if (i !== 4) state.board[3][i] = "blue";
    if (i !== 3) state.board[i][4] = "green";
  }
  state.board[0][0] = "red";
  state.tray = [DOT, H2, SQ2];

  const preview = previewClearLines(state.board, DOT, 4, 3);
  assert.equal(preview.valid, true);
  assert.deepEqual(preview.rows, [3]);
  assert.deepEqual(preview.cols, [4]);

  const res = placePiece(state, 0, 4, 3, { rng: seededRng(3) });
  assert.equal(res.placed, true);
  assert.deepEqual(res.clearedRows, [3]);
  assert.deepEqual(res.clearedCols, [4]);
  assert.equal(res.allClear, false);
  assert.equal(res.combo, 1);
  // 1 cell + 10 * (2 * 3 / 2) * combo(1) = 31
  assert.equal(res.points, 31);
  assert.equal(state.score, 31);
  assert.equal(state.lines, 2);
  assert.equal(state.board[3][4], null);
  assert.equal(state.board[0][0], "red");
});

test("combo increments on clears and resets after COMBO_GRACE_MOVES non-clearing moves", () => {
  const state = createBlockBlastState({ rng: seededRng(4) });
  state.board = createEmptyBoard();

  for (let c = 0; c < BB_SIZE - 1; c++) state.board[0][c] = "cyan";
  state.board[7][0] = "blue";
  state.tray = [DOT, DOT, DOT];
  let res = placePiece(state, 0, 7, 0, { rng: seededRng(5) });
  assert.equal(res.combo, 1);
  assert.equal(res.points, 11);

  for (let c = 0; c < BB_SIZE - 1; c++) state.board[1][c] = "cyan";
  res = placePiece(state, 1, 7, 1, { rng: seededRng(6) });
  assert.equal(res.combo, 2);
  // 1 cell + 10 * 1 * 2 = 21
  assert.equal(res.points, 21);

  state.tray = [DOT, DOT, DOT];
  for (let i = 0; i < COMBO_GRACE_MOVES - 1; i++) {
    res = placePiece(state, i, i, 4, { rng: seededRng(7) });
    assert.equal(res.combo, 2);
  }
  res = placePiece(state, COMBO_GRACE_MOVES - 1, 5, 4, { rng: seededRng(8) });
  assert.equal(res.combo, 0);
  assert.equal(state.combo, 0);
});

test("all clear bonus is awarded when board becomes completely empty", () => {
  const state = createBlockBlastState({ rng: seededRng(9) });
  state.board = createEmptyBoard();
  for (let c = 0; c < BB_SIZE - 1; c++) state.board[2][c] = "purple";
  state.tray = [DOT, SQ2, H2];

  const res = placePiece(state, 0, 7, 2, { rng: seededRng(10) });
  assert.equal(res.allClear, true);
  assert.equal(res.points, 11 + ALL_CLEAR_BONUS);
  assert.deepEqual(getCompletedLines(state.board), { rows: [], cols: [] });
});

test("tray refills only when all three pieces are placed and guarantees a playable piece when possible", () => {
  const rng = seededRng(12);
  const board = createEmptyBoard();
  for (let r = 0; r < BB_SIZE; r++) {
    for (let c = 0; c < BB_SIZE; c++) {
      board[r][c] = "blue";
    }
  }
  board[7][7] = null;

  const tray = generateTray(board, rng, [SQ3, SQ3, SQ3, DOT]);
  assert.equal(tray.length, TRAY_SIZE);
  assert.equal(canPlaceAny(board, tray), true);
  assert.deepEqual(findValidPlacement(board, tray.find((p) => p.id === "dot")), { x: 7, y: 7 });

  const state = createBlockBlastState({ rng });
  state.board = createEmptyBoard();
  state.tray = [DOT, DOT, DOT];
  assert.equal(placePiece(state, 0, 0, 0, { rng }).refilled, false);
  assert.equal(placePiece(state, 1, 2, 0, { rng }).refilled, false);
  const third = placePiece(state, 2, 4, 0, { rng });
  assert.equal(third.refilled, true);
  assert.equal(state.tray.every((p) => p !== null), true);
});

test("gameOver triggers when no remaining tray piece fits", () => {
  const state = createBlockBlastState({ rng: seededRng(15) });
  state.board = createEmptyBoard();
  // Checkerboard leaves no 3x3 area and no full row/column even after placing DOT.
  for (let r = 0; r < BB_SIZE; r++) {
    for (let c = 0; c < BB_SIZE; c++) {
      if ((r + c) % 2 === 0) state.board[r][c] = "red";
    }
  }
  state.board[0][1] = null;
  state.tray = [DOT, SQ3, null];

  const res = placePiece(state, 0, 1, 0, { rng: seededRng(16) });
  assert.equal(res.placed, true);
  assert.deepEqual(res.clearedRows, []);
  assert.deepEqual(res.clearedCols, []);
  assert.equal(res.gameOver, true);
  assert.equal(state.gameOver, true);
  assert.equal(BB_SHAPES.length > 0, true);
});


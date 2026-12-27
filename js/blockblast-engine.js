export const BB_SIZE = 8;
export const TRAY_SIZE = 3;
export const COMBO_GRACE_MOVES = 3;
export const ALL_CLEAR_BONUS = 300;

export const BB_COLORS = {
  cyan: "#00e5ff",
  yellow: "#facc15",
  purple: "#a855f7",
  green: "#4ade80",
  red: "#f87171",
  blue: "#60a5fa",
  orange: "#fb923c",
  pink: "#f472b6"
};

// Piece definitions as [x, y] cell offsets with zero-based origin.
export const BB_SHAPES = [
  // Single
  { id: "dot", color: "yellow", cells: [[0, 0]] },

  // Dominoes
  { id: "h2", color: "cyan", cells: [[0, 0], [1, 0]] },
  { id: "v2", color: "cyan", cells: [[0, 0], [0, 1]] },

  // Straight triominoes
  { id: "h3", color: "blue", cells: [[0, 0], [1, 0], [2, 0]] },
  { id: "v3", color: "blue", cells: [[0, 0], [0, 1], [0, 2]] },

  // Straight tetrominoes
  { id: "h4", color: "cyan", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: "v4", color: "cyan", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },

  // Straight pentominoes
  { id: "h5", color: "red", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { id: "v5", color: "red", cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },

  // Squares
  { id: "sq2", color: "yellow", cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: "sq3", color: "orange", cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]] },

  // Small corners (2x2 L)
  { id: "l2_tl", color: "green", cells: [[0, 0], [1, 0], [0, 1]] },
  { id: "l2_tr", color: "green", cells: [[0, 0], [1, 0], [1, 1]] },
  { id: "l2_bl", color: "green", cells: [[0, 0], [0, 1], [1, 1]] },
  { id: "l2_br", color: "green", cells: [[1, 0], [0, 1], [1, 1]] },

  // Big corners (3x3 L)
  { id: "l3_tl", color: "orange", cells: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]] },
  { id: "l3_tr", color: "orange", cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: "l3_bl", color: "orange", cells: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]] },
  { id: "l3_br", color: "orange", cells: [[2, 0], [2, 1], [2, 2], [0, 2], [1, 2]] },

  // L & J tetrominoes
  { id: "j_r", color: "blue", cells: [[0, 0], [0, 1], [1, 1], [2, 1]] },
  { id: "l_r", color: "orange", cells: [[2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: "l_u", color: "blue", cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: "j_u", color: "orange", cells: [[1, 0], [1, 1], [0, 2], [1, 2]] },

  // T tetrominoes
  { id: "t_up", color: "purple", cells: [[1, 0], [0, 1], [1, 1], [2, 1]] },
  { id: "t_dn", color: "purple", cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: "t_rt", color: "purple", cells: [[0, 0], [0, 1], [1, 1], [0, 2]] },
  { id: "t_lt", color: "purple", cells: [[1, 0], [0, 1], [1, 1], [1, 2]] },

  // S & Z tetrominoes
  { id: "s_h", color: "green", cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: "z_h", color: "red", cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: "s_v", color: "pink", cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  { id: "z_v", color: "pink", cells: [[1, 0], [0, 1], [1, 1], [0, 2]] },

  // 2x3 & 3x2 rectangles
  { id: "rect23", color: "pink", cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]] },
  { id: "rect32", color: "pink", cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] }
];

export function createEmptyBoard(size = BB_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

export function getPieceBounds(piece) {
  let maxX = 0;
  let maxY = 0;
  for (const [x, y] of piece.cells) {
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { width: maxX + 1, height: maxY + 1 };
}

export function canPlacePiece(board, piece, gx, gy) {
  if (!piece) return false;
  const size = board.length;
  for (const [dx, dy] of piece.cells) {
    const x = gx + dx;
    const y = gy + dy;
    if (x < 0 || x >= size || y < 0 || y >= size) return false;
    if (board[y][x] !== null) return false;
  }
  return true;
}

export function findValidPlacement(board, piece) {
  if (!piece) return null;
  const size = board.length;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (canPlacePiece(board, piece, x, y)) {
        return { x, y };
      }
    }
  }
  return null;
}

export function canPlaceAny(board, tray) {
  return tray.some((piece) => piece && findValidPlacement(board, piece) !== null);
}

export function getCompletedLines(board) {
  const size = board.length;
  const rows = [];
  const cols = [];

  for (let r = 0; r < size; r++) {
    if (board[r].every((cell) => cell !== null)) rows.push(r);
  }
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export function previewClearLines(board, piece, gx, gy) {
  if (!canPlacePiece(board, piece, gx, gy)) {
    return { valid: false, rows: [], cols: [] };
  }
  const temp = board.map((row) => [...row]);
  for (const [dx, dy] of piece.cells) {
    temp[gy + dy][gx + dx] = piece.color;
  }
  const { rows, cols } = getCompletedLines(temp);
  return { valid: true, rows, cols };
}

export function isBoardEmpty(board) {
  return board.every((row) => row.every((cell) => cell === null));
}

function cloneShape(shape) {
  return {
    id: shape.id,
    color: shape.color,
    cells: shape.cells.map(([x, y]) => [x, y])
  };
}

function pickRandomShape(rng, pool = BB_SHAPES) {
  const idx = Math.floor(rng() * pool.length);
  return cloneShape(pool[Math.min(idx, pool.length - 1)]);
}

export function generateTray(board, rng = Math.random, pool = BB_SHAPES) {
  const tray = Array.from({ length: TRAY_SIZE }, () => pickRandomShape(rng, pool));

  if (!canPlaceAny(board, tray)) {
    const fitting = pool.filter((shape) => findValidPlacement(board, shape) !== null);
    if (fitting.length > 0) {
      const replaceIdx = Math.floor(rng() * TRAY_SIZE);
      tray[replaceIdx] = cloneShape(fitting[Math.floor(rng() * fitting.length)]);
    }
  }
  return tray;
}

export function createBlockBlastState({ rng = Math.random } = {}) {
  const board = createEmptyBoard();
  const state = {
    board,
    tray: generateTray(board, rng),
    score: 0,
    lines: 0,
    combo: 0,
    movesSinceClear: 0,
    gameOver: false
  };
  state.gameOver = !canPlaceAny(state.board, state.tray);
  return state;
}

export function placePiece(state, trayIndex, gx, gy, { rng = Math.random } = {}) {
  const emptyResult = {
    placed: false,
    clearedRows: [],
    clearedCols: [],
    points: 0,
    allClear: false,
    combo: state.combo,
    refilled: false,
    gameOver: state.gameOver
  };

  if (state.gameOver) return emptyResult;
  if (trayIndex < 0 || trayIndex >= state.tray.length) return emptyResult;
  const piece = state.tray[trayIndex];
  if (!piece || !canPlacePiece(state.board, piece, gx, gy)) return emptyResult;

  for (const [dx, dy] of piece.cells) {
    state.board[gy + dy][gx + dx] = piece.color;
  }
  state.tray[trayIndex] = null;

  const { rows: clearedRows, cols: clearedCols } = getCompletedLines(state.board);
  for (const r of clearedRows) {
    state.board[r].fill(null);
  }
  for (const c of clearedCols) {
    for (let r = 0; r < state.board.length; r++) {
      state.board[r][c] = null;
    }
  }

  const lineCount = clearedRows.length + clearedCols.length;
  let points = piece.cells.length;
  let allClear = false;

  if (lineCount > 0) {
    state.combo += 1;
    state.movesSinceClear = 0;
    const lineBonus = 10 * ((lineCount * (lineCount + 1)) / 2);
    points += lineBonus * state.combo;
    state.lines += lineCount;

    if (isBoardEmpty(state.board)) {
      allClear = true;
      points += ALL_CLEAR_BONUS;
    }
  } else {
    state.movesSinceClear += 1;
    if (state.movesSinceClear >= COMBO_GRACE_MOVES) {
      state.combo = 0;
    }
  }

  state.score += points;

  let refilled = false;
  if (state.tray.every((slot) => slot === null)) {
    state.tray = generateTray(state.board, rng);
    refilled = true;
  }

  state.gameOver = !canPlaceAny(state.board, state.tray);

  return {
    placed: true,
    clearedRows,
    clearedCols,
    points,
    allClear,
    combo: state.combo,
    refilled,
    gameOver: state.gameOver
  };
}


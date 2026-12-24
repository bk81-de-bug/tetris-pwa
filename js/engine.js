export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;
export const NEXT_QUEUE_SIZE = 3;
export const LOCK_DELAY_MS = 500;
export const MAX_LOCK_RESETS = 15;

export const PIECE_TYPES = ["I", "O", "T", "S", "Z", "J", "L"];

export const PIECE_COLORS = {
  I: "#00e5ff",
  O: "#facc15",
  T: "#a855f7",
  S: "#4ade80",
  Z: "#f87171",
  J: "#60a5fa",
  L: "#fb923c"
};

export const LINE_SCORES = [0, 100, 300, 500, 800];

// SRS rotation matrices (0: spawn, 1: right, 2: reverse, 3: left)
export const SHAPES = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]]
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]]
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]]
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]]
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]]
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]]
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]]
  ]
};

// SRS wall-kick offsets in screen coordinates (+x right, +y down)
const JLSTZ_KICKS = {
  "0>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "1>0": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "1>2": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "2>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "2>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "3>2": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "3>0": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "0>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
};

const I_KICKS = {
  "0>1": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "1>0": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "1>2": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  "2>1": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "2>3": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "3>2": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "3>0": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "0>3": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
};

export function createEmptyBoard(rows = BOARD_ROWS, cols = BOARD_COLS) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
}

export function createBag(rng = Math.random) {
  const bag = [...PIECE_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function getDropIntervalMs(level) {
  const seconds = Math.pow(0.8 - (level - 1) * 0.007, level - 1);
  return Math.max(60, Math.round(seconds * 1000));
}

export function getPieceCells(piece) {
  return SHAPES[piece.type][piece.rotation].map(([dx, dy]) => [piece.x + dx, piece.y + dy]);
}

export function createSpawnPiece(type) {
  return { type, rotation: 0, x: 3, y: type === "I" ? -1 : 0 };
}

export function hasCollision(board, piece) {
  for (const [x, y] of getPieceCells(piece)) {
    if (x < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) return true;
    if (y >= 0 && board[y][x] !== null) return true;
  }
  return false;
}

export function getKickTests(type, fromRot, toRot) {
  if (type === "O") return [[0, 0]];
  const key = `${fromRot}>${toRot}`;
  return type === "I" ? I_KICKS[key] : JLSTZ_KICKS[key];
}

function refillQueue(state, rng) {
  while (state.queue.length < NEXT_QUEUE_SIZE + 1) {
    if (state.bag.length === 0) state.bag = createBag(rng);
    state.queue.push(state.bag.shift());
  }
}

function spawnNextPiece(state, rng) {
  refillQueue(state, rng);
  const nextType = state.queue.shift();
  refillQueue(state, rng);

  const piece = createSpawnPiece(nextType);
  state.current = piece;
  state.canHold = true;
  state.lockTimerMs = 0;
  state.lockResets = 0;

  if (hasCollision(state.board, piece)) {
    state.gameOver = true;
    return false;
  }
  return true;
}

export function createGameState({ rng = Math.random } = {}) {
  const state = {
    board: createEmptyBoard(),
    bag: [],
    queue: [],
    current: null,
    hold: null,
    canHold: true,
    score: 0,
    lines: 0,
    level: 1,
    paused: false,
    gameOver: false,
    gravityTimerMs: 0,
    lockTimerMs: 0,
    lockResets: 0,
    lastClearedLines: [],
    lastClearCount: 0
  };
  spawnNextPiece(state, rng);
  return state;
}

export function isGrounded(state) {
  if (!state.current) return false;
  return hasCollision(state.board, { ...state.current, y: state.current.y + 1 });
}

function refreshLockTimerOnMove(state) {
  if (state.lockTimerMs > 0 && state.lockResets < MAX_LOCK_RESETS) {
    state.lockTimerMs = 0;
    state.lockResets += 1;
  }
}

export function movePiece(state, dx, dy = 0) {
  if (state.gameOver || state.paused || !state.current) return false;
  const candidate = { ...state.current, x: state.current.x + dx, y: state.current.y + dy };
  if (hasCollision(state.board, candidate)) return false;

  state.current = candidate;
  if (dy > 0) {
    state.lockTimerMs = 0;
  } else {
    refreshLockTimerOnMove(state);
  }
  return true;
}

export function rotatePiece(state, dir = 1) {
  if (state.gameOver || state.paused || !state.current) return false;
  const fromRot = state.current.rotation;
  const toRot = (fromRot + (dir > 0 ? 1 : 3)) % 4;

  for (const [kx, ky] of getKickTests(state.current.type, fromRot, toRot)) {
    const candidate = {
      ...state.current,
      rotation: toRot,
      x: state.current.x + kx,
      y: state.current.y + ky
    };
    if (!hasCollision(state.board, candidate)) {
      state.current = candidate;
      refreshLockTimerOnMove(state);
      return true;
    }
  }
  return false;
}

export function getGhostY(state) {
  if (!state.current) return 0;
  let y = state.current.y;
  while (!hasCollision(state.board, { ...state.current, y: y + 1 })) y += 1;
  return y;
}

export function clearFullLines(board) {
  const clearedIndices = [];
  const remainingRows = [];
  for (let r = 0; r < board.length; r++) {
    if (board[r].every((cell) => cell !== null)) {
      clearedIndices.push(r);
    } else {
      remainingRows.push(board[r]);
    }
  }
  while (remainingRows.length < board.length) {
    remainingRows.unshift(Array(BOARD_COLS).fill(null));
  }
  return { board: remainingRows, clearedIndices };
}

export function lockCurrentPiece(state, { rng = Math.random } = {}) {
  if (!state.current) return { locked: false, clearedIndices: [], gameOver: state.gameOver };

  let toppedOut = false;
  for (const [x, y] of getPieceCells(state.current)) {
    if (y < 0) toppedOut = true;
    else if (y < BOARD_ROWS && x >= 0 && x < BOARD_COLS) state.board[y][x] = state.current.type;
  }

  if (toppedOut) {
    state.gameOver = true;
    state.lastClearedLines = [];
    state.lastClearCount = 0;
    return { locked: true, clearedIndices: [], gameOver: true };
  }

  const { board, clearedIndices } = clearFullLines(state.board);
  state.board = board;
  state.lastClearedLines = clearedIndices;
  state.lastClearCount = clearedIndices.length;

  if (clearedIndices.length > 0) {
    state.score += LINE_SCORES[clearedIndices.length] * state.level;
    state.lines += clearedIndices.length;
    state.level = Math.floor(state.lines / 10) + 1;
  }

  state.gravityTimerMs = 0;
  state.lockTimerMs = 0;
  state.lockResets = 0;

  spawnNextPiece(state, rng);
  return { locked: true, clearedIndices, gameOver: state.gameOver };
}

export function softDrop(state, { rng = Math.random } = {}) {
  if (state.gameOver || state.paused || !state.current) {
    return { moved: false, locked: false, clearedIndices: [] };
  }
  if (movePiece(state, 0, 1)) {
    state.score += 1;
    state.gravityTimerMs = 0;
    return { moved: true, locked: false, clearedIndices: [] };
  }
  return { moved: false, ...lockCurrentPiece(state, { rng }) };
}

export function hardDrop(state, { rng = Math.random } = {}) {
  if (state.gameOver || state.paused || !state.current) {
    return { distance: 0, locked: false, clearedIndices: [] };
  }
  const targetY = getGhostY(state);
  const distance = targetY - state.current.y;
  state.current.y = targetY;
  state.score += distance * 2;
  return { distance, ...lockCurrentPiece(state, { rng }) };
}

export function holdPiece(state, { rng = Math.random } = {}) {
  if (state.gameOver || state.paused || !state.current || !state.canHold) return false;
  const currentType = state.current.type;
  if (state.hold === null) {
    state.hold = currentType;
    spawnNextPiece(state, rng);
  } else {
    const swapType = state.hold;
    state.hold = currentType;
    const piece = createSpawnPiece(swapType);
    state.current = piece;
    state.lockTimerMs = 0;
    state.lockResets = 0;
    if (hasCollision(state.board, piece)) state.gameOver = true;
  }
  state.canHold = false;
  state.gravityTimerMs = 0;
  return true;
}

export function togglePause(state) {
  if (state.gameOver) return false;
  state.paused = !state.paused;
  return state.paused;
}

export function tick(state, deltaMs, { rng = Math.random } = {}) {
  if (state.gameOver || state.paused || !state.current || deltaMs <= 0) {
    return { moved: false, locked: false, clearedIndices: [] };
  }
  if (isGrounded(state)) {
    state.gravityTimerMs = 0;
    state.lockTimerMs += deltaMs;
    if (state.lockTimerMs >= LOCK_DELAY_MS) {
      const res = lockCurrentPiece(state, { rng });
      return { moved: false, locked: res.locked, clearedIndices: res.clearedIndices };
    }
    return { moved: false, locked: false, clearedIndices: [] };
  }
  state.lockTimerMs = 0;
  state.gravityTimerMs += deltaMs;
  const interval = getDropIntervalMs(state.level);
  let moved = false;
  while (state.gravityTimerMs >= interval && !isGrounded(state)) {
    state.gravityTimerMs -= interval;
    state.current.y += 1;
    moved = true;
  }
  return { moved, locked: false, clearedIndices: [] };
}


import {
  BOARD_COLS,
  BOARD_ROWS,
  NEXT_QUEUE_SIZE,
  PIECE_COLORS,
  SHAPES,
  createGameState,
  getGhostY,
  getPieceCells,
  hardDrop,
  holdPiece,
  movePiece,
  rotatePiece,
  softDrop,
  tick,
  togglePause
} from "./engine.js";

const HIGH_SCORE_KEY = "tetris-pwa-high-score";
const CELL = 30;
const FLASH_DURATION_MS = 220;

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const holdCanvas = document.getElementById("hold-canvas");
const holdCtx = holdCanvas.getContext("2d");
const nextCanvas = document.getElementById("next-canvas");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("high-score");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const installBtn = document.getElementById("install-btn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const overlayBtn = document.getElementById("overlay-btn");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let state = createGameState();
let highScore = loadHighScore();
let flashRows = [];
let flashTimerMs = 0;
let lastTimestamp = 0;
let deferredInstallPrompt = null;

function loadHighScore() {
  try {
    const val = Number.parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(value) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(value));
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

function updateHighScore() {
  if (state.score > highScore) {
    highScore = state.score;
    saveHighScore(highScore);
  }
}

function triggerLineFlash(clearedIndices) {
  if (!reducedMotion && clearedIndices && clearedIndices.length > 0) {
    flashRows = [...clearedIndices];
    flashTimerMs = FLASH_DURATION_MS;
  }
}

function drawCell(ctx, x, y, size, color, { ghost = false } = {}) {
  const pad = Math.max(1, Math.floor(size * 0.06));
  const px = x * size + pad;
  const py = y * size + pad;
  const s = size - pad * 2;

  if (ghost) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    ctx.restore();
    return;
  }

  ctx.fillStyle = color;
  ctx.fillRect(px, py, s, s);

  const bevel = Math.max(2, Math.floor(s * 0.14));
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(px, py, s, bevel);
  ctx.fillRect(px, py, bevel, s);

  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.fillRect(px, py + s - bevel, s, bevel);
  ctx.fillRect(px + s - bevel, py, bevel, s);
}

function drawBoard() {
  const w = boardCanvas.width;
  const h = boardCanvas.height;
  boardCtx.fillStyle = "#0a0e14";
  boardCtx.fillRect(0, 0, w, h);

  // Subtle grid lines
  boardCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  boardCtx.lineWidth = 1;
  for (let c = 1; c < BOARD_COLS; c++) {
    boardCtx.beginPath();
    boardCtx.moveTo(c * CELL + 0.5, 0);
    boardCtx.lineTo(c * CELL + 0.5, h);
    boardCtx.stroke();
  }
  for (let r = 1; r < BOARD_ROWS; r++) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, r * CELL + 0.5);
    boardCtx.lineTo(w, r * CELL + 0.5);
    boardCtx.stroke();
  }

  // Locked blocks
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const type = state.board[r][c];
      if (type) drawCell(boardCtx, c, r, CELL, PIECE_COLORS[type]);
    }
  }

  // Ghost and active piece
  if (state.current) {
    const color = PIECE_COLORS[state.current.type];
    const ghostY = getGhostY(state);
    if (ghostY !== state.current.y) {
      const ghostPiece = { ...state.current, y: ghostY };
      for (const [x, y] of getPieceCells(ghostPiece)) {
        if (y >= 0) drawCell(boardCtx, x, y, CELL, color, { ghost: true });
      }
    }
    for (const [x, y] of getPieceCells(state.current)) {
      if (y >= 0) drawCell(boardCtx, x, y, CELL, color);
    }
  }

  // Line-clear flash effect
  if (flashTimerMs > 0 && flashRows.length > 0) {
    const alpha = (flashTimerMs / FLASH_DURATION_MS) * 0.75;
    boardCtx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    for (const r of flashRows) {
      boardCtx.fillRect(0, r * CELL, w, CELL);
    }
  }
}

function drawMiniPiece(ctx, type, offsetX, offsetY, areaW, areaH, cellSize) {
  if (!type) return;
  const cells = SHAPES[type][0];
  let minX = 4, maxX = 0, minY = 4, maxY = 0;
  for (const [x, y] of cells) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const pw = (maxX - minX + 1) * cellSize;
  const ph = (maxY - minY + 1) * cellSize;
  const startX = offsetX + (areaW - pw) / 2;
  const startY = offsetY + (areaH - ph) / 2;

  ctx.save();
  ctx.translate(startX - minX * cellSize, startY - minY * cellSize);
  for (const [x, y] of cells) {
    drawCell(ctx, x, y, cellSize, PIECE_COLORS[type]);
  }
  ctx.restore();
}

function drawPreviews() {
  holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  if (state.hold) {
    holdCtx.save();
    if (!state.canHold) holdCtx.globalAlpha = 0.45;
    drawMiniPiece(holdCtx, state.hold, 0, 0, holdCanvas.width, holdCanvas.height, 18);
    holdCtx.restore();
  }

  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const compact = window.matchMedia("(max-width: 680px)").matches;
  const count = NEXT_QUEUE_SIZE;
  if (compact) {
    const slotW = nextCanvas.width / count;
    for (let i = 0; i < count; i++) {
      drawMiniPiece(nextCtx, state.queue[i], i * slotW, 0, slotW, nextCanvas.height, 14);
    }
  } else {
    const slotH = nextCanvas.height / count;
    for (let i = 0; i < count; i++) {
      drawMiniPiece(nextCtx, state.queue[i], 0, i * slotH, nextCanvas.width, slotH, 18);
    }
  }
}

function updateHud() {
  updateHighScore();
  scoreEl.textContent = String(state.score);
  highScoreEl.textContent = String(highScore);
  levelEl.textContent = String(state.level);
  linesEl.textContent = String(state.lines);
  pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  pauseBtn.disabled = state.gameOver;

  if (state.gameOver) {
    overlay.hidden = false;
    overlayTitle.textContent = "Game Over";
    overlayMessage.textContent = `Score: ${state.score} · Best: ${highScore}`;
    overlayBtn.textContent = "Play Again";
  } else if (state.paused) {
    overlay.hidden = false;
    overlayTitle.textContent = "Paused";
    overlayMessage.textContent = "Press P or Resume to continue.";
    overlayBtn.textContent = "Resume";
  } else {
    overlay.hidden = true;
  }
}

function render() {
  drawBoard();
  drawPreviews();
  updateHud();
}

function restartGame() {
  state = createGameState();
  flashRows = [];
  flashTimerMs = 0;
  lastTimestamp = performance.now();
  render();
}

function performAction(action) {
  if (action === "pause") {
    if (!state.gameOver) {
      togglePause(state);
      lastTimestamp = performance.now();
      render();
    }
    return;
  }
  if (action === "restart") {
    restartGame();
    return;
  }
  if (state.gameOver || state.paused) return;

  switch (action) {
    case "left":
      movePiece(state, -1, 0);
      break;
    case "right":
      movePiece(state, 1, 0);
      break;
    case "rotateCW":
      rotatePiece(state, 1);
      break;
    case "rotateCCW":
      rotatePiece(state, -1);
      break;
    case "softDrop": {
      const res = softDrop(state);
      triggerLineFlash(res.clearedIndices);
      break;
    }
    case "hardDrop": {
      const res = hardDrop(state);
      triggerLineFlash(res.clearedIndices);
      break;
    }
    case "hold":
      holdPiece(state);
      break;
    default:
      return;
  }
  render();
}

function handleKeyDown(event) {
  const code = event.code;
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"].includes(code)) {
    event.preventDefault();
  }

  switch (code) {
    case "ArrowLeft":
    case "KeyA":
      performAction("left");
      break;
    case "ArrowRight":
    case "KeyD":
      performAction("right");
      break;
    case "ArrowDown":
    case "KeyS":
      performAction("softDrop");
      break;
    case "ArrowUp":
    case "KeyX":
      performAction("rotateCW");
      break;
    case "KeyZ":
      performAction("rotateCCW");
      break;
    case "Space":
      performAction("hardDrop");
      break;
    case "KeyC":
    case "ShiftLeft":
    case "ShiftRight":
      performAction("hold");
      break;
    case "KeyP":
    case "Escape":
      performAction("pause");
      break;
    case "KeyR":
      if (state.gameOver) performAction("restart");
      break;
  }
}

// Pointer / swipe gestures on the board
let pointerStart = null;
boardCanvas.addEventListener("pointerdown", (e) => {
  pointerStart = { x: e.clientX, y: e.clientY, time: performance.now(), moved: false };
});
boardCanvas.addEventListener("pointermove", (e) => {
  if (!pointerStart || state.paused || state.gameOver) return;
  const dx = e.clientX - pointerStart.x;
  const dy = e.clientY - pointerStart.y;
  const step = 26;
  if (Math.abs(dx) >= step) {
    performAction(dx > 0 ? "right" : "left");
    pointerStart.x = e.clientX;
    pointerStart.moved = true;
  } else if (dy >= step) {
    performAction("softDrop");
    pointerStart.y = e.clientY;
    pointerStart.moved = true;
  }
});
boardCanvas.addEventListener("pointerup", () => {
  if (pointerStart && !pointerStart.moved && performance.now() - pointerStart.time < 220) {
    performAction("rotateCW");
  }
  pointerStart = null;
});
boardCanvas.addEventListener("pointercancel", () => {
  pointerStart = null;
});

// iOS Safari ignores user-scalable=no in browser tabs, so block its pinch gesture
// here too. Two thumbs on the controls would otherwise zoom the page.
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

// Touch control buttons with repeat for directional actions
document.querySelectorAll(".touch-btn").forEach((btn) => {
  const action = btn.dataset.action;
  const repeatable = action === "left" || action === "right" || action === "softDrop";
  let repeatTimer = null;
  let repeatInterval = null;

  const stopRepeat = () => {
    clearTimeout(repeatTimer);
    clearInterval(repeatInterval);
    repeatTimer = null;
    repeatInterval = null;
  };

  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    performAction(action);
    if (repeatable) {
      repeatTimer = setTimeout(() => {
        repeatInterval = setInterval(() => performAction(action), 75);
      }, 190);
    }
  });
  btn.addEventListener("pointerup", stopRepeat);
  btn.addEventListener("pointerleave", stopRepeat);
  btn.addEventListener("pointercancel", stopRepeat);
});

pauseBtn.addEventListener("click", () => performAction("pause"));
restartBtn.addEventListener("click", () => performAction("restart"));
overlayBtn.addEventListener("click", () => {
  performAction(state.gameOver ? "restart" : "pause");
});

window.addEventListener("keydown", handleKeyDown);
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installBtn.hidden = false;
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

installBtn.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

function resizeNextCanvasForViewport() {
  if (window.matchMedia("(max-width: 680px)").matches) {
    nextCanvas.width = 168;
    nextCanvas.height = 64;
  } else {
    nextCanvas.width = 96;
    nextCanvas.height = 216;
  }
}

window.addEventListener("resize", () => {
  resizeNextCanvasForViewport();
  drawPreviews();
});

function gameLoop(timestamp) {
  const deltaMs = Math.min(100, Math.max(0, timestamp - lastTimestamp));
  lastTimestamp = timestamp;

  if (flashTimerMs > 0) {
    flashTimerMs = Math.max(0, flashTimerMs - deltaMs);
    if (flashTimerMs === 0) flashRows = [];
  }

  const res = tick(state, deltaMs);
  if (res.clearedIndices.length > 0) {
    triggerLineFlash(res.clearedIndices);
  }
  render();
  requestAnimationFrame(gameLoop);
}

// Register service worker for offline PWA support
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}

resizeNextCanvasForViewport();
render();
lastTimestamp = performance.now();
requestAnimationFrame(gameLoop);

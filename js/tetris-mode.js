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
  togglePause as toggleTetrisPause
} from "./engine.js";
import { drawCell } from "./render.js";
import { TETRIS_HIGH_SCORE_KEY, loadHighScore, saveHighScore } from "./storage.js";

const CELL = 30;
const FLASH_DURATION_MS = 220;

export function createTetrisMode({ onChange = () => {}, reducedMotion = false } = {}) {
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

  let state = createGameState();
  let highScore = loadHighScore(TETRIS_HIGH_SCORE_KEY);
  let flashRows = [];
  let flashTimerMs = 0;
  let active = false;
  let pointerStart = null;
  const repeatStoppers = [];

  function updateHighScore() {
    if (state.score > highScore) {
      highScore = state.score;
      saveHighScore(TETRIS_HIGH_SCORE_KEY, highScore);
    }
  }

  function triggerLineFlash(clearedIndices) {
    if (!reducedMotion && clearedIndices && clearedIndices.length > 0) {
      flashRows = [...clearedIndices];
      flashTimerMs = FLASH_DURATION_MS;
    }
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
    let minX = 4;
    let maxX = 0;
    let minY = 4;
    let maxY = 0;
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
  }

  function render() {
    drawBoard();
    drawPreviews();
    updateHud();
  }

  function resizeNextCanvasForViewport() {
    if (window.matchMedia("(max-width: 680px)").matches) {
      nextCanvas.width = 168;
      nextCanvas.height = 64;
    } else {
      nextCanvas.width = 96;
      nextCanvas.height = 216;
    }
  }

  function stopAllRepeats() {
    for (const stop of repeatStoppers) stop();
  }

  function restart() {
    state = createGameState();
    flashRows = [];
    flashTimerMs = 0;
    render();
    onChange();
  }

  function togglePause() {
    if (!state.gameOver) {
      toggleTetrisPause(state);
      stopAllRepeats();
      render();
      onChange();
    }
  }

  function performAction(action) {
    if (!active) return;
    if (action === "pause") {
      togglePause();
      return;
    }
    if (action === "restart") {
      restart();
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
    onChange();
  }

  function handleKey(event) {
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

  function releaseBoardPointer(pointerId) {
    try {
      boardCanvas.releasePointerCapture(pointerId);
    } catch {
      // Ignore if not captured or unsupported
    }
  }

  function clearPointerGesture() {
    if (!pointerStart) return;
    const { pointerId } = pointerStart;
    pointerStart = null;
    releaseBoardPointer(pointerId);
  }

  // Pointer / swipe gestures on the board
  boardCanvas.addEventListener("pointerdown", (e) => {
    if (!active || pointerStart) return;
    pointerStart = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
      moved: false
    };
    try {
      boardCanvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointers without capture support
    }
  });
  boardCanvas.addEventListener("pointermove", (e) => {
    if (!active || !pointerStart || e.pointerId !== pointerStart.pointerId || state.paused || state.gameOver) return;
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
  boardCanvas.addEventListener("pointerup", (e) => {
    if (!pointerStart || e.pointerId !== pointerStart.pointerId) return;
    const gesture = pointerStart;
    clearPointerGesture();
    if (active && !gesture.moved && performance.now() - gesture.time < 220) {
      performAction("rotateCW");
    }
  });
  boardCanvas.addEventListener("pointercancel", (e) => {
    if (!pointerStart || e.pointerId !== pointerStart.pointerId) return;
    clearPointerGesture();
  });
  boardCanvas.addEventListener("lostpointercapture", (e) => {
    if (!pointerStart || e.pointerId !== pointerStart.pointerId) return;
    pointerStart = null;
  });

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
    repeatStoppers.push(stopRepeat);

    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!active) return;
      performAction(action);
      if (repeatable) {
        repeatTimer = setTimeout(() => {
          repeatInterval = setInterval(() => {
            if (!active) {
              stopRepeat();
              return;
            }
            performAction(action);
          }, 75);
        }, 190);
      }
    });
    btn.addEventListener("pointerup", stopRepeat);
    btn.addEventListener("pointerleave", stopRepeat);
    btn.addEventListener("pointercancel", stopRepeat);
  });

  function onResize() {
    resizeNextCanvasForViewport();
    if (active) drawPreviews();
  }

  window.addEventListener("resize", onResize);

  function activate() {
    active = true;
    resizeNextCanvasForViewport();
    render();
  }

  function deactivate() {
    active = false;
    clearPointerGesture();
    stopAllRepeats();
    if (!state.gameOver && !state.paused) {
      state.paused = true;
    }
  }

  function update(deltaMs) {
    if (!active) return false;
    const prevGameOver = state.gameOver;
    const prevFlash = flashTimerMs > 0;

    if (flashTimerMs > 0) {
      flashTimerMs = Math.max(0, flashTimerMs - deltaMs);
      if (flashTimerMs === 0) flashRows = [];
    }

    const res = tick(state, deltaMs);
    if (res.clearedIndices.length > 0) {
      triggerLineFlash(res.clearedIndices);
    }

    render();
    return prevGameOver !== state.gameOver || prevFlash !== (flashTimerMs > 0);
  }

  function getStatus() {
    return { paused: state.paused, gameOver: state.gameOver };
  }

  function getOverlay() {
    if (state.gameOver) {
      return {
        title: "Game Over",
        message: `Score: ${state.score} · Best: ${highScore}`,
        button: "Play Again"
      };
    }
    if (state.paused) {
      return {
        title: "Paused",
        message: "Press P or Resume to continue.",
        button: "Resume"
      };
    }
    return null;
  }

  function onOverlayAction() {
    if (state.gameOver) restart();
    else togglePause();
  }

  resizeNextCanvasForViewport();

  return {
    id: "tetris",
    title: "Tetris",
    canPause: true,
    activate,
    deactivate,
    update,
    render,
    handleKey,
    restart,
    togglePause,
    getStatus,
    getOverlay,
    onOverlayAction
  };
}


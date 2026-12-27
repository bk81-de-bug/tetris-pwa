import {
  BB_COLORS,
  BB_SIZE,
  TRAY_SIZE,
  canPlacePiece,
  createBlockBlastState,
  findValidPlacement,
  getPieceBounds,
  placePiece,
  previewClearLines
} from "./blockblast-engine.js";
import { drawCell } from "./render.js";
import { BLOCK_BLAST_HIGH_SCORE_KEY, loadHighScore, saveHighScore } from "./storage.js";

const BOARD_PAD = 12;
const CELL = 42;
const BOARD_PX = BB_SIZE * CELL; // 336
const BOARD_X = BOARD_PAD;
const BOARD_Y = BOARD_PAD;
const TRAY_Y = BOARD_Y + BOARD_PX + 18; // 366
const TRAY_HEIGHT = 118;
const SLOT_W = BOARD_PX / TRAY_SIZE; // 112
const TRAY_CELL = 18;
const TOUCH_LIFT_PX = 72;
const FLASH_DURATION_MS = 240;
const FLOAT_DURATION_MS = 700;

export function createBlockBlastMode({ onChange = () => {}, reducedMotion = false } = {}) {
  const canvas = document.getElementById("bb-canvas");
  const ctx = canvas.getContext("2d");
  const scoreEl = document.getElementById("bb-score");
  const highScoreEl = document.getElementById("bb-high-score");
  const comboEl = document.getElementById("bb-combo");
  const linesEl = document.getElementById("bb-lines");

  let state = createBlockBlastState();
  let highScore = loadHighScore(BLOCK_BLAST_HIGH_SCORE_KEY);
  let active = false;

  // Pointer drag state
  let drag = null; // { index, pointerId, pointerType, cx, cy }

  // Keyboard selection cursor state
  let selectedIndex = null;
  let cursorX = 0;
  let cursorY = 0;

  // Visual effects
  let flashRows = [];
  let flashCols = [];
  let flashTimerMs = 0;
  let floatText = "";
  let floatTimerMs = 0;

  function updateHighScore() {
    if (state.score > highScore) {
      highScore = state.score;
      saveHighScore(BLOCK_BLAST_HIGH_SCORE_KEY, highScore);
    }
  }

  function canvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  function getTraySlotCenter(index) {
    return {
      x: BOARD_X + SLOT_W * index + SLOT_W / 2,
      y: TRAY_Y + TRAY_HEIGHT / 2
    };
  }

  function hitTestTray(x, y) {
    if (y < TRAY_Y - 10 || y > TRAY_Y + TRAY_HEIGHT + 10) return -1;
    for (let i = 0; i < TRAY_SIZE; i++) {
      const left = BOARD_X + i * SLOT_W;
      if (x >= left && x < left + SLOT_W && state.tray[i]) {
        return i;
      }
    }
    return -1;
  }

  function getDragCenter(d) {
    const lift = d.pointerType === "touch" ? TOUCH_LIFT_PX : 0;
    return { x: d.cx, y: d.cy - lift };
  }

  function getDragGridPos(d) {
    const piece = state.tray[d.index];
    if (!piece) return null;
    const { width, height } = getPieceBounds(piece);
    const center = getDragCenter(d);
    const gx = Math.round((center.x - BOARD_X - (width * CELL) / 2) / CELL);
    const gy = Math.round((center.y - BOARD_Y - (height * CELL) / 2) / CELL);
    return { gx, gy };
  }

  function getPreviewTarget() {
    if (drag) {
      const pos = getDragGridPos(drag);
      if (pos) {
        return { index: drag.index, piece: state.tray[drag.index], gx: pos.gx, gy: pos.gy };
      }
    }
    if (selectedIndex !== null && state.tray[selectedIndex]) {
      return {
        index: selectedIndex,
        piece: state.tray[selectedIndex],
        gx: cursorX,
        gy: cursorY
      };
    }
    return null;
  }

  function triggerEffects(result) {
    if (reducedMotion) return;
    if (result.clearedRows.length > 0 || result.clearedCols.length > 0) {
      flashRows = [...result.clearedRows];
      flashCols = [...result.clearedCols];
      flashTimerMs = FLASH_DURATION_MS;
    }
    if (result.allClear) {
      floatText = `ALL CLEAR +${result.points}`;
      floatTimerMs = FLOAT_DURATION_MS;
    } else if (result.combo >= 2 && (result.clearedRows.length > 0 || result.clearedCols.length > 0)) {
      floatText = `${result.combo}× COMBO`;
      floatTimerMs = FLOAT_DURATION_MS;
    }
  }

  function commitPlacement(index, gx, gy) {
    const res = placePiece(state, index, gx, gy);
    if (!res.placed) return false;
    updateHighScore();
    triggerEffects(res);
    if (selectedIndex === index) selectedIndex = null;
    if (selectedIndex !== null && !state.tray[selectedIndex]) selectedIndex = null;
    render();
    onChange();
    return true;
  }

  function drawGridAndBlocks(preview) {
    ctx.fillStyle = "#0a0e14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Board frame
    ctx.fillStyle = "#101622";
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_PX, BOARD_PX);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= BB_SIZE; i++) {
      const gx = BOARD_X + i * CELL + 0.5;
      const gy = BOARD_Y + i * CELL + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, BOARD_Y);
      ctx.lineTo(gx, BOARD_Y + BOARD_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(BOARD_X, gy);
      ctx.lineTo(BOARD_X + BOARD_PX, gy);
      ctx.stroke();
    }

    // Highlight rows & cols that would clear
    let clearPreview = { valid: false, rows: [], cols: [] };
    if (preview && preview.piece) {
      clearPreview = previewClearLines(state.board, preview.piece, preview.gx, preview.gy);
    }

    if (clearPreview.valid && (clearPreview.rows.length > 0 || clearPreview.cols.length > 0)) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      for (const r of clearPreview.rows) {
        ctx.fillRect(BOARD_X, BOARD_Y + r * CELL, BOARD_PX, CELL);
      }
      for (const c of clearPreview.cols) {
        ctx.fillRect(BOARD_X + c * CELL, BOARD_Y, CELL, BOARD_PX);
      }
    }

    // Existing blocks
    ctx.save();
    ctx.translate(BOARD_X, BOARD_Y);
    for (let r = 0; r < BB_SIZE; r++) {
      for (let c = 0; c < BB_SIZE; c++) {
        const colorKey = state.board[r][c];
        if (!colorKey) continue;
        const willClear =
          clearPreview.valid && (clearPreview.rows.includes(r) || clearPreview.cols.includes(c));
        drawCell(ctx, c, r, CELL, willClear ? "#f8fafc" : BB_COLORS[colorKey], {
          alpha: willClear ? 0.9 : 1
        });
      }
    }

    // Placement preview ghost
    if (preview && preview.piece) {
      const color = clearPreview.valid ? BB_COLORS[preview.piece.color] : "#f87171";
      for (const [dx, dy] of preview.piece.cells) {
        const px = preview.gx + dx;
        const py = preview.gy + dy;
        if (px < 0 || px >= BB_SIZE || py < 0 || py >= BB_SIZE) continue;
        if (clearPreview.valid) {
          drawCell(ctx, px, py, CELL, color, { alpha: 0.42 });
        } else {
          drawCell(ctx, px, py, CELL, color, { ghost: true, alpha: 0.85 });
        }
      }
    }
    ctx.restore();

    // Flash effect for cleared rows & columns
    if (flashTimerMs > 0 && (flashRows.length > 0 || flashCols.length > 0)) {
      const alpha = (flashTimerMs / FLASH_DURATION_MS) * 0.75;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      for (const r of flashRows) {
        ctx.fillRect(BOARD_X, BOARD_Y + r * CELL, BOARD_PX, CELL);
      }
      for (const c of flashCols) {
        ctx.fillRect(BOARD_X + c * CELL, BOARD_Y, CELL, BOARD_PX);
      }
    }
  }

  function drawPieceCentered(piece, cx, cy, cellSize, alpha = 1) {
    const { width, height } = getPieceBounds(piece);
    const startX = cx - (width * cellSize) / 2;
    const startY = cy - (height * cellSize) / 2;
    ctx.save();
    ctx.translate(startX, startY);
    for (const [dx, dy] of piece.cells) {
      drawCell(ctx, dx, dy, cellSize, BB_COLORS[piece.color], { alpha });
    }
    ctx.restore();
  }

  function drawTray() {
    ctx.fillStyle = "#101622";
    ctx.fillRect(BOARD_X, TRAY_Y, BOARD_PX, TRAY_HEIGHT);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(BOARD_X + 0.5, TRAY_Y + 0.5, BOARD_PX - 1, TRAY_HEIGHT - 1);

    for (let i = 0; i < TRAY_SIZE; i++) {
      const slotLeft = BOARD_X + i * SLOT_W;
      const center = getTraySlotCenter(i);
      const isSelected = selectedIndex === i && !drag;
      const piece = state.tray[i];

      if (isSelected) {
        ctx.fillStyle = "rgba(168, 85, 247, 0.16)";
        ctx.fillRect(slotLeft + 4, TRAY_Y + 4, SLOT_W - 8, TRAY_HEIGHT - 8);
        ctx.strokeStyle = "#a855f7";
        ctx.lineWidth = 2;
        ctx.strokeRect(slotLeft + 4, TRAY_Y + 4, SLOT_W - 8, TRAY_HEIGHT - 8);
      }

      if (!piece) continue;
      if (drag && drag.index === i) {
        drawPieceCentered(piece, center.x, center.y, TRAY_CELL, 0.18);
        continue;
      }

      const fits = findValidPlacement(state.board, piece) !== null;
      const { width, height } = getPieceBounds(piece);
      const maxDim = Math.max(width, height);
      const cellSize = maxDim >= 5 ? 15 : maxDim >= 4 ? 17 : TRAY_CELL;
      drawPieceCentered(piece, center.x, center.y, cellSize, fits ? 1 : 0.35);
    }
  }

  function drawDraggedPiece() {
    if (!drag) return;
    const piece = state.tray[drag.index];
    if (!piece) return;
    const center = getDragCenter(drag);
    drawPieceCentered(piece, center.x, center.y, CELL * 0.94, 0.95);
  }

  function drawFloatText() {
    if (floatTimerMs <= 0 || !floatText) return;
    const progress = 1 - floatTimerMs / FLOAT_DURATION_MS;
    const alpha = Math.max(0, 1 - progress);
    const y = BOARD_Y + BOARD_PX / 2 - progress * 28;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillText(floatText, BOARD_X + BOARD_PX / 2 + 2, y + 2);
    ctx.fillStyle = "#facc15";
    ctx.fillText(floatText, BOARD_X + BOARD_PX / 2, y);
    ctx.restore();
  }

  function updateHud() {
    updateHighScore();
    scoreEl.textContent = String(state.score);
    highScoreEl.textContent = String(highScore);
    comboEl.textContent = String(state.combo);
    linesEl.textContent = String(state.lines);
  }

  function render() {
    const preview = getPreviewTarget();
    drawGridAndBlocks(preview);
    drawTray();
    drawDraggedPiece();
    drawFloatText();
    updateHud();
  }

  function selectTrayPiece(index) {
    const piece = state.tray[index];
    if (!piece || state.gameOver) return;
    selectedIndex = index;
    const fit = findValidPlacement(state.board, piece);
    cursorX = fit ? fit.x : 0;
    cursorY = fit ? fit.y : 0;
    render();
  }

  function moveCursor(dx, dy) {
    if (selectedIndex === null || !state.tray[selectedIndex]) return;
    const { width, height } = getPieceBounds(state.tray[selectedIndex]);
    cursorX = Math.max(0, Math.min(BB_SIZE - width, cursorX + dx));
    cursorY = Math.max(0, Math.min(BB_SIZE - height, cursorY + dy));
    render();
  }

  function restart() {
    state = createBlockBlastState();
    drag = null;
    selectedIndex = null;
    flashRows = [];
    flashCols = [];
    flashTimerMs = 0;
    floatText = "";
    floatTimerMs = 0;
    render();
    onChange();
  }

  function handleKey(event) {
    if (state.gameOver) {
      if (event.code === "KeyR") restart();
      return;
    }

    const code = event.code;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
      event.preventDefault();
    }

    switch (code) {
      case "Digit1":
        selectTrayPiece(0);
        break;
      case "Digit2":
        selectTrayPiece(1);
        break;
      case "Digit3":
        selectTrayPiece(2);
        break;
      case "ArrowLeft":
      case "KeyA":
        moveCursor(-1, 0);
        break;
      case "ArrowRight":
      case "KeyD":
        moveCursor(1, 0);
        break;
      case "ArrowUp":
      case "KeyW":
        moveCursor(0, -1);
        break;
      case "ArrowDown":
      case "KeyS":
        moveCursor(0, 1);
        break;
      case "Space":
      case "Enter":
        if (selectedIndex !== null) {
          commitPlacement(selectedIndex, cursorX, cursorY);
        }
        break;
      case "Escape":
        selectedIndex = null;
        render();
        break;
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!active || state.gameOver) return;
    const { x, y } = canvasCoords(event);
    const index = hitTestTray(x, y);
    if (index === -1) return;

    event.preventDefault();
    selectedIndex = null;
    drag = {
      index,
      pointerId: event.pointerId,
      pointerType: event.pointerType || "mouse",
      cx: x,
      cy: y
    };
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic pointers without capture support
    }
    render();
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!active || !drag || event.pointerId !== drag.pointerId) return;
    const { x, y } = canvasCoords(event);
    drag.cx = x;
    drag.cy = y;
    render();
  });

  function finishDrag(event, shouldPlace) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const currentDrag = drag;
    drag = null;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if not captured
    }

    if (shouldPlace && active && !state.gameOver) {
      const pos = getDragGridPos(currentDrag);
      if (pos && canPlacePiece(state.board, state.tray[currentDrag.index], pos.gx, pos.gy)) {
        commitPlacement(currentDrag.index, pos.gx, pos.gy);
        return;
      }
    }
    render();
  }

  canvas.addEventListener("pointerup", (event) => finishDrag(event, true));
  canvas.addEventListener("pointercancel", (event) => finishDrag(event, false));

  function activate() {
    active = true;
    render();
  }

  function deactivate() {
    active = false;
    drag = null;
  }

  function update(deltaMs) {
    if (!active) return false;
    let changed = false;
    if (flashTimerMs > 0) {
      flashTimerMs = Math.max(0, flashTimerMs - deltaMs);
      if (flashTimerMs === 0) {
        flashRows = [];
        flashCols = [];
      }
      changed = true;
    }
    if (floatTimerMs > 0) {
      floatTimerMs = Math.max(0, floatTimerMs - deltaMs);
      if (floatTimerMs === 0) floatText = "";
      changed = true;
    }
    if (changed) render();
    return false;
  }

  function getStatus() {
    return { paused: false, gameOver: state.gameOver };
  }

  function getOverlay() {
    if (!state.gameOver) return null;
    return {
      title: "Game Over",
      message: `Score: ${state.score} · Best: ${highScore}`,
      button: "Play Again"
    };
  }

  function onOverlayAction() {
    if (state.gameOver) restart();
  }

  return {
    id: "blockblast",
    title: "Block Blast",
    canPause: false,
    activate,
    deactivate,
    update,
    render,
    handleKey,
    restart,
    togglePause: () => {},
    getStatus,
    getOverlay,
    onOverlayAction
  };
}


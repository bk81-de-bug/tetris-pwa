export const TETRIS_HIGH_SCORE_KEY = "tetris-pwa-high-score";
export const BLOCK_BLAST_HIGH_SCORE_KEY = "block-blast-high-score";
export const LAST_MODE_KEY = "tetris-pwa-last-mode";

export function loadHighScore(key) {
  try {
    const val = Number.parseInt(localStorage.getItem(key) || "0", 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

export function loadLastMode(validModes, fallbackMode) {
  try {
    const value = localStorage.getItem(LAST_MODE_KEY);
    return validModes.includes(value) ? value : fallbackMode;
  } catch {
    return fallbackMode;
  }
}

export function saveLastMode(modeId) {
  try {
    localStorage.setItem(LAST_MODE_KEY, modeId);
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

export function drawCell(ctx, x, y, size, color, { ghost = false, alpha = 1 } = {}) {
  const pad = Math.max(1, Math.floor(size * 0.06));
  const px = x * size + pad;
  const py = y * size + pad;
  const s = size - pad * 2;

  if (ghost) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45 * alpha;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    ctx.restore();
    return;
  }

  ctx.save();
  if (alpha !== 1) ctx.globalAlpha = alpha;

  ctx.fillStyle = color;
  ctx.fillRect(px, py, s, s);

  const bevel = Math.max(2, Math.floor(s * 0.14));
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(px, py, s, bevel);
  ctx.fillRect(px, py, bevel, s);

  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.fillRect(px, py + s - bevel, s, bevel);
  ctx.fillRect(px + s - bevel, py, bevel, s);

  ctx.restore();
}

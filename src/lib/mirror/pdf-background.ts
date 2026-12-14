export function isWhitePaper(
  ctx: CanvasRenderingContext2D,
  box: { x0: number; y0: number; x1: number; y1: number },
): boolean {
  // Inspect a narrow ring around the glyph box, not the glyph pixels themselves.
  const margin = 6;
  const left = Math.max(0, Math.floor(box.x0 - margin));
  const top = Math.max(0, Math.floor(box.y0 - margin));
  const right = Math.min(ctx.canvas.width, Math.ceil(box.x1 + margin));
  const bottom = Math.min(ctx.canvas.height, Math.ceil(box.y1 + margin));
  const width = right - left;
  const height = bottom - top;
  if (width < 4 || height < 4) return false;
  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(left, top, width, height).data;
  } catch {
    return false;
  }
  let white = 0;
  let sampled = 0;
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / 500)));
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const insideGlyphBox = x >= box.x0 - left && x <= box.x1 - left && y >= box.y0 - top && y <= box.y1 - top;
      if (insideGlyphBox) continue;
      const offset = (y * width + x) * 4;
      if (pixels[offset] > 245 && pixels[offset + 1] > 245 && pixels[offset + 2] > 245) white += 1;
      sampled += 1;
    }
  }
  return sampled > 0 && white / sampled >= 0.985;
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { isWhitePaper } from "./pdf-background.ts";

function contextWithColor(red: number, green: number, blue: number) {
  return {
    canvas: { width: 120, height: 80 },
    getImageData: (_x: number, _y: number, width: number, height: number) => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let offset = 0; offset < data.length; offset += 4) {
        data[offset] = red;
        data[offset + 1] = green;
        data[offset + 2] = blue;
        data[offset + 3] = 255;
      }
      return { data };
    },
  } as unknown as CanvasRenderingContext2D;
}

const lineBox = { x0: 30, y0: 30, x1: 90, y1: 42 };

test("PDF text replacement is allowed on near-white paper", () => {
  assert.equal(isWhitePaper(contextWithColor(255, 255, 255), lineBox), true);
});

test("PDF text replacement is refused on colored or photographic backgrounds", () => {
  assert.equal(isWhitePaper(contextWithColor(210, 225, 235), lineBox), false);
});

test("PDF background detection fails closed when canvas pixels cannot be read", () => {
  const unreadable = {
    canvas: { width: 120, height: 80 },
    getImageData: () => { throw new Error("canvas unavailable"); },
  } as unknown as CanvasRenderingContext2D;
  assert.equal(isWhitePaper(unreadable, lineBox), false);
});

test("PDF background detection refuses too-small page regions", () => {
  const tiny = {
    canvas: { width: 3, height: 3 },
    getImageData: () => ({ data: new Uint8ClampedArray(3 * 3 * 4).fill(255) }),
  } as unknown as CanvasRenderingContext2D;
  assert.equal(isWhitePaper(tiny, lineBox), false);
});

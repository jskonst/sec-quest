import type { Point } from '../game/types.ts';

export interface RectSize { left: number; top: number; width: number; height: number }

/** CSS client coordinates to logical canvas pixels, not device pixels. */
export function canvasPoint(client: Point, rect: RectSize, size: { width: number; height: number }): Point {
  return { x: (client.x - rect.left) / rect.width * size.width, y: (client.y - rect.top) / rect.height * size.height };
}

/** Return a new world-space point using the camera of the displayed frame. */
export function worldPoint(canvas: Point, camera: Point, zoom: number): Point {
  return { x: canvas.x / zoom + camera.x, y: canvas.y / zoom + camera.y };
}

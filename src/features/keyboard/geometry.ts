import type { KleKey } from "../../core/layout/kleSerial";

export const KEY_SIZE_RATIO = 3.2;
export const KEY_SPACING_RATIO = 0.2;
export const KEY_ROUNDNESS = 0.08;
export const KEYBOARD_WIDGET_PADDING = 5;
export const KEYBOARD_WIDGET_MASK_HEIGHT = 0.65;
export const KEYBOARD_WIDGET_NONMASK_PADDING = 0.02;
export const SHADOW_SIDE_PADDING = 0.1;
export const SHADOW_TOP_PADDING = 0.05;
export const SHADOW_BOTTOM_PADDING = 0.15;

export type KeyShapeKind = "key" | "encoder";

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Bounds extends Rect {
  right: number;
  bottom: number;
}

export interface KeyboardGeometryInput {
  key: KleKey;
  id?: string;
  kind?: KeyShapeKind;
  masked?: boolean;
  encoderDir?: 0 | 1;
}

export interface KeyboardGeometryOptions {
  baseScale?: number;
  zoom?: number;
  padding?: number;
}

export interface KeyGeometry {
  id: string;
  index: number;
  kind: KeyShapeKind;
  source: KleKey;
  masked: boolean;
  encoderDir: 0 | 1;
  unit: number;
  spacing: number;
  cornerRadius: number;
  rotation: {
    angle: number;
    origin: Point;
  };
  rect: Rect;
  rect2: Rect;
  hasSecondRect: boolean;
  foregroundRect: Rect;
  foregroundRect2: Rect;
  textRect: Rect;
  nonmaskRect: Rect;
  maskRect: Rect;
  polygon: Point[];
  polygon2: Point[];
  unionPolygon: Point[][];
  maskPolygon: Point[];
  encoderArrow: Point[] | null;
  bounds: Bounds;
}

export interface KeyboardGeometry {
  keys: KeyGeometry[];
  bounds: Bounds;
  width: number;
  height: number;
  padding: number;
  zoom: number;
}

export interface HitTestResult {
  key: KeyGeometry;
  masked: boolean;
}

function roundRect(rect: Rect): Rect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  };
}

function rectBottomRight(rect: Rect): Point {
  return {
    x: rect.x + rect.width - 1,
    y: rect.y + rect.height - 1
  };
}

function rectToPolygon(rect: Rect): Point[] {
  const bottomRight = rectBottomRight(rect);
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x, y: bottomRight.y },
    { x: bottomRight.x, y: bottomRight.y },
    { x: bottomRight.x, y: rect.y }
  ];
}

export function transformPoint(point: Point, angleDegrees: number, origin: Point, shift: Point = { x: 0, y: 0 }): Point {
  const radians = (angleDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const x = point.x - origin.x;
  const y = point.y - origin.y;

  return {
    x: shift.x + origin.x + x * cos - y * sin,
    y: shift.y + origin.y + x * sin + y * cos
  };
}

function transformPolygon(points: Point[], angleDegrees: number, origin: Point, shift: Point): Point[] {
  return points.map((point) => transformPoint(point, angleDegrees, origin, shift));
}

function boundsForPoints(points: readonly Point[]): Bounds {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    left = Math.min(left, point.x);
    top = Math.min(top, point.y);
    right = Math.max(right, point.x);
    bottom = Math.max(bottom, point.y);
  }

  if (points.length === 0) {
    return { x: 0, y: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }

  return {
    x: left,
    y: top,
    right,
    bottom,
    width: right - left,
    height: bottom - top
  };
}

function pointInPolygon(point: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) {
      continue;
    }
    const intersects =
      pi.y > point.y !== pj.y > point.y &&
      point.x < ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y) + pi.x;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

function createKeyGeometry(input: KeyboardGeometryInput, index: number, baseScale: number, shift: Point): KeyGeometry {
  const key = input.key;
  const unit = baseScale * (KEY_SIZE_RATIO + KEY_SPACING_RATIO);
  const spacing = baseScale * KEY_SPACING_RATIO;
  const rotation = {
    angle: key.rotation_angle,
    origin: {
      x: unit * key.rotation_x,
      y: unit * key.rotation_y
    }
  };

  const rect = roundRect({
    x: unit * key.x,
    y: unit * key.y,
    width: unit * key.width - spacing,
    height: unit * key.height - spacing
  });
  const rect2 = roundRect({
    x: unit * key.x + unit * key.x2,
    y: unit * key.y + unit * key.y2,
    width: unit * key.width2 - spacing,
    height: unit * key.height2 - spacing
  });
  const hasSecondRect =
    key.width2 !== key.width || key.height2 !== key.height || key.x2 !== 0 || key.y2 !== 0;

  const polygon = transformPolygon(rectToPolygon(rect), rotation.angle, rotation.origin, shift);
  const polygon2 = transformPolygon(rectToPolygon(rect2), rotation.angle, rotation.origin, shift);
  const unionPolygon = hasSecondRect ? [polygon, polygon2] : [polygon];
  const maskRect = roundRect({
    x: rect.x + unit * SHADOW_SIDE_PADDING,
    y: rect.y + rect.height * (1 - KEYBOARD_WIDGET_MASK_HEIGHT),
    width: rect.width - 2 * unit * SHADOW_SIDE_PADDING,
    height: rect.height * KEYBOARD_WIDGET_MASK_HEIGHT - unit * SHADOW_BOTTOM_PADDING
  });
  const maskPolygon = transformPolygon(rectToPolygon(maskRect), rotation.angle, rotation.origin, shift);
  const allPoints = unionPolygon.flat();
  const bounds = boundsForPoints(allPoints);
  const foregroundRect = roundRect({
    x: rect.x + unit * SHADOW_SIDE_PADDING,
    y: rect.y + unit * SHADOW_TOP_PADDING,
    width: rect.width - 2 * unit * SHADOW_SIDE_PADDING,
    height: rect.height - unit * (SHADOW_BOTTOM_PADDING + SHADOW_TOP_PADDING)
  });
  const foregroundRect2 = roundRect({
    x: rect2.x + unit * SHADOW_SIDE_PADDING,
    y: rect2.y + unit * SHADOW_TOP_PADDING,
    width: rect2.width - 2 * unit * SHADOW_SIDE_PADDING,
    height: rect2.height - unit * (SHADOW_BOTTOM_PADDING + SHADOW_TOP_PADDING)
  });
  const textRect = roundRect({
    x: rect.x,
    y: rect.y + unit * SHADOW_TOP_PADDING,
    width: rect.width,
    height: rect.height - unit * (SHADOW_BOTTOM_PADDING + SHADOW_TOP_PADDING)
  });
  const nonmaskRect = roundRect({
    x: rect.x,
    y: rect.y + unit * KEYBOARD_WIDGET_NONMASK_PADDING,
    width: rect.width,
    height: rect.height * (1 - KEYBOARD_WIDGET_MASK_HEIGHT)
  });
  const encoderArrow =
    input.kind === "encoder"
      ? createEncoderArrow(rect, input.encoderDir ?? 0)
      : null;

  return {
    id: input.id ?? String(index),
    index,
    kind: input.kind ?? "key",
    source: key,
    masked: input.masked ?? false,
    encoderDir: input.encoderDir ?? 0,
    unit,
    spacing,
    cornerRadius: unit * KEY_ROUNDNESS,
    rotation,
    rect,
    rect2,
    hasSecondRect,
    foregroundRect,
    foregroundRect2,
    textRect,
    nonmaskRect,
    maskRect,
    polygon,
    polygon2,
    unionPolygon,
    maskPolygon,
    encoderArrow,
    bounds
  };
}

function createEncoderArrow(rect: Rect, encoderDir: 0 | 1): Point[] {
  const p = rect.height;
  const x = rect.x;
  const y = rect.y + p / 2;
  if (encoderDir === 0) {
    return [
      { x, y },
      { x: x + p / 10, y: y - p / 10 },
      { x, y: y + p / 10 },
      { x: x - p / 10, y: y - p / 10 },
      { x, y }
    ];
  }

  return [
    { x, y },
    { x: x + p / 10, y: y + p / 10 },
    { x, y: y - p / 10 },
    { x: x - p / 10, y: y + p / 10 },
    { x, y }
  ];
}

export function buildKeyboardGeometry(
  inputs: readonly KeyboardGeometryInput[],
  options: KeyboardGeometryOptions = {}
): KeyboardGeometry {
  const baseScale = options.baseScale ?? 1;
  const zoom = options.zoom ?? 1;
  const padding = options.padding ?? KEYBOARD_WIDGET_PADDING;
  const visibleInputs = inputs.filter((input) => !input.key.decal);
  const initialKeys = visibleInputs.map((input, index) => createKeyGeometry(input, index, baseScale, { x: 0, y: 0 }));
  const initialBounds = boundsForPoints(initialKeys.flatMap((key) => key.unionPolygon.flat()));
  const shift = {
    x: -initialBounds.x + padding,
    y: -initialBounds.y + padding
  };
  const keys = visibleInputs.map((input, index) => createKeyGeometry(input, index, baseScale, shift));
  keys.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);

  const bounds = boundsForPoints(keys.flatMap((key) => key.unionPolygon.flat()));
  return {
    keys,
    bounds,
    width: Math.round(bounds.right * zoom + 2 * padding),
    height: Math.round(bounds.bottom * zoom + 2 * padding),
    padding,
    zoom
  };
}

export function hitTestKeyboard(
  geometry: KeyboardGeometry,
  point: Point,
  options: { zoom?: number } = {}
): HitTestResult | null {
  const zoom = options.zoom ?? geometry.zoom;
  const unscaledPoint = {
    x: point.x / zoom,
    y: point.y / zoom
  };

  for (const key of geometry.keys) {
    if (key.masked && pointInPolygon(unscaledPoint, key.maskPolygon)) {
      return { key, masked: true };
    }
    if (key.unionPolygon.some((polygon) => pointInPolygon(unscaledPoint, polygon))) {
      return { key, masked: false };
    }
  }

  return null;
}

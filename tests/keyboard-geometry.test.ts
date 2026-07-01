import { describe, expect, it } from "vitest";

import { createKey, type KleKey } from "../src/core/layout/kleSerial";
import {
  buildKeyboardGeometry,
  hitTestKeyboard,
  KEY_SIZE_RATIO,
  KEY_SPACING_RATIO,
  KEYBOARD_WIDGET_PADDING,
  type Point
} from "../src/features/keyboard/geometry";

function key(overrides: Partial<KleKey> = {}): KleKey {
  return { ...createKey(), ...overrides };
}

function expectClosePoint(actual: Point, expected: Point): void {
  expect(actual.x).toBeCloseTo(expected.x, 6);
  expect(actual.y).toBeCloseTo(expected.y, 6);
}

describe("keyboard geometry", () => {
  it("uses Python key units, spacing, padding, stable key dimensions, and overall bounds", () => {
    const geometry = buildKeyboardGeometry([{ id: "esc", key: key() }]);
    const rendered = geometry.keys[0];

    expect(rendered).toBeDefined();
    expect(rendered?.unit).toBe(KEY_SIZE_RATIO + KEY_SPACING_RATIO);
    expect(rendered?.spacing).toBe(KEY_SPACING_RATIO);
    expect(rendered?.rect).toEqual({ x: 0, y: 0, width: 3, height: 3 });
    expect(rendered?.textRect).toEqual({ x: 0, y: 0, width: 3, height: 2 });
    expect(rendered?.foregroundRect).toEqual({ x: 0, y: 0, width: 2, height: 2 });
    expect(rendered?.polygon).toEqual([
      { x: KEYBOARD_WIDGET_PADDING, y: KEYBOARD_WIDGET_PADDING },
      { x: KEYBOARD_WIDGET_PADDING, y: KEYBOARD_WIDGET_PADDING + 2 },
      { x: KEYBOARD_WIDGET_PADDING + 2, y: KEYBOARD_WIDGET_PADDING + 2 },
      { x: KEYBOARD_WIDGET_PADDING + 2, y: KEYBOARD_WIDGET_PADDING }
    ]);
    expect(geometry.bounds).toEqual({
      x: KEYBOARD_WIDGET_PADDING,
      y: KEYBOARD_WIDGET_PADDING,
      right: KEYBOARD_WIDGET_PADDING + 2,
      bottom: KEYBOARD_WIDGET_PADDING + 2,
      width: 2,
      height: 2
    });
    expect(geometry.width).toBe(17);
    expect(geometry.height).toBe(17);
  });

  it("builds split keys as two hit-testable rectangles with a union shape", () => {
    const geometry = buildKeyboardGeometry([
      {
        id: "iso-enter",
        key: key({ width: 1.25, height: 1, x2: 0.25, y2: 1, width2: 1, height2: 1 })
      }
    ]);
    const rendered = geometry.keys[0];

    expect(rendered?.hasSecondRect).toBe(true);
    expect(rendered?.unionPolygon).toHaveLength(2);
    expect(rendered?.rect).toEqual({ x: 0, y: 0, width: 4, height: 3 });
    expect(rendered?.rect2).toEqual({ x: 1, y: 3, width: 3, height: 3 });
    expect(hitTestKeyboard(geometry, { x: 6, y: 6 })?.key.id).toBe("iso-enter");
    expect(hitTestKeyboard(geometry, { x: 7, y: 9 })?.key.id).toBe("iso-enter");
  });

  it("places masked inner polygons first during hit testing", () => {
    const geometry = buildKeyboardGeometry([{ id: "masked", key: key({ width: 2 }), masked: true }], {
      baseScale: 10
    });
    const rendered = geometry.keys[0];

    expect(rendered?.maskRect).toEqual({ x: 3, y: 11, width: 59, height: 16 });
    expect(rendered?.maskPolygon).toEqual([
      { x: 8, y: 16 },
      { x: 8, y: 31 },
      { x: 66, y: 31 },
      { x: 66, y: 16 }
    ]);
    expect(hitTestKeyboard(geometry, { x: 20, y: 20 })).toMatchObject({
      key: { id: "masked" },
      masked: true
    });
    expect(hitTestKeyboard(geometry, { x: 20, y: 10 })).toMatchObject({
      key: { id: "masked" },
      masked: false
    });
  });

  it("builds encoder circular geometry metadata and directional arrow polygons", () => {
    const geometry = buildKeyboardGeometry([
      { id: "encoder-ccw", key: key(), kind: "encoder", encoderDir: 0 },
      { id: "encoder-cw", key: key({ x: 1.5 }), kind: "encoder", encoderDir: 1 }
    ]);

    const ccw = geometry.keys.find((item) => item.id === "encoder-ccw");
    const cw = geometry.keys.find((item) => item.id === "encoder-cw");
    expect(ccw?.kind).toBe("encoder");
    expect(ccw?.encoderArrow).toEqual([
      { x: 0, y: 1.5 },
      { x: 0.3, y: 1.2 },
      { x: 0, y: 1.8 },
      { x: -0.3, y: 1.2 },
      { x: 0, y: 1.5 }
    ]);
    expect(cw?.encoderArrow).toEqual([
      { x: 5, y: 1.5 },
      { x: 5.3, y: 1.8 },
      { x: 5, y: 1.2 },
      { x: 4.7, y: 1.8 },
      { x: 5, y: 1.5 }
    ]);
  });

  it("applies rotation origin and angle to all polygon coordinates", () => {
    const geometry = buildKeyboardGeometry([
      {
        id: "rotated",
        key: key({ x: 1, y: 0, rotation_x: 1, rotation_y: 0, rotation_angle: 90 })
      }
    ]);
    const rendered = geometry.keys[0];

    expect(rendered?.rotation.origin).toEqual({ x: 3.4000000000000004, y: 0 });
    expect(rendered?.rotation.angle).toBe(90);
    expectClosePoint(rendered!.polygon[0]!, { x: 7, y: 5 });
    expectClosePoint(rendered!.polygon[1]!, { x: 5, y: 5 });
    expectClosePoint(rendered!.polygon[2]!, { x: 5, y: 7 });
    expectClosePoint(rendered!.polygon[3]!, { x: 7, y: 7 });
    expect(hitTestKeyboard(geometry, { x: 6, y: 6 })?.key.id).toBe("rotated");
  });

  it("restores scaled hit-test coordinates before matching", () => {
    const geometry = buildKeyboardGeometry([{ id: "scaled", key: key() }], { zoom: 2 });

    expect(hitTestKeyboard(geometry, { x: 12, y: 12 })).toMatchObject({
      key: { id: "scaled" },
      masked: false
    });
    expect(hitTestKeyboard(geometry, { x: 4, y: 4 })).toBeNull();
  });

  it("filters decal keys out of rendering and hit testing", () => {
    const geometry = buildKeyboardGeometry([
      { id: "decal", key: key({ decal: true }) },
      { id: "real", key: key({ x: 1.5 }) }
    ]);

    expect(geometry.keys.map((item) => item.id)).toEqual(["real"]);
    expect(hitTestKeyboard(geometry, { x: 6, y: 6 })?.key.id).toBe("real");
    expect(hitTestKeyboard(geometry, { x: 3, y: 3 })).toBeNull();
  });
});

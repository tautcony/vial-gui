import { describe, expect, it } from "vitest";

import {
  CMD_VIA_LIGHTING_GET_VALUE,
  CMD_VIA_LIGHTING_SAVE,
  CMD_VIA_LIGHTING_SET_VALUE,
  QMK_RGBLIGHT_BRIGHTNESS,
  QMK_RGBLIGHT_COLOR,
  VIALRGB_GET_INFO,
  VIALRGB_GET_MODE,
  VIALRGB_GET_SUPPORTED,
  VIALRGB_SET_MODE
} from "../../src/core/protocol/constants";
import {
  buildLightingGetValueCommand,
  buildLightingSaveCommand,
  buildLightingSetValueCommand,
  buildVialRgbInfoCommand,
  buildVialRgbModeCommand,
  buildVialRgbSetModeCommand,
  buildVialRgbSupportedCommand,
  parseLightingColor,
  parseLightingValue,
  parseVialRgbInfo,
  parseVialRgbMode,
  parseVialRgbSupportedEffects
} from "../../src/core/protocol/lighting";

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex").toUpperCase();
}

describe("protocol lighting command packing", () => {
  it("packs QMK lighting get, set, and save commands", () => {
    expect(hex(buildLightingGetValueCommand(QMK_RGBLIGHT_BRIGHTNESS))).toBe("0880");
    expect(hex(buildLightingSetValueCommand(QMK_RGBLIGHT_BRIGHTNESS, 201))).toBe("0780C9");
    expect(hex(buildLightingSetValueCommand(QMK_RGBLIGHT_COLOR, 11, 22))).toBe("07830B16");
    expect(buildLightingSaveCommand()).toEqual(Uint8Array.of(CMD_VIA_LIGHTING_SAVE));
  });

  it("packs VialRGB commands using little-endian mode/effect ids", () => {
    expect(buildVialRgbInfoCommand()).toEqual(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_INFO));
    expect(buildVialRgbModeCommand()).toEqual(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_MODE));
    expect(hex(buildVialRgbSupportedCommand(0x1234))).toBe("08423412");
    expect(hex(buildVialRgbSetModeCommand(0x1234, 99, [33, 44, 55]))).toBe("0741341263212C37");
    expect(buildVialRgbSetModeCommand(0, 0, [0, 0, 0])[0]).toBe(CMD_VIA_LIGHTING_SET_VALUE);
    expect(buildVialRgbSetModeCommand(0, 0, [0, 0, 0])[1]).toBe(VIALRGB_SET_MODE);
  });

  it("parses QMK and VialRGB lighting responses", () => {
    expect(parseLightingValue(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_BRIGHTNESS, 123))).toBe(123);
    expect(parseLightingColor(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, QMK_RGBLIGHT_COLOR, 11, 22))).toEqual([11, 22]);
    expect(parseVialRgbInfo(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_INFO, 1, 0, 128))).toEqual({
      protocolVersion: 1,
      maximumBrightness: 128
    });
    expect(
      parseVialRgbSupportedEffects(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_SUPPORTED, 1, 0, 44, 0, 255, 255))
    ).toEqual([1, 44]);
    expect(parseVialRgbMode(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_MODE, 2, 0, 99, 33, 44, 55))).toEqual({
      mode: 2,
      speed: 99,
      hsv: [33, 44, 55]
    });
  });
});

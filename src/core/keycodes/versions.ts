export type KeycodeProtocol = 5 | 6;

export interface KeycodeVersionData {
  kc: Readonly<Record<string, number>>;
  masked: ReadonlySet<number>;
}

const commonKc: Record<string, number> = {
  QK_LAYER_TAP: 0x4000,
  MOD_LCTL: 0x01,
  MOD_LSFT: 0x02,
  MOD_LALT: 0x04,
  MOD_LGUI: 0x08,
  MOD_RCTL: 0x11,
  MOD_RSFT: 0x12,
  MOD_RALT: 0x14,
  MOD_RGUI: 0x18,
  MOD_HYPR: 0x0f,
  MOD_MEH: 0x07,
  ON_PRESS: 1,
  QK_LCTL: 0x0100,
  QK_LSFT: 0x0200,
  QK_LALT: 0x0400,
  QK_LGUI: 0x0800,
  QK_RCTL: 0x1100,
  QK_RSFT: 0x1200,
  QK_RALT: 0x1400,
  QK_RGUI: 0x1800,

  "C_S(kc)": 0x0300,
  "HYPR(kc)": 0x0f00,
  "LALT(kc)": 0x0400,
  "LCA(kc)": 0x0500,
  "LAG(kc)": 0x0c00,
  "LCAG(kc)": 0x0d00,
  "LCG(kc)": 0x0900,
  "LCTL(kc)": 0x0100,
  "LGUI(kc)": 0x0800,
  "LSA(kc)": 0x0600,
  "LSFT(kc)": 0x0200,
  "MEH(kc)": 0x0700,
  "RALT(kc)": 0x1400,
  "RCG(kc)": 0x1900,
  "RCTL(kc)": 0x1100,
  "RGUI(kc)": 0x1800,
  "RSFT(kc)": 0x1200,
  "SGUI(kc)": 0x0a00,

  KC_NO: 0x00,
  KC_TRNS: 0x01,
  KC_A: 0x04,
  KC_B: 0x05,
  KC_C: 0x06,
  KC_D: 0x07,
  KC_E: 0x08,
  KC_F: 0x09,
  KC_G: 0x0a,
  KC_H: 0x0b,
  KC_I: 0x0c,
  KC_J: 0x0d,
  KC_K: 0x0e,
  KC_L: 0x0f,
  KC_M: 0x10,
  KC_N: 0x11,
  KC_O: 0x12,
  KC_P: 0x13,
  KC_Q: 0x14,
  KC_R: 0x15,
  KC_S: 0x16,
  KC_T: 0x17,
  KC_U: 0x18,
  KC_V: 0x19,
  KC_W: 0x1a,
  KC_X: 0x1b,
  KC_Y: 0x1c,
  KC_Z: 0x1d,
  KC_1: 0x1e,
  KC_2: 0x1f,
  KC_3: 0x20,
  KC_4: 0x21,
  KC_5: 0x22,
  KC_6: 0x23,
  KC_7: 0x24,
  KC_8: 0x25,
  KC_9: 0x26,
  KC_0: 0x27,
  KC_ENTER: 0x28,
  KC_ESCAPE: 0x29,
  KC_BSPACE: 0x2a,
  KC_TAB: 0x2b,
  KC_SPACE: 0x2c,
  KC_MINUS: 0x2d,
  KC_EQUAL: 0x2e,
  KC_LBRACKET: 0x2f,
  KC_RBRACKET: 0x30,
  KC_BSLASH: 0x31,
  KC_NONUS_HASH: 0x32,
  KC_SCOLON: 0x33,
  KC_QUOTE: 0x34,
  KC_GRAVE: 0x35,
  KC_COMMA: 0x36,
  KC_DOT: 0x37,
  KC_SLASH: 0x38,
  KC_CAPSLOCK: 0x39,
  KC_F1: 0x3a,
  KC_F2: 0x3b,
  KC_F3: 0x3c,
  KC_F4: 0x3d,
  KC_F5: 0x3e,
  KC_F6: 0x3f,
  KC_F7: 0x40,
  KC_F8: 0x41,
  KC_F9: 0x42,
  KC_F10: 0x43,
  KC_F11: 0x44,
  KC_F12: 0x45,
  KC_PSCREEN: 0x46,
  KC_SCROLLLOCK: 0x47,
  KC_PAUSE: 0x48,
  KC_INSERT: 0x49,
  KC_HOME: 0x4a,
  KC_PGUP: 0x4b,
  KC_DELETE: 0x4c,
  KC_END: 0x4d,
  KC_PGDOWN: 0x4e,
  KC_RIGHT: 0x4f,
  KC_LEFT: 0x50,
  KC_DOWN: 0x51,
  KC_UP: 0x52,
  KC_NUMLOCK: 0x53,
  KC_KP_SLASH: 0x54,
  KC_KP_ASTERISK: 0x55,
  KC_KP_MINUS: 0x56,
  KC_KP_PLUS: 0x57,
  KC_KP_ENTER: 0x58,
  KC_KP_1: 0x59,
  KC_KP_2: 0x5a,
  KC_KP_3: 0x5b,
  KC_KP_4: 0x5c,
  KC_KP_5: 0x5d,
  KC_KP_6: 0x5e,
  KC_KP_7: 0x5f,
  KC_KP_8: 0x60,
  KC_KP_9: 0x61,
  KC_KP_0: 0x62,
  KC_KP_DOT: 0x63,
  KC_NONUS_BSLASH: 0x64,
  KC_APPLICATION: 0x65,
  KC_KP_EQUAL: 0x67,
  KC_KP_COMMA: 0x85,
  KC_RO: 0x87,
  KC_KANA: 0x88,
  KC_JYEN: 0x89,
  KC_HENK: 0x8a,
  KC_MHEN: 0x8b,
  KC_LANG1: 0x90,
  KC_LANG2: 0x91,
  KC_LCTRL: 0xe0,
  KC_LSHIFT: 0xe1,
  KC_LALT: 0xe2,
  KC_LGUI: 0xe3,
  KC_RCTRL: 0xe4,
  KC_RSHIFT: 0xe5,
  KC_RALT: 0xe6,
  KC_RGUI: 0xe7,
  KC_MS_U: 0xf0,
  KC_MS_D: 0xf1,
  KC_MS_L: 0xf2,
  KC_MS_R: 0xf3,
  KC_BTN1: 0xf4,
  KC_BTN2: 0xf5,
  KC_BTN3: 0xf6,
  KC_BTN4: 0xf7,
  KC_BTN5: 0xf8,
  KC_WH_U: 0xf9,
  KC_WH_D: 0xfa,
  KC_WH_L: 0xfb,
  KC_WH_R: 0xfc,
  KC_ACL0: 0xfd,
  KC_ACL1: 0xfe,
  KC_ACL2: 0xff,

  KC_TILD: 0x0235,
  KC_EXLM: 0x021e,
  KC_AT: 0x021f,
  KC_HASH: 0x0220,
  KC_DLR: 0x0221,
  KC_PERC: 0x0222,
  KC_CIRC: 0x0223,
  KC_AMPR: 0x0224,
  KC_ASTR: 0x0225,
  KC_LPRN: 0x0226,
  KC_RPRN: 0x0227,
  KC_UNDS: 0x022d,
  KC_PLUS: 0x022e,
  KC_LCBR: 0x022f,
  KC_RCBR: 0x0230,
  KC_PIPE: 0x0231,
  KC_COLN: 0x0233,
  KC_DQUO: 0x0234,
  KC_LT: 0x0236,
  KC_GT: 0x0237,
  KC_QUES: 0x0238,
};

const v5Only: Record<string, number> = {
  QK_TO: 0x5000,
  QK_MOMENTARY: 0x5100,
  QK_DEF_LAYER: 0x5200,
  QK_TOGGLE_LAYER: 0x5300,
  QK_ONE_SHOT_LAYER: 0x5400,
  QK_ONE_SHOT_MOD: 0x5500,
  QK_TAP_DANCE: 0x5700,
  QK_LAYER_TAP_TOGGLE: 0x5800,
  QK_LAYER_MOD: 0x5900,
  QK_MOD_TAP: 0x6000,
  QK_MACRO: 0x5f12,
  QK_KB: 0x5f80,
  QK_BOOT: 0x5c00,
  QK_CLEAR_EEPROM: 0x5cdf,
  FN_MO13: 0x5f10,
  FN_MO23: 0x5f11,
  QK_REBOOT: 0x999d,
  QK_PERSISTENT_DEF_LAYER: 0x999a0,
  QK_CAPS_WORD_TOGGLE: 0x999e,
  QK_LAYER_LOCK: 0x999f,
  QK_REPEAT_KEY: 0x999c0,
  QK_ALT_REPEAT_KEY: 0x999c1,
  QMK_LM_SHIFT: 4,
  QMK_LM_MASK: 0x0f,
  DYN_REC_START1: 0x5d03,
  DYN_REC_START2: 0x5d04,
  DYN_REC_STOP: 0x5d05,
  DYN_MACRO_PLAY1: 0x5d06,
  DYN_MACRO_PLAY2: 0x5d07,
  "ALL_T(kc)": 0x6f00,
  "C_S_T(kc)": 0x6300,
  "LALT_T(kc)": 0x6400,
  "LCA_T(kc)": 0x6500,
  "LAG_T(kc)": 0x6c00,
  "LCAG_T(kc)": 0x6d00,
  "LCG_T(kc)": 0x6900,
  "LCTL_T(kc)": 0x6100,
  "LGUI_T(kc)": 0x6800,
  "LSA_T(kc)": 0x6600,
  "LSFT_T(kc)": 0x6200,
  "MEH_T(kc)": 0x6700,
  "RALT_T(kc)": 0x7400,
  "RCAG_T(kc)": 0x7d00,
  "RCG_T(kc)": 0x7900,
  "RCTL_T(kc)": 0x7100,
  "RGUI_T(kc)": 0x7800,
  "RSFT_T(kc)": 0x7200,
  "SGUI_T(kc)": 0x6a00,
  CMB_TOG: 0x5cf9,
};

const v6Only: Record<string, number> = {
  QK_TO: 0x5200,
  QK_MOMENTARY: 0x5220,
  QK_DEF_LAYER: 0x5240,
  QK_TOGGLE_LAYER: 0x5260,
  QK_ONE_SHOT_LAYER: 0x5280,
  QK_ONE_SHOT_MOD: 0x52a0,
  QK_LAYER_TAP_TOGGLE: 0x52c0,
  QK_PERSISTENT_DEF_LAYER: 0x52e0,
  QK_LAYER_MOD: 0x5000,
  QK_MOD_TAP: 0x2000,
  QK_TAP_DANCE: 0x5700,
  QK_MACRO: 0x7700,
  QK_KB: 0x7e00,
  QK_BOOT: 0x7c00,
  QK_REBOOT: 0x7c01,
  QK_CLEAR_EEPROM: 0x7c03,
  QK_CAPS_WORD_TOGGLE: 0x7c73,
  FN_MO13: 0x7c77,
  FN_MO23: 0x7c78,
  QK_REPEAT_KEY: 0x7c79,
  QK_ALT_REPEAT_KEY: 0x7c7a,
  QK_LAYER_LOCK: 0x7c7b,
  QMK_LM_SHIFT: 5,
  QMK_LM_MASK: 0x1f,
  DYN_REC_START1: 0x7c53,
  DYN_REC_START2: 0x7c54,
  DYN_REC_STOP: 0x7c55,
  DYN_MACRO_PLAY1: 0x7c56,
  DYN_MACRO_PLAY2: 0x7c57,
  "ALL_T(kc)": 0x2f00,
  "C_S_T(kc)": 0x2300,
  "LALT_T(kc)": 0x2400,
  "LCA_T(kc)": 0x2500,
  "LAG_T(kc)": 0x2c00,
  "LCAG_T(kc)": 0x2d00,
  "LCG_T(kc)": 0x2900,
  "LCTL_T(kc)": 0x2100,
  "LGUI_T(kc)": 0x2800,
  "LSA_T(kc)": 0x2600,
  "LSFT_T(kc)": 0x2200,
  "MEH_T(kc)": 0x2700,
  "RALT_T(kc)": 0x3400,
  "RCAG_T(kc)": 0x3d00,
  "RCG_T(kc)": 0x3900,
  "RCTL_T(kc)": 0x3100,
  "RGUI_T(kc)": 0x3800,
  "RSFT_T(kc)": 0x3200,
  "SGUI_T(kc)": 0x2a00,
  CMB_TOG: 0x7c52,
};

const osmExpressions = [
  "MOD_LSFT",
  "MOD_LCTL",
  "MOD_LALT",
  "MOD_LGUI",
  "MOD_RSFT",
  "MOD_RCTL",
  "MOD_RALT",
  "MOD_RGUI",
  "MOD_LCTL|MOD_LSFT",
  "MOD_LCTL|MOD_LALT",
  "MOD_LCTL|MOD_LGUI",
  "MOD_LSFT|MOD_LALT",
  "MOD_LSFT|MOD_LGUI",
  "MOD_LALT|MOD_LGUI",
  "MOD_LCTL|MOD_LSFT|MOD_LGUI",
  "MOD_LCTL|MOD_LALT|MOD_LGUI",
  "MOD_LSFT|MOD_LALT|MOD_LGUI",
  "MOD_RCTL|MOD_RSFT",
  "MOD_RCTL|MOD_RALT",
  "MOD_RCTL|MOD_RGUI",
  "MOD_RSFT|MOD_RALT",
  "MOD_RSFT|MOD_RGUI",
  "MOD_RALT|MOD_RGUI",
  "MOD_RCTL|MOD_RSFT|MOD_RGUI",
  "MOD_RCTL|MOD_RALT|MOD_RGUI",
  "MOD_RSFT|MOD_RALT|MOD_RGUI",
  "MOD_MEH",
  "MOD_HYPR",
  "MOD_RCTL|MOD_RSFT|MOD_RALT",
  "MOD_RCTL|MOD_RSFT|MOD_RALT|MOD_RGUI",
];

function buildKc(protocol: KeycodeProtocol): Record<string, number> {
  const kc = { ...commonKc, ...(protocol === 6 ? v6Only : v5Only) };
  const get = (name: string): number => {
    const value = kc[name];
    if (value === undefined) {
      throw new Error(`missing keycode version constant ${name}`);
    }
    return value;
  };

  for (const expr of osmExpressions) {
    const mod = expr.split("|").reduce((acc, name) => acc | get(name), 0);
    kc[`OSM(${expr})`] = get("QK_ONE_SHOT_MOD") | mod;
  }

  for (let x = 0; x < 256; x += 1) {
    kc[`M${x}`] = get("QK_MACRO") + x;
    kc[`TD(${x})`] = get("QK_TAP_DANCE") + x;
  }

  for (let x = 0; x < 32; x += 1) {
    kc[`MO(${x})`] = protocol === 6 ? get("QK_MOMENTARY") + x : get("QK_MOMENTARY") | x;
    kc[`DF(${x})`] = protocol === 6 ? get("QK_DEF_LAYER") + x : get("QK_DEF_LAYER") | x;
    kc[`TG(${x})`] = protocol === 6 ? get("QK_TOGGLE_LAYER") + x : get("QK_TOGGLE_LAYER") | x;
    kc[`TT(${x})`] = protocol === 6 ? get("QK_LAYER_TAP_TOGGLE") + x : get("QK_LAYER_TAP_TOGGLE") | x;
    kc[`OSL(${x})`] = protocol === 6 ? get("QK_ONE_SHOT_LAYER") + x : get("QK_ONE_SHOT_LAYER") | x;
    kc[`TO(${x})`] = protocol === 6 ? get("QK_TO") + x : get("QK_TO") | (1 << 4) | x;
    kc[`PDF(${x})`] = get("QK_PERSISTENT_DEF_LAYER") + x;
  }

  for (let x = 0; x < 16; x += 1) {
    kc[`LT${x}(kc)`] = get("QK_LAYER_TAP") | ((x & 0x0f) << 8);
  }

  for (let x = 0; x < 64; x += 1) {
    kc[`USER${x.toString().padStart(2, "0")}`] = get("QK_KB") + x;
  }

  return kc;
}

function buildVersionData(protocol: KeycodeProtocol): KeycodeVersionData {
  const kc = buildKc(protocol);
  const masked = new Set<number>();
  for (const [name, value] of Object.entries(kc)) {
    if (name.endsWith("(kc)")) {
      masked.add(value);
    }
  }
  return { kc, masked };
}

export const keycodesV5 = buildVersionData(5);
export const keycodesV6 = buildVersionData(6);

export function getVersionData(protocol: KeycodeProtocol): KeycodeVersionData {
  return protocol === 6 ? keycodesV6 : keycodesV5;
}

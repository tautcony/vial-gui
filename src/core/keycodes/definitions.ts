export interface KeycodeDefinition {
  qmkId: string;
  label: string;
  tooltip?: string;
  masked?: boolean;
  printable?: string;
  recorderAlias?: readonly string[];
  alias?: readonly string[];
}

function kc(
  qmkId: string,
  label: string,
  extras: Omit<KeycodeDefinition, "qmkId" | "label"> = {},
): KeycodeDefinition {
  return { qmkId, label, ...extras };
}

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) =>
  kc(`KC_${letter}`, letter, {
    printable: letter.toLowerCase(),
    recorderAlias: [letter.toLowerCase()],
  }),
);

const digitRows: Array<[string, string, string]> = [
  ["KC_1", "!\n1", "1"],
  ["KC_2", "@\n2", "2"],
  ["KC_3", "#\n3", "3"],
  ["KC_4", "$\n4", "4"],
  ["KC_5", "%\n5", "5"],
  ["KC_6", "^\n6", "6"],
  ["KC_7", "&\n7", "7"],
  ["KC_8", "*\n8", "8"],
  ["KC_9", "(\n9", "9"],
  ["KC_0", ")\n0", "0"],
];

const digits = digitRows.map(([qmkId, label, printable]) =>
  kc(qmkId, label, { printable, recorderAlias: [printable] }),
);

export const baseKeycodeDefinitions: readonly KeycodeDefinition[] = [
  kc("KC_NO", ""),
  kc("KC_TRNS", "\u25bd", { alias: ["KC_TRANSPARENT"] }),
  ...letters,
  ...digits,
  kc("KC_ENTER", "Enter", { recorderAlias: ["enter"], alias: ["KC_ENT"] }),
  kc("KC_ESCAPE", "Esc", { recorderAlias: ["esc"], alias: ["KC_ESC"] }),
  kc("KC_BSPACE", "Bksp", { recorderAlias: ["backspace"], alias: ["KC_BSPC"] }),
  kc("KC_TAB", "Tab", { recorderAlias: ["tab"] }),
  kc("KC_SPACE", "Space", { recorderAlias: ["space"], alias: ["KC_SPC"] }),
  kc("KC_MINUS", "_\n-", { printable: "-", recorderAlias: ["-"], alias: ["KC_MINS"] }),
  kc("KC_EQUAL", "+\n=", { printable: "=", recorderAlias: ["="], alias: ["KC_EQL"] }),
  kc("KC_LBRACKET", "{\n[", { printable: "[", recorderAlias: ["["], alias: ["KC_LBRC"] }),
  kc("KC_RBRACKET", "}\n]", { printable: "]", recorderAlias: ["]"], alias: ["KC_RBRC"] }),
  kc("KC_BSLASH", "|\n\\", { printable: "\\", recorderAlias: ["\\"], alias: ["KC_BSLS"] }),
  kc("KC_SCOLON", ":\n;", { printable: ";", recorderAlias: [";"], alias: ["KC_SCLN"] }),
  kc("KC_QUOTE", "\"\n'", { printable: "'", recorderAlias: ["'"], alias: ["KC_QUOT"] }),
  kc("KC_GRAVE", "~\n`", { printable: "`", recorderAlias: ["`"], alias: ["KC_GRV", "KC_ZKHK"] }),
  kc("KC_COMMA", "<\n,", { printable: ",", recorderAlias: [","], alias: ["KC_COMM"] }),
  kc("KC_DOT", ">\n.", { printable: ".", recorderAlias: ["."] }),
  kc("KC_SLASH", "?\n/", { printable: "/", recorderAlias: ["/"], alias: ["KC_SLSH"] }),
  kc("KC_CAPSLOCK", "Caps\nLock", { recorderAlias: ["caps lock"], alias: ["KC_CLCK", "KC_CAPS"] }),
  kc("KC_F1", "F1", { recorderAlias: ["f1"] }),
  kc("KC_F2", "F2", { recorderAlias: ["f2"] }),
  kc("KC_F3", "F3", { recorderAlias: ["f3"] }),
  kc("KC_F4", "F4", { recorderAlias: ["f4"] }),
  kc("KC_F5", "F5", { recorderAlias: ["f5"] }),
  kc("KC_F6", "F6", { recorderAlias: ["f6"] }),
  kc("KC_F7", "F7", { recorderAlias: ["f7"] }),
  kc("KC_F8", "F8", { recorderAlias: ["f8"] }),
  kc("KC_F9", "F9", { recorderAlias: ["f9"] }),
  kc("KC_F10", "F10", { recorderAlias: ["f10"] }),
  kc("KC_F11", "F11", { recorderAlias: ["f11"] }),
  kc("KC_F12", "F12", { recorderAlias: ["f12"] }),
  kc("KC_APPLICATION", "Menu", { recorderAlias: ["menu", "left menu", "right menu"], alias: ["KC_APP"] }),
  kc("KC_LCTRL", "LCtrl", { recorderAlias: ["left ctrl", "ctrl"], alias: ["KC_LCTL"] }),
  kc("KC_LSHIFT", "LShift", { recorderAlias: ["left shift", "shift"], alias: ["KC_LSFT"] }),
  kc("KC_LALT", "LAlt", { recorderAlias: ["alt"], alias: ["KC_LOPT"] }),
  kc("KC_LGUI", "LGui", { recorderAlias: ["left windows", "windows"], alias: ["KC_LCMD", "KC_LWIN"] }),
  kc("KC_RCTRL", "RCtrl", { recorderAlias: ["right ctrl"], alias: ["KC_RCTL"] }),
  kc("KC_RSHIFT", "RShift", { recorderAlias: ["right shift"], alias: ["KC_RSFT"] }),
  kc("KC_RALT", "RAlt", { alias: ["KC_ALGR", "KC_ROPT"] }),
  kc("KC_RGUI", "RGui", { recorderAlias: ["right windows"], alias: ["KC_RCMD", "KC_RWIN"] }),
  kc("KC_NONUS_HASH", "~\n#", { tooltip: "Non-US # and ~", alias: ["KC_NUHS"] }),
  kc("KC_NONUS_BSLASH", "|\n\\", { tooltip: "Non-US \\ and |", alias: ["KC_NUBS"] }),

  kc("KC_TILD", "~"),
  kc("KC_EXLM", "!"),
  kc("KC_AT", "@"),
  kc("KC_HASH", "#"),
  kc("KC_DLR", "$"),
  kc("KC_PERC", "%"),
  kc("KC_CIRC", "^"),
  kc("KC_AMPR", "&"),
  kc("KC_ASTR", "*"),
  kc("KC_LPRN", "("),
  kc("KC_RPRN", ")"),
  kc("KC_UNDS", "_"),
  kc("KC_PLUS", "+"),
  kc("KC_LCBR", "{"),
  kc("KC_RCBR", "}"),
  kc("KC_LT", "<"),
  kc("KC_GT", ">"),
  kc("KC_COLN", ":"),
  kc("KC_PIPE", "|"),
  kc("KC_QUES", "?"),
  kc("KC_DQUO", "\""),

  kc("QK_BOOT", "Boot-\nloader", { alias: ["RESET"] }),
  kc("QK_REBOOT", "Reboot"),
  kc("QK_CLEAR_EEPROM", "Clear\nEEPROM", { alias: ["EE_CLR"] }),
  kc("QK_LAYER_LOCK", "Layer\nLock", { alias: ["QK_LLCK"] }),

  kc("LSFT(kc)", "LSft\n(kc)", { masked: true }),
  kc("LCTL(kc)", "LCtl\n(kc)", { masked: true }),
  kc("LALT(kc)", "LAlt\n(kc)", { masked: true }),
  kc("LGUI(kc)", "LGui\n(kc)", { masked: true }),
  kc("RSFT(kc)", "RSft\n(kc)", { masked: true }),
  kc("RCTL(kc)", "RCtl\n(kc)", { masked: true }),
  kc("RALT(kc)", "RAlt\n(kc)", { masked: true }),
  kc("RGUI(kc)", "RGui\n(kc)", { masked: true }),
  kc("C_S(kc)", "LCS\n(kc)", { masked: true, alias: ["LCS(kc)"] }),
  kc("LCA(kc)", "LCA\n(kc)", { masked: true }),
  kc("LCG(kc)", "LCG\n(kc)", { masked: true }),
  kc("LSA(kc)", "LSA\n(kc)", { masked: true }),
  kc("LAG(kc)", "LAG\n(kc)", { masked: true }),
  kc("SGUI(kc)", "LSG\n(kc)", { masked: true, alias: ["LSG(kc)"] }),
  kc("LCAG(kc)", "LCAG\n(kc)", { masked: true }),
  kc("RCG(kc)", "RCG\n(kc)", { masked: true }),
  kc("MEH(kc)", "Meh\n(kc)", { masked: true }),
  kc("HYPR(kc)", "Hyper\n(kc)", { masked: true }),
  kc("LSFT_T(kc)", "LSft_T\n(kc)", { masked: true }),
  kc("LCTL_T(kc)", "LCtl_T\n(kc)", { masked: true }),
  kc("LALT_T(kc)", "LAlt_T\n(kc)", { masked: true }),
  kc("LGUI_T(kc)", "LGui_T\n(kc)", { masked: true }),
  kc("RSFT_T(kc)", "RSft_T\n(kc)", { masked: true }),
  kc("RCTL_T(kc)", "RCtl_T\n(kc)", { masked: true }),
  kc("RALT_T(kc)", "RAlt_T\n(kc)", { masked: true }),
  kc("RGUI_T(kc)", "RGui_T\n(kc)", { masked: true }),
  kc("C_S_T(kc)", "LCS_T\n(kc)", { masked: true, alias: ["LCS_T(kc)"] }),
  kc("LCA_T(kc)", "LCA_T\n(kc)", { masked: true }),
  kc("LCG_T(kc)", "LCG_T\n(kc)", { masked: true }),
  kc("LSA_T(kc)", "LSA_T\n(kc)", { masked: true }),
  kc("LAG_T(kc)", "LAG_T\n(kc)", { masked: true }),
  kc("SGUI_T(kc)", "LSG_T\n(kc)", { masked: true, alias: ["LSG_T(kc)"] }),
  kc("LCAG_T(kc)", "LCAG_T\n(kc)", { masked: true }),
  kc("RCG_T(kc)", "RCG_T\n(kc)", { masked: true }),
  kc("RCAG_T(kc)", "RCAG_T\n(kc)", { masked: true }),
  kc("MEH_T(kc)", "Meh_T\n(kc)", { masked: true }),
  kc("ALL_T(kc)", "ALL_T\n(kc)", { masked: true }),

  kc("CMB_TOG", "Comb\nTog"),
];

export function buildDynamicDefinitions(options: {
  layers: number;
  macroCount: number;
  tapDanceCount: number;
}): KeycodeDefinition[] {
  const result: KeycodeDefinition[] = [];
  if (options.layers >= 4) {
    result.push(kc("FN_MO13", "Fn1\n(Fn3)"), kc("FN_MO23", "Fn2\n(Fn3)"));
  }
  for (const family of ["MO", "DF", "PDF", "TG", "TT", "OSL", "TO"]) {
    for (let layer = 0; layer < options.layers; layer += 1) {
      result.push(kc(`${family}(${layer})`, `${family}(${layer})`));
    }
  }
  for (let layer = 0; layer < Math.min(options.layers, 16); layer += 1) {
    result.push(kc(`LT${layer}(kc)`, `LT ${layer}\n(kc)`, { masked: true }));
  }
  for (let index = 0; index < options.macroCount; index += 1) {
    result.push(kc(`M${index}`, `M${index}`));
  }
  for (const id of ["DYN_REC_START1", "DYN_REC_START2", "DYN_REC_STOP", "DYN_MACRO_PLAY1", "DYN_MACRO_PLAY2"]) {
    result.push(kc(id, id));
  }
  for (let index = 0; index < options.tapDanceCount; index += 1) {
    result.push(kc(`TD(${index})`, `TD(${index})`));
  }
  for (let index = 0; index < 16; index += 1) {
    const qmkId = `USER${index.toString().padStart(2, "0")}`;
    result.push(kc(qmkId, `User ${index}`));
  }
  return result;
}

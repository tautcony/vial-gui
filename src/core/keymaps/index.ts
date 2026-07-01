import type { KeycodeRegistry } from "../keycodes";

export type KeymapOverride = Readonly<Record<string, string>>;

export interface KeymapDefinition {
  name: string;
  override: KeymapOverride;
}

export const qwertyKeymap: KeymapOverride = {};

export const germanKeymap: KeymapOverride = {
  KC_GRAVE: "\u00b0\n^",
  KC_2: "\"\n2",
  KC_3: "\u00a7\n3",
  KC_6: "&\n6",
  KC_7: "/\n7",
  KC_8: "(\n8",
  KC_9: ")\n9",
  KC_0: "=\n0",
  KC_MINUS: "?\n\u00df",
  KC_EQUAL: "`\n\u00b4",
  KC_Y: "Z",
  KC_LBRACKET: "\u00dc",
  KC_RBRACKET: "*\n+",
  KC_SCOLON: "\u00d6",
  KC_QUOTE: "\u00c4",
  KC_NONUS_HASH: "'\n#",
  KC_NONUS_BSLASH: ">\n<",
  KC_Z: "Y",
  KC_COMMA: ";\n,",
  KC_DOT: ":\n.",
  KC_SLASH: "_\n-",
};

export const keymaps: readonly KeymapDefinition[] = [
  { name: "QWERTY", override: qwertyKeymap },
  { name: "German (QWERTZ)", override: germanKeymap },
];

export class KeycodeDisplay {
  private keymapOverride: KeymapOverride;

  constructor(
    private readonly registry: KeycodeRegistry,
    override: KeymapOverride = qwertyKeymap,
  ) {
    this.keymapOverride = override;
  }

  setKeymapOverride(override: KeymapOverride): void {
    this.keymapOverride = override;
  }

  codeIsOverridden(code: string): boolean {
    const key = this.registry.findOuterKeycode(code);
    return key !== undefined && Object.hasOwn(this.keymapOverride, key.qmkId);
  }

  getLabel(code: string): string {
    const key = this.registry.findOuterKeycode(code);
    if (key && Object.hasOwn(this.keymapOverride, key.qmkId)) {
      return this.keymapOverride[key.qmkId]!;
    }
    return this.registry.label(code);
  }

  getMaskLabel(code: string): string {
    const inner = this.registry.findInnerKeycode(code);
    return inner ? this.getLabel(inner.qmkId) : "";
  }
}

export function validateKeymapOverrides(registry: KeycodeRegistry, definitions = keymaps): void {
  for (const keymap of definitions) {
    for (const qmkId of Object.keys(keymap.override)) {
      if (!registry.findByQmkId(qmkId)) {
        throw new Error(`Misconfigured - cannot find QMK keycode ${qmkId}`);
      }
    }
  }
}

import type { KeycodeRegistry } from "./keycodes/registry";

type Token =
  | { kind: "identifier"; value: string }
  | { kind: "number"; value: number }
  | { kind: "operator"; value: "|" | "^" | "&" }
  | { kind: "punct"; value: "(" | ")" | "," }
  | { kind: "eof" };

const functionAliases: Record<string, string> = {
  LOPT: "LALT",
  LCMD: "LGUI",
  LWIN: "LGUI",
  ALGR: "RALT",
  ROPT: "RALT",
  RCMD: "RGUI",
  RWIN: "RGUI",
  SCMD: "SGUI",
  SWIN: "SGUI",
  LSG: "SGUI",
  C: "LCTL",
  S: "LSFT",
  A: "LALT",
  G: "LGUI",
  CTL_T: "LCTL_T",
  SFT_T: "LSFT_T",
  LOPT_T: "LALT_T",
  ROPT_T: "RALT_T",
  ALGR_T: "RALT_T",
  ALT_T: "LALT_T",
  OPT_T: "LALT_T",
  LCMD_T: "LGUI_T",
  LWIN_T: "LGUI_T",
  RCMD_T: "RGUI_T",
  RWIN_T: "RGUI_T",
  GUI_T: "LGUI_T",
  CMD_T: "LGUI_T",
  WIN_T: "LGUI_T",
  SCMD_T: "SGUI_T",
  SWIN_T: "SGUI_T",
  LSG_T: "SGUI_T",
  SAGR_T: "RSA_T",
  ALL_T: "HYPR_T",
};

class Tokenizer {
  private index = 0;

  constructor(private readonly input: string) {}

  next(): Token {
    this.skipWhitespace();
    if (this.index >= this.input.length) {
      return { kind: "eof" };
    }

    const char = this.input[this.index]!;
    if ("(),".includes(char)) {
      this.index += 1;
      return { kind: "punct", value: char as "(" | ")" | "," };
    }
    if ("|^&".includes(char)) {
      this.index += 1;
      return { kind: "operator", value: char as "|" | "^" | "&" };
    }
    if (/[0-9]/.test(char)) {
      return this.readNumber();
    }
    if (/[A-Za-z_]/.test(char)) {
      return this.readIdentifier();
    }
    throw new Error(`unexpected token ${char}`);
  }

  private readNumber(): Token {
    const start = this.index;
    if (this.input.slice(this.index, this.index + 2).toLowerCase() === "0x") {
      this.index += 2;
      while (/[0-9a-fA-F]/.test(this.input[this.index] ?? "")) {
        this.index += 1;
      }
      return { kind: "number", value: Number.parseInt(this.input.slice(start, this.index), 16) };
    }
    while (/[0-9]/.test(this.input[this.index] ?? "")) {
      this.index += 1;
    }
    return { kind: "number", value: Number.parseInt(this.input.slice(start, this.index), 10) };
  }

  private readIdentifier(): Token {
    const start = this.index;
    while (/[A-Za-z0-9_]/.test(this.input[this.index] ?? "")) {
      this.index += 1;
    }
    return { kind: "identifier", value: this.input.slice(start, this.index) };
  }

  private skipWhitespace(): void {
    while (/\s/.test(this.input[this.index] ?? "")) {
      this.index += 1;
    }
  }
}

class Parser {
  private current: Token;

  constructor(
    input: string,
    private readonly registry: KeycodeRegistry,
  ) {
    this.tokenizer = new Tokenizer(input);
    this.current = this.tokenizer.next();
  }

  private readonly tokenizer: Tokenizer;

  parse(): number {
    const value = this.parseBitOr();
    if (this.current.kind !== "eof") {
      throw new Error("unexpected trailing input");
    }
    return value;
  }

  private parseBitOr(): number {
    let value = this.parseBitXor();
    while (this.matchOperator("|")) {
      value |= this.parseBitXor();
    }
    return value;
  }

  private parseBitXor(): number {
    let value = this.parseBitAnd();
    while (this.matchOperator("^")) {
      value ^= this.parseBitAnd();
    }
    return value;
  }

  private parseBitAnd(): number {
    let value = this.parsePrimary();
    while (this.matchOperator("&")) {
      value &= this.parsePrimary();
    }
    return value;
  }

  private parsePrimary(): number {
    if (this.current.kind === "number") {
      const value = this.current.value;
      this.advance();
      return value;
    }
    if (this.matchPunct("(")) {
      const value = this.parseBitOr();
      this.expectPunct(")");
      return value;
    }
    if (this.current.kind === "identifier") {
      const name = this.current.value;
      this.advance();
      if (this.matchPunct("(")) {
        const args: number[] = [];
        if (!this.checkPunct(")")) {
          do {
            args.push(this.parseBitOr());
          } while (this.matchPunct(","));
        }
        this.expectPunct(")");
        return this.call(name, args);
      }
      return this.name(name);
    }
    throw new Error("expected expression");
  }

  private name(name: string): number {
    const keycode = this.registry.findByQmkId(name);
    if (keycode) {
      return this.registry.resolve(keycode.qmkId);
    }
    return this.registry.resolve(name);
  }

  private call(name: string, args: readonly number[]): number {
    const fn = functionAliases[name] ?? name;
    const r = (qmkId: string) => this.registry.resolve(qmkId);
    const one = () => {
      if (args.length !== 1 || args[0] === undefined) {
        throw new Error(`${name} expects one argument`);
      }
      return args[0];
    };
    const two = () => {
      if (args.length !== 2 || args[0] === undefined || args[1] === undefined) {
        throw new Error(`${name} expects two arguments`);
      }
      return [args[0], args[1]] as const;
    };

    switch (fn) {
      case "LCTL":
      case "LSFT":
      case "LALT":
      case "LGUI":
      case "RCTL":
      case "RSFT":
      case "RALT":
      case "RGUI":
        return r(`QK_${fn}`) | one();
      case "C_S":
        return r("QK_LCTL") | r("QK_LSFT") | one();
      case "HYPR":
        return r("QK_LCTL") | r("QK_LSFT") | r("QK_LALT") | r("QK_LGUI") | one();
      case "MEH":
        return r("QK_LCTL") | r("QK_LSFT") | r("QK_LALT") | one();
      case "LCAG":
        return r("QK_LCTL") | r("QK_LALT") | r("QK_LGUI") | one();
      case "SGUI":
        return r("QK_LGUI") | r("QK_LSFT") | one();
      case "LCA":
        return r("QK_LCTL") | r("QK_LALT") | one();
      case "LSA":
        return r("QK_LSFT") | r("QK_LALT") | one();
      case "LAG":
        return r("QK_LALT") | r("QK_LGUI") | one();
      case "RSA":
        return r("QK_RSFT") | r("QK_RALT") | one();
      case "RCS":
        return r("QK_RCTL") | r("QK_RSFT") | one();
      case "LCG":
        return r("QK_LCTL") | r("QK_LGUI") | one();
      case "RCG":
        return r("QK_RCTL") | r("QK_RGUI") | one();
      case "LT": {
        const [layer, kc] = two();
        return r("QK_LAYER_TAP") | ((layer & 0x0f) << 8) | (kc & 0xff);
      }
      case "TO":
        return r("QK_TO") | (r("ON_PRESS") << 0x04) | (one() & 0xff);
      case "MO":
        return r("QK_MOMENTARY") | (one() & 0xff);
      case "DF":
        return r("QK_DEF_LAYER") | (one() & 0xff);
      case "TG":
        return r("QK_TOGGLE_LAYER") | (one() & 0xff);
      case "OSL":
        return r("QK_ONE_SHOT_LAYER") | (one() & 0xff);
      case "LM": {
        const [layer, mod] = two();
        return r("QK_LAYER_MOD") | ((layer & 0x0f) << r("QMK_LM_SHIFT")) | (mod & r("QMK_LM_MASK"));
      }
      case "OSM":
        return r("QK_ONE_SHOT_MOD") | (one() & 0xff);
      case "TT":
        return r("QK_LAYER_TAP_TOGGLE") | (one() & 0xff);
      case "MT": {
        const [mod, kc] = two();
        return r("QK_MOD_TAP") | ((mod & 0x1f) << 8) | (kc & 0xff);
      }
      case "TD":
        return r("QK_TAP_DANCE") | (one() & 0xff);
      case "LCTL_T":
        return this.call("MT", [r("MOD_LCTL"), one()]);
      case "RCTL_T":
        return this.call("MT", [r("MOD_RCTL"), one()]);
      case "LSFT_T":
        return this.call("MT", [r("MOD_LSFT"), one()]);
      case "RSFT_T":
        return this.call("MT", [r("MOD_RSFT"), one()]);
      case "LALT_T":
        return this.call("MT", [r("MOD_LALT"), one()]);
      case "RALT_T":
        return this.call("MT", [r("MOD_RALT"), one()]);
      case "LGUI_T":
        return this.call("MT", [r("MOD_LGUI"), one()]);
      case "RGUI_T":
        return this.call("MT", [r("MOD_RGUI"), one()]);
      case "C_S_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LSFT"), one()]);
      case "MEH_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LSFT") | r("MOD_LALT"), one()]);
      case "LCAG_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LALT") | r("MOD_LGUI"), one()]);
      case "RCAG_T":
        return this.call("MT", [r("MOD_RCTL") | r("MOD_RALT") | r("MOD_RGUI"), one()]);
      case "HYPR_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LSFT") | r("MOD_LALT") | r("MOD_LGUI"), one()]);
      case "SGUI_T":
        return this.call("MT", [r("MOD_LGUI") | r("MOD_LSFT"), one()]);
      case "LCA_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LALT"), one()]);
      case "LSA_T":
        return this.call("MT", [r("MOD_LSFT") | r("MOD_LALT"), one()]);
      case "LAG_T":
        return this.call("MT", [r("MOD_LALT") | r("MOD_LGUI"), one()]);
      case "RSA_T":
        return this.call("MT", [r("MOD_RSFT") | r("MOD_RALT"), one()]);
      case "RCS_T":
        return this.call("MT", [r("MOD_RCTL") | r("MOD_RSFT"), one()]);
      case "LCG_T":
        return this.call("MT", [r("MOD_LCTL") | r("MOD_LGUI"), one()]);
      case "RCG_T":
        return this.call("MT", [r("MOD_RCTL") | r("MOD_RGUI"), one()]);
      default: {
        const lt = /^LT([0-9]|1[0-5])$/.exec(fn);
        if (lt?.[1] !== undefined) {
          return r("QK_LAYER_TAP") | ((Number.parseInt(lt[1], 10) & 0x0f) << 8) | (one() & 0xff);
        }
        throw new Error(`unknown function ${name}`);
      }
    }
  }

  private matchOperator(value: "|" | "^" | "&"): boolean {
    if (this.current.kind === "operator" && this.current.value === value) {
      this.advance();
      return true;
    }
    return false;
  }

  private checkPunct(value: "(" | ")" | ","): boolean {
    return this.current.kind === "punct" && this.current.value === value;
  }

  private matchPunct(value: "(" | ")" | ","): boolean {
    if (this.checkPunct(value)) {
      this.advance();
      return true;
    }
    return false;
  }

  private expectPunct(value: "(" | ")" | ","): void {
    if (!this.matchPunct(value)) {
      throw new Error(`expected ${value}`);
    }
  }

  private advance(): void {
    this.current = this.tokenizer.next();
  }
}

export function decodeAnyKeycode(input: string, registry: KeycodeRegistry): number {
  return new Parser(input, registry).parse();
}

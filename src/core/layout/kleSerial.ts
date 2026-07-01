export type KleLabel = string | null;

export interface KeyDefaults {
  textColor: string;
  textSize: number;
}

export interface KleKey {
  color: string;
  labels: KleLabel[];
  textColor: (string | null)[];
  textSize: (number | null)[];
  default: KeyDefaults;
  x: number;
  y: number;
  width: number;
  height: number;
  x2: number;
  y2: number;
  width2: number;
  height2: number;
  rotation_x: number;
  rotation_y: number;
  rotation_angle: number;
  decal: boolean;
  ghost: boolean;
  stepped: boolean;
  nub: boolean;
  profile: string;
  sm: string;
  sb: string;
  st: string;
}

export interface KeyboardMetadata {
  author: string;
  backcolor: string;
  background: string | null;
  name: string;
  notes: string;
  radii: string;
  switchBrand: string;
  switchMount: string;
  switchType: string;
}

export interface KleKeyboard {
  meta: KeyboardMetadata;
  keys: KleKey[];
}

export type KlePropertyValue = string | number | boolean | number[] | string[];
export type KleProperty = Record<string, KlePropertyValue>;
export type KleRow = Array<string | KleProperty>;
export type KleInput = Array<KleRow | KleProperty>;

const LABEL_MAP = [
  [0, 6, 2, 8, 9, 11, 3, 5, 1, 4, 7, 10],
  [1, 7, -1, -1, 9, 11, 4, -1, -1, -1, -1, 10],
  [3, -1, 5, -1, 9, 11, -1, -1, 4, -1, -1, 10],
  [4, -1, -1, -1, 9, 11, -1, -1, -1, -1, -1, 10],
  [0, 6, 2, 8, 10, -1, 3, 5, 1, 4, 7, -1],
  [1, 7, -1, -1, 10, -1, 4, -1, -1, -1, -1, -1],
  [3, -1, 5, -1, 10, -1, -1, -1, 4, -1, -1, -1],
  [4, -1, -1, -1, 10, -1, -1, -1, -1, -1, -1, -1]
] as const;

interface Cluster {
  x: number;
  y: number;
}

export function createKeyDefaults(): KeyDefaults {
  return {
    textColor: "#000000",
    textSize: 3
  };
}

export function createKey(): KleKey {
  return {
    color: "#cccccc",
    labels: [],
    textColor: Array<string | null>(12).fill(null),
    textSize: [],
    default: createKeyDefaults(),
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    x2: 0,
    y2: 0,
    width2: 1,
    height2: 1,
    rotation_x: 0,
    rotation_y: 0,
    rotation_angle: 0,
    decal: false,
    ghost: false,
    stepped: false,
    nub: false,
    profile: "",
    sm: "",
    sb: "",
    st: ""
  };
}

export function createKeyboard(): KleKeyboard {
  return {
    meta: {
      author: "",
      backcolor: "#eeeeee",
      background: null,
      name: "",
      notes: "",
      radii: "",
      switchBrand: "",
      switchMount: "",
      switchType: ""
    },
    keys: []
  };
}

export function reorderLabelsIn<T extends string | number | null>(
  labels: readonly T[],
  align: number
): Array<T | null> {
  const map = LABEL_MAP[align];
  if (!map) {
    throw new RangeError(`Unsupported KLE alignment: ${align}`);
  }

  const ret = Array<T | null>(12).fill(null);
  for (let i = 0; i < labels.length; i += 1) {
    const label = labels[i];
    if (label) {
      let target = map[i];
      if (target !== undefined) {
        if (target < 0) {
          target = ret.length + target;
        }
        ret[target] = label;
      }
    }
  }
  return ret;
}

function cloneKey(key: KleKey): KleKey {
  return {
    ...key,
    labels: [...key.labels],
    textColor: [...key.textColor],
    textSize: [...key.textSize],
    default: { ...key.default }
  };
}

function deserializeError(message: string, data: unknown): never {
  throw new Error(`Error: ${message} ${JSON.stringify(data)}`);
}

function numberValue(item: KleProperty, key: string): number {
  const value = item[key];
  if (typeof value !== "number") {
    throw new TypeError(`KLE property ${key} must be a number`);
  }
  return value;
}

function stringValue(item: KleProperty, key: string): string {
  const value = item[key];
  if (typeof value !== "string") {
    throw new TypeError(`KLE property ${key} must be a string`);
  }
  return value;
}

function booleanValue(item: KleProperty, key: string): boolean {
  const value = item[key];
  if (typeof value !== "boolean") {
    throw new TypeError(`KLE property ${key} must be a boolean`);
  }
  return value;
}

export function deserializeKle(rows: KleInput): KleKeyboard {
  const current = createKey();
  const cluster: Cluster = { x: 0, y: 0 };
  const keyboard = createKeyboard();
  let align = 4;

  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (Array.isArray(row)) {
      for (let k = 0; k < row.length; k += 1) {
        const item = row[k];
        if (item === undefined) {
          continue;
        }

        if (typeof item === "string") {
          const newKey = cloneKey(current);
          newKey.width2 = current.width2 === 0 ? current.width : current.width2;
          newKey.height2 = current.height2 === 0 ? current.height : current.height2;
          newKey.labels = reorderLabelsIn(item.split("\n"), align);
          newKey.textSize = reorderLabelsIn(newKey.textSize, align);

          for (let i = 0; i < 12; i += 1) {
            if (newKey.labels[i] === null) {
              newKey.textSize[i] = null;
              newKey.textColor[i] = null;
            }
            if (newKey.textSize[i] === newKey.default.textSize) {
              newKey.textSize[i] = null;
            }
            if (newKey.textColor[i] === newKey.default.textColor) {
              newKey.textColor[i] = null;
            }
          }

          keyboard.keys.push(newKey);

          current.x += current.width;
          current.width = 1;
          current.height = 1;
          current.x2 = 0;
          current.y2 = 0;
          current.width2 = 0;
          current.height2 = 0;
          current.nub = false;
          current.stepped = false;
          current.decal = false;
        } else {
          if (k !== 0 && ("r" in item || "rx" in item || "ry" in item)) {
            deserializeError("rotation can only be specified on the first key in a row", item);
          }
          if ("r" in item) {
            current.rotation_angle = numberValue(item, "r");
          }
          if ("rx" in item) {
            current.rotation_x = numberValue(item, "rx");
            cluster.x = current.rotation_x;
            current.x = cluster.x;
            current.y = cluster.y;
          }
          if ("ry" in item) {
            current.rotation_y = numberValue(item, "ry");
            cluster.y = current.rotation_y;
            current.x = cluster.x;
            current.y = cluster.y;
          }
          if ("a" in item) {
            align = numberValue(item, "a");
          }
          if ("f" in item) {
            current.default.textSize = numberValue(item, "f");
            current.textSize = [];
          }
          if ("f2" in item) {
            const textSize = numberValue(item, "f2");
            for (let i = 1; i < 12; i += 1) {
              current.textSize[i] = textSize;
            }
          }
          if ("fa" in item) {
            const value = item.fa;
            if (!Array.isArray(value) || !value.every((entry) => typeof entry === "number")) {
              throw new TypeError("KLE property fa must be a number array");
            }
            current.textSize = [...value];
          }
          if ("p" in item) {
            current.profile = stringValue(item, "p");
          }
          if ("c" in item) {
            current.color = stringValue(item, "c");
          }
          if ("t" in item) {
            const split = stringValue(item, "t").split("\n");
            if (split[0] !== "") {
              current.default.textColor = split[0] ?? current.default.textColor;
            }
            current.textColor = reorderLabelsIn(split, align);
          }
          if ("x" in item) {
            current.x += numberValue(item, "x");
          }
          if ("y" in item) {
            current.y += numberValue(item, "y");
          }
          if ("w" in item) {
            current.width = numberValue(item, "w");
            current.width2 = current.width;
          }
          if ("h" in item) {
            current.height = numberValue(item, "h");
            current.height2 = current.height;
          }
          if ("x2" in item) {
            current.x2 = numberValue(item, "x2");
          }
          if ("y2" in item) {
            current.y2 = numberValue(item, "y2");
          }
          if ("w2" in item) {
            current.width2 = numberValue(item, "w2");
          }
          if ("h2" in item) {
            current.height2 = numberValue(item, "h2");
          }
          if ("n" in item) {
            current.nub = booleanValue(item, "n");
          }
          if ("l" in item) {
            current.stepped = booleanValue(item, "l");
          }
          if ("d" in item) {
            current.decal = booleanValue(item, "d");
          }
          if ("g" in item && item.g) {
            current.ghost = booleanValue(item, "g");
          }
          if ("sm" in item) {
            current.sm = stringValue(item, "sm");
          }
          if ("sb" in item) {
            current.sb = stringValue(item, "sb");
          }
          if ("st" in item) {
            current.st = stringValue(item, "st");
          }
        }
      }

      current.y += 1;
      current.x = current.rotation_x;
    } else if (r !== 0) {
      deserializeError("keyboard metadata must the be first element", row);
    }
  }

  return keyboard;
}

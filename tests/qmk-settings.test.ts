import { describe, expect, it } from "vitest";

import {
  deserializeQmkSettingsValue,
  filterQmkSettingsSchema,
  groupQmkSettingsFieldsByQsid,
  parseQmkSettingsSchema,
  prepareQmkSettingsValues,
  serializeQmkSettingsValue,
} from "../src/core/qmkSettings";

const schemaFixture = {
  tabs: [
    {
      name: "Magic",
      fields: [
        { type: "boolean", title: "Swap Caps", qsid: 21, width: 4, bit: 0 },
        { type: "boolean", title: "Treat Caps as Control", qsid: 21, width: 4, bit: 1 },
      ],
    },
    {
      name: "Tap-Hold",
      fields: [{ type: "integer", title: "Tapping Term", qsid: 7, min: 0, max: 10000, width: 2 }],
    },
    {
      name: "Unsupported",
      fields: [{ type: "integer", title: "Missing", qsid: 99, min: 0, max: 255, width: 1 }],
    },
  ],
};

describe("QMK settings schema helpers", () => {
  it("merges boolean bits for the same qsid", () => {
    const schema = parseQmkSettingsSchema(schemaFixture);
    const first = schema.tabs[0]!.fields[0]!;
    const second = schema.tabs[0]!.fields[1]!;

    expect(prepareQmkSettingsValues(new Map([[first, 1], [second, 1]]))).toEqual(new Map([[21, 0b11]]));
    expect(prepareQmkSettingsValues(new Map([[first, 0], [second, 1]]))).toEqual(new Map([[21, 0b10]]));
  });

  it("serializes and deserializes integer widths as little-endian bytes", () => {
    const schema = parseQmkSettingsSchema(schemaFixture);
    const fieldsByQsid = groupQmkSettingsFieldsByQsid(schema);

    expect(serializeQmkSettingsValue(7, 0x1234, fieldsByQsid)).toEqual(Uint8Array.of(0x34, 0x12));
    expect(deserializeQmkSettingsValue(7, Uint8Array.of(0x34, 0x12), fieldsByQsid)).toBe(0x1234);
    expect(serializeQmkSettingsValue(21, 0x01020304, fieldsByQsid)).toEqual(
      Uint8Array.of(0x04, 0x03, 0x02, 0x01),
    );
  });

  it("filters unsupported fields and hides tabs that become empty", () => {
    const schema = parseQmkSettingsSchema(schemaFixture);
    const filtered = filterQmkSettingsSchema(schema, new Set([21]));

    expect(filtered.tabs.map((tab) => tab.name)).toEqual(["Magic"]);
    expect(filtered.tabs[0]?.fields.map((field) => field.qsid)).toEqual([21, 21]);
  });
});

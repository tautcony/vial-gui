import { describe, expect, it } from "vitest";
import {
  down,
  keyDown,
  keyString,
  keyTap,
  keyUp,
  macroDeserialize,
  macroOptimize,
  macrosDeserialize,
  macrosSerialize,
  macroSerialize,
  removeRepeats,
  replaceWithString,
  replaceWithTap,
  restoreMacroAction,
  restoreMacros,
  saveMacroAction,
  saveMacros,
  tap,
  text,
  delay,
  up
} from "../src/core/macro";

const bytes = (...values: number[]) => Uint8Array.from(values);
const ascii = (value: string) => [...Buffer.from(value, "utf8")];

describe("macro optimizer", () => {
  it("removes repeated down/up events without removing repeated taps", () => {
    expect(removeRepeats([keyDown("KC_A"), keyDown("KC_A")])).toEqual([keyDown("KC_A")]);
    expect(
      removeRepeats([
        keyDown("KC_A"),
        keyDown("KC_B"),
        keyDown("KC_B"),
        keyDown("KC_C"),
        keyDown("KC_C")
      ])
    ).toEqual([keyDown("KC_A"), keyDown("KC_B"), keyDown("KC_C")]);
    expect(removeRepeats([keyTap("KC_A"), keyTap("KC_A")])).toEqual([keyTap("KC_A"), keyTap("KC_A")]);
  });

  it("replaces down/up pairs with taps", () => {
    expect(replaceWithTap([keyDown("KC_A")])).toEqual([keyDown("KC_A")]);
    expect(replaceWithTap([keyDown("KC_A"), keyUp("KC_A")])).toEqual([keyTap("KC_A")]);
    expect(replaceWithTap([keyUp("KC_A"), keyDown("KC_A")])).toEqual([keyUp("KC_A"), keyDown("KC_A")]);
  });

  it("replaces adjacent printable taps with send strings", () => {
    expect(replaceWithString([keyTap("KC_A"), keyTap("KC_B")])).toEqual([keyString("ab")]);
    expect(macroOptimize([keyDown("KC_A"), keyUp("KC_A"), keyTap("KC_B")])).toEqual([keyString("ab")]);
  });
});

describe("macro serialization", () => {
  it("serializes protocol v1 with exact legacy bytes", () => {
    expect([
      ...macroSerialize(
        [text("Hello"), tap(["KC_A", "KC_B", "KC_C"]), text("World"), down(["KC_C", "KC_B", "KC_A"])],
        1
      )
    ]).toEqual([
      ...ascii("Hello"),
      0x01,
      0x04,
      0x01,
      0x05,
      0x01,
      0x06,
      ...ascii("World"),
      0x02,
      0x06,
      0x02,
      0x05,
      0x02,
      0x04
    ]);
  });

  it("deserializes protocol v1 golden bytes", () => {
    expect(
      macroDeserialize(
        bytes(
          ...ascii("Hello"),
          0x01,
          0x04,
          0x01,
          0x05,
          0x01,
          0x06,
          ...ascii("World"),
          0x02,
          0x06,
          0x02,
          0x05,
          0x02,
          0x04
        ),
        1
      )
    ).toEqual([text("Hello"), tap(["KC_A", "KC_B", "KC_C"]), text("World"), down(["KC_C", "KC_B", "KC_A"])]);
  });

  it.each([
    [1000, [0x01, 0x04, 0xec, 0x04]],
    [0, [0x01, 0x04, 0x01, 0x01]],
    [1, [0x01, 0x04, 0x02, 0x01]],
    [256, [0x01, 0x04, 0x02, 0x02]]
  ])("serializes protocol v2 delay %i with exact bytes", (delayValue, delayBytes) => {
    expect([
      ...macroSerialize(
        [
          text("Hello"),
          tap(["KC_A", "KC_B", "KC_C"]),
          text("World"),
          down(["KC_C", "KC_B", "KC_A"]),
          delay(delayValue)
        ],
        2
      )
    ]).toEqual([
      ...ascii("Hello"),
      0x01,
      0x01,
      0x04,
      0x01,
      0x01,
      0x05,
      0x01,
      0x01,
      0x06,
      ...ascii("World"),
      0x01,
      0x02,
      0x06,
      0x01,
      0x02,
      0x05,
      0x01,
      0x02,
      0x04,
      ...delayBytes
    ]);
  });

  it.each([
    [1000, [0x01, 0x04, 0xec, 0x04]],
    [0, [0x01, 0x04, 0x01, 0x01]],
    [1, [0x01, 0x04, 0x02, 0x01]],
    [256, [0x01, 0x04, 0x02, 0x02]]
  ])("deserializes protocol v2 delay %i golden bytes", (delayValue, delayBytes) => {
    expect(
      macroDeserialize(
        bytes(
          ...ascii("Hello"),
          0x01,
          0x01,
          0x04,
          0x01,
          0x01,
          0x05,
          0x01,
          0x01,
          0x06,
          ...ascii("World"),
          0x01,
          0x02,
          0x06,
          0x01,
          0x02,
          0x05,
          0x01,
          0x02,
          0x04,
          ...delayBytes
        ),
        2
      )
    ).toEqual([
      text("Hello"),
      tap(["KC_A", "KC_B", "KC_C"]),
      text("World"),
      down(["KC_C", "KC_B", "KC_A"]),
      delay(delayValue)
    ]);
  });

  it("preserves save and restore arrays", () => {
    expect(saveMacroAction(down(["KC_A", "KC_B", "CMB_TOG"]))).toEqual(["down", "KC_A", "KC_B", "CMB_TOG"]);
    expect(saveMacroAction(tap(["CMB_TOG", "KC_B", "KC_A"]))).toEqual(["tap", "CMB_TOG", "KC_B", "KC_A"]);
    expect(saveMacroAction(text("Hello world"))).toEqual(["text", "Hello world"]);
    expect(saveMacroAction(delay(123))).toEqual(["delay", 123]);

    expect(restoreMacroAction(["down", "KC_A", "KC_B", "CMB_TOG"])).toEqual(down(["KC_A", "KC_B", "CMB_TOG"]));
    expect(restoreMacroAction(["tap", "CMB_TOG", "KC_B", "KC_A"])).toEqual(tap(["CMB_TOG", "KC_B", "KC_A"]));
    expect(restoreMacroAction(["text", "Hello world"])).toEqual(text("Hello world"));
    expect(restoreMacroAction(["delay", 123])).toEqual(delay(123));
  });

  it("serializes and deserializes macro lists with NUL separators", () => {
    const serialized = macrosSerialize([[text("A")], [tap(["KC_B"])], []], 3, 2);
    expect([...serialized]).toEqual([0x41, 0x00, 0x01, 0x01, 0x05, 0x00, 0x00]);
    expect(macrosDeserialize(serialized, 3, 2)).toEqual([[text("A")], [tap(["KC_B"])], []]);
    expect(saveMacros([[text("A")], [tap(["KC_B"])], []])).toEqual([[["text", "A"]], [["tap", "KC_B"]], []]);
  });

  it("restores saved macros into serialized macro memory", () => {
    expect([...(restoreMacros([[["tap", "CMB_TOG", "KC_B", "KC_A"]]], 2, 20, 2) ?? [])]).toEqual([
      0x01,
      0x05,
      0xf9,
      0x5c,
      0x01,
      0x01,
      0x05,
      0x01,
      0x01,
      0x04,
      0x00,
      0x00
    ]);
    expect(restoreMacros("invalid", 2, 20, 2)).toBeUndefined();
  });

  it("preserves two-byte keycode behavior for CMB_TOG", () => {
    expect([...macroSerialize([tap(["CMB_TOG", "KC_A"])], 2)]).toEqual([0x01, 0x05, 0xf9, 0x5c, 0x01, 0x01, 0x04]);
    expect([...macroSerialize([down(["CMB_TOG", "KC_A"])], 2)]).toEqual([0x01, 0x06, 0xf9, 0x5c, 0x01, 0x02, 0x04]);
    expect([...macroSerialize([up(["CMB_TOG", "KC_A"])], 2)]).toEqual([0x01, 0x07, 0xf9, 0x5c, 0x01, 0x03, 0x04]);

    expect(macroDeserialize(bytes(0x01, 0x05, 0xf9, 0x5c, 0x01, 0x01, 0x04), 2)).toEqual([tap(["CMB_TOG", "KC_A"])]);
    expect(macroDeserialize(bytes(0x01, 0x06, 0xf9, 0x5c, 0x01, 0x02, 0x04), 2)).toEqual([down(["CMB_TOG", "KC_A"])]);
    expect(macroDeserialize(bytes(0x01, 0x07, 0xf9, 0x5c, 0x01, 0x03, 0x04), 2)).toEqual([up(["CMB_TOG", "KC_A"])]);
  });

  it("preserves zero-low-byte special encoding", () => {
    expect([...macroSerialize([tap(["0xa000", "0xb100", "0xc200"])], 2)]).toEqual([
      0x01,
      0x05,
      0xa0,
      0xff,
      0x01,
      0x05,
      0xb1,
      0xff,
      0x01,
      0x05,
      0xc2,
      0xff
    ]);

    expect(macroDeserialize(bytes(0x01, 0x05, 0xc2, 0xff, 0x01, 0x05, 0xb1, 0xff, 0x01, 0x05, 0xa0, 0xff), 2)).toEqual(
      [tap(["0xc200", "0xb100", "0xa000"])]
    );
  });
});

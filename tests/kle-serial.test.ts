import { describe, expect, it } from "vitest";

import { deserializeKle, reorderLabelsIn, type KleInput } from "../src/core/layout/kleSerial";

describe("KLE deserialization", () => {
  it("reorders labels through the Python 12-slot align map", () => {
    expect(reorderLabelsIn(["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"], 4)).toEqual([
      "A",
      "I",
      "C",
      "G",
      "J",
      "H",
      "B",
      "K",
      "D",
      null,
      "E",
      "L"
    ]);
    expect(reorderLabelsIn(["A", "B", "C", "D", "E"], 3)).toEqual([
      null,
      null,
      null,
      null,
      "A",
      null,
      null,
      null,
      null,
      "E",
      null,
      "D",
    ]);
  });

  it("ports key defaults, current key state, split geometry, rotation, and row movement", () => {
    const rows: KleInput = [
      [
        {
          a: 4,
          t: "#111111\n#222222",
          x: 0.25,
          y: 0.5,
          w: 1.5,
          h: 2,
          x2: 0.1,
          y2: 0.2,
          r: 15,
          rx: 3,
          ry: 4,
          n: true,
          l: true,
          d: true,
          g: true,
          p: "SA",
          sm: "mx",
          sb: "blue",
          st: "linear"
        },
        "A\nB\nC\nD\nE\nF\nG\nH\nI\nJ\nK\nL",
        { x: 0.5, w: 2 },
        "Next"
      ],
      [{ y: 0.25 }, "Row2"]
    ];

    const keyboard = deserializeKle(rows);

    expect(keyboard.keys).toHaveLength(3);
    expect(keyboard.keys[0]).toMatchObject({
      labels: ["A", "I", "C", "G", "J", "H", "B", "K", "D", null, "E", "L"],
      textColor: [null, null, null, null, null, null, "#222222", null, null, null, null, null],
      textSize: Array(12).fill(null),
      x: 3.25,
      y: 4.5,
      width: 1.5,
      height: 2,
      x2: 0.1,
      y2: 0.2,
      width2: 1.5,
      height2: 2,
      rotation_x: 3,
      rotation_y: 4,
      rotation_angle: 15,
      decal: true,
      ghost: true,
      stepped: true,
      nub: true,
      profile: "SA",
      sm: "mx",
      sb: "blue",
      st: "linear",
      color: "#cccccc"
    });
    expect(keyboard.keys[1]).toMatchObject({
      labels: ["Next", null, null, null, null, null, null, null, null, null, null, null],
      x: 5.25,
      y: 4.5,
      width: 2,
      height: 1,
      width2: 2,
      height2: 1,
      decal: false,
      ghost: true,
      stepped: false,
      nub: false
    });
    expect(keyboard.keys[2]).toMatchObject({
      labels: ["Row2", null, null, null, null, null, null, null, null, null, null, null],
      x: 3,
      y: 5.75,
      width: 1,
      height: 1,
      width2: 1,
      height2: 1,
      rotation_x: 3,
      rotation_y: 4,
      rotation_angle: 15,
      profile: "SA",
      sm: "mx",
      sb: "blue",
      st: "linear"
    });
  });

  it("applies text size/color cleanup after label reordering", () => {
    const keyboard = deserializeKle([
      [{ a: 0, f: 4, f2: 2, t: "#ff0000\n#00ff00" }, "Top\nFront"]
    ]);

    expect(keyboard.keys[0]?.labels).toEqual([
      "Top",
      null,
      null,
      null,
      null,
      null,
      "Front",
      null,
      null,
      null,
      null,
      null
    ]);
    expect(keyboard.keys[0]?.textColor).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      "#00ff00",
      null,
      null,
      null,
      null,
      null
    ]);
    expect(keyboard.keys[0]?.textSize).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      2,
      null,
      null,
      null,
      null,
      null
    ]);
  });

  it("rejects rotation properties after the first item in a row", () => {
    expect(() => deserializeKle([["Esc", { r: 15 }, "Tab"]])).toThrow(
      "rotation can only be specified on the first key in a row"
    );
  });
});

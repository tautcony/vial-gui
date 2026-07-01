import { describe, expect, it } from "vitest";

import { decodeMatrixPollRows } from "../src/features/matrixTester";

describe("matrix tester model", () => {
  it("decodes multi-row multi-byte matrix responses using Python row size and reversed byte order", () => {
    const response = Uint8Array.of(
      0xaa,
      0xbb,
      0b00000010,
      0b00000101,
      0b00000001,
      0b00000010
    );

    expect(decodeMatrixPollRows(response, 2, 10)).toEqual([
      [true, false, true, false, false, false, false, false, false, true],
      [false, true, false, false, false, false, false, false, true, false]
    ]);
  });

  it("normalizes decoded row arrays to configured rows and cols", () => {
    expect(
      decodeMatrixPollRows(
        [
          [0, 1],
          [1, 0]
        ],
        2,
        3
      )
    ).toEqual([
      [false, true, false],
      [true, false, false]
    ]);
  });
});

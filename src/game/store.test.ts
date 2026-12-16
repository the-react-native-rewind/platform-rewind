import { describe, expect, it } from "vitest";
import { parseLogs } from "./store";

describe("parseLogs", () => {
  it("keeps only real log numbers, once each, in order", () => {
    expect(parseLogs([5, 5, 1, 3])).toEqual([1, 3, 5]);
    expect(parseLogs([0, 6, -1, 999, 2.5, "5", null])).toEqual([]);
    expect(parseLogs("not a list")).toEqual([]);
    expect(parseLogs(undefined)).toEqual([]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { Island } from "@/three/island";
import { brandLetter, wordGeometry } from "@/three/letters";
import { THEMES } from "@/three/stage";
import { LINEUP } from "@/three/engine";
import { back, rng, ss, track } from "@/three/util";

afterEach(() => vi.restoreAllMocks());

describe("movement", () => {
  it("runs smoothly from 0 to 1 and stays there", () => {
    expect([ss(1, 2, 0), ss(1, 2, 1), ss(1, 2, 1.5), ss(1, 2, 2), ss(1, 2, 9)]).toEqual([0, 0, 0.5, 1, 1]);
  });

  it("follows its key frames and holds the ends", () => {
    const keys: [number, number][] = [[0, 5], [1, 10], [3, 0]];
    expect([-1, 0, 0.5, 1, 2, 3, 8].map((t) => track(t, keys))).toEqual([5, 5, 7.5, 10, 5, 0, 0]);
  });

  it("lands exactly after the overshoot", () => {
    expect(back(0)).toBeCloseTo(0);
    expect(back(0.7)).toBeGreaterThan(1);
    expect(back(1)).toBe(1);
  });

  it("shows every visitor the same picture", () => {
    const a = rng(7), b = rng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("has a backdrop for every chapter", () => {
    expect(THEMES).toHaveLength(LINEUP + 1);
  });
});

describe("letters", () => {
  it("are built without a warning", () => {
    const warn = vi.spyOn(console, "warn");
    for (const k of ["R", "I", "D", "E"] as const) expect(brandLetter(k).attributes.position.count).toBeGreaterThan(0);
    const { geometry, width } = wordGeometry("CLASSIC");
    expect(width).toBeGreaterThan(4);
    expect(geometry.groups.length).toBeGreaterThan(1); // a face and a side
    expect(warn).not.toHaveBeenCalled();
  });

  it("exist for new names, with spaces and digits", () => {
    expect(wordGeometry("MANGO 24").width).toBeGreaterThan(wordGeometry("MANGO24").width);
  });

  it("say which one is missing", () => {
    expect(() => wordGeometry("CAFÉ")).toThrow('"É" in "CAFÉ"');
  });
});

it("the route reaches the towns one after the other", () => {
  const times = new Island().stops.map((s) => s.t);
  expect(times[0]).toBe(0);
  expect(times).toEqual([...times].sort((a, b) => a - b));
  expect(times.at(-1)).toBeLessThan(1);
});

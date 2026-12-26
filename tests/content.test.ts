import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLAVOURS } from "@/data/flavours";
import glyphs from "@/data/glyphs.json";
import island from "@/data/island.json";
import { TOWNS } from "@/data/towns";

/** contrast between two colours, as defined for web pages (WCAG) */
function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe("flavours", () => {
  it.each(FLAVOURS)("$name has a label for desktop and phone", ({ id }) => {
    for (const size of ["l", "m"]) expect(existsSync(`public/tex/${id}-${size}.webp`)).toBe(true);
  });

  it.each(FLAVOURS)("$name can be written in 3D letters", ({ words, stack }) => {
    for (const letter of [...words, ...stack].join("")) expect(Object.keys(glyphs.glyphs).concat(" ")).toContain(letter);
  });

  it.each(FLAVOURS)("$name has text that can be read", ({ ink, paper }) => {
    expect(contrast(ink, paper)).toBeGreaterThan(4.5);
  });

  it("have different addresses", () => {
    expect(new Set(FLAVOURS.map((f) => f.slug)).size).toBe(FLAVOURS.length);
  });
});

it("the map has one label for every stop", () => {
  const stops = island.stops.map(([name]) => name);
  expect(TOWNS.map((t) => t.name)).toEqual(stops.slice(0, TOWNS.length));
  expect(stops.at(-1)).toBe("Colombo"); // the tour ends where it began
});

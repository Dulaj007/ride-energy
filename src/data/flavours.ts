export type FlavourId = "classic" | "red" | "cyan" | "apple";

export interface Flavour {
  id: FlavourId;
  slug: string;
  name: string;
  /** the 3D title is split so the can stands between the two halves */
  words: [string, string];
  /** the same title for tall screens, where it sits above the can */
  stack: string[];
  line: string;
  body: string;
  /** only makes sense next to the 3D can */
  hint?: string;
  /** backdrop: light pool, shade, and shadow colour */
  hi: string;
  lo: string;
  deep: string;
  /** liquid body and its thin, light-catching edges */
  liquid: string;
  liquidLight: string;
  letter: string;
  letterSide: string;
  /** colour correction for the print under studio light */
  tint: [number, number, number];
  ink: string;
  paper: string;
}

export const FLAVOURS: Flavour[] = [
  {
    id: "classic",
    slug: "classic",
    name: "Classic",
    words: ["CLAS", "SIC"],
    stack: ["CLASSIC"],
    line: "The blue can. Start here.",
    body: "The signature RIDE.",
    hint: "Drag the can to give it a spin.",
    hi: "#2f66ff",
    lo: "#0a2196",
    deep: "#05104f",
    liquid: "#0466ee",
    liquidLight: "#8cf0ff",
    letter: "#e8dece",
    letterSide: "#7f9fe4",
    tint: [0.15, 1.3, 1],
    ink: "#ffffff",
    paper: "#0a2196",
  },
  {
    id: "red",
    slug: "red-berry",
    name: "Red Berry",
    words: ["RED", "BERRY"],
    stack: ["RED", "BERRY"],
    line: "Red berries, turned up.",
    body: "Bright, juicy and bold, for the days that need a push.",
    hi: "#ff3b33",
    lo: "#a8040f",
    deep: "#4d0106",
    liquid: "#b80010",
    liquidLight: "#ff7a6b",
    letter: "#ece0d6",
    letterSide: "#f3a9a3",
    tint: [0.95, 0.15, 0.15],
    ink: "#ffffff",
    paper: "#a8040f",
  },
  {
    id: "cyan",
    slug: "sugar-free",
    name: "Sugar Free",
    words: ["SUGAR", "FREE"],
    stack: ["SUGAR", "FREE"],
    line: "No sugar. Still RIDE.",
    body: "All of the kick, none of the sugar. Serve it ice cold.",
    hi: "#5fdcf5",
    lo: "#1398c2",
    deep: "#04425c",
    liquid: "#17a9d6",
    liquidLight: "#d5fbff",
    letter: "#f0f4f4",
    letterSide: "#7fdcd6",
    tint: [0.5, 1, 1],
    ink: "#04222d",
    paper: "#1fb0d8",
  },
  {
    id: "apple",
    slug: "glow-apple",
    name: "Glow Apple",
    words: ["GLOW", "APPLE"],
    stack: ["GLOW", "APPLE"],
    line: "The new one. You can’t miss it.",
    body: "Crisp apple in our loudest can. It joined the range in June 2025.",
    hi: "#c0f755",
    lo: "#5cb813",
    deep: "#163d06",
    liquid: "#6fd018",
    liquidLight: "#efffa8",
    letter: "#151617",
    letterSide: "#3f8f10",
    tint: [0.8, 1, 0.5],
    ink: "#0d1a05",
    paper: "#7fd02a",
  },
];

export type Platform = "web" | "android" | "ios";
export type WorldGenre = "ADVENTURE" | "RACING" | "SIMULATION" | "ACTION";
export interface WorldSummary {
  id: string;
  title: string;
  genre: WorldGenre;
  description: string;
  status: "prototype" | "published" | "private";
}
export const BRAND = {
  name: "LANTERN",
  tagline: "CREATE YOUR OWN WORLD.",
  theme: { background: "#090810", surface: "#141020", accent: "#B98AFF", text: "#F8F5FF" }
} as const;

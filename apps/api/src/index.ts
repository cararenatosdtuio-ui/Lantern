import express from "express";
import cors from "cors";
import helmet from "helmet";

const app = express();
const port = Number(process.env.API_PORT || 4000);
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "1mb" }));

const worlds = [
  { id: "starfall", title: "STARFALL", genre: "ADVENTURE", description: "A journey through forgotten skies.", status: "prototype" },
  { id: "neon-rush", title: "NEON RUSH", genre: "RACING", description: "Race through a city of light.", status: "prototype" },
  { id: "tiny-kingdom", title: "TINY KINGDOM", genre: "SIMULATION", description: "Build a tiny world of your own.", status: "prototype" },
  { id: "void-arena", title: "VOID ARENA", genre: "ACTION", description: "Enter the arena and test your skills.", status: "prototype" }
];

app.get("/health", (_req, res) => res.json({ ok: true, service: "lantern-api", version: "0.1.0" }));
app.get("/api/v1/platform", (_req, res) => res.json({ name: "LANTERN", tagline: "CREATE YOUR OWN WORLD.", status: "prototype", clients: ["web", "android", "ios"] }));
app.get("/api/v1/games", (_req, res) => res.json({ items: worlds }));
app.get("/api/v1/games/:id", (req, res) => {
  const world = worlds.find(item => item.id === req.params.id);
  if (!world) return res.status(404).json({ error: "WORLD_NOT_FOUND" });
  return res.json(world);
});
app.listen(port, "0.0.0.0", () => console.log(`LANTERN API listening on :${port}`));

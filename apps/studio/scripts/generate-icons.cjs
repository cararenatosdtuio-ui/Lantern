const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const assets = path.resolve(__dirname, "../assets");

async function render(sourceName, outputName) {
  const source = path.join(assets, sourceName);
  const output = path.join(assets, outputName);
  if (!fs.existsSync(source)) throw new Error("Missing icon source: " + source);
  await sharp(source).resize(1024, 1024, { fit: "contain" }).png().toFile(output);
  process.stdout.write("Generated " + outputName + "\n");
}

async function main() {
  await render("icon.svg", "icon.png");
  await render("adaptive-foreground.svg", "adaptive-foreground.png");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
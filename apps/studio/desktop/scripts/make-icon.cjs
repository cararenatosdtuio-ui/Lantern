const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const pngToIco = require("png-to-ico");

async function main() {
  const png = path.resolve(__dirname, "../../assets/icon.png");
  const ico = path.resolve(__dirname, "../../assets/icon.ico");
  await fs.access(png);

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "lantern-studio-icon-"));
  try {
    const variants = [];
    for (const size of [16, 24, 32, 48, 64, 128, 256]) {
      const file = path.join(tempDir, size + ".png");
      await sharp(png).resize(size, size, { fit: "cover" }).png().toFile(file);
      variants.push(file);
    }

    const buffer = await pngToIco(variants);
    await fs.writeFile(ico, buffer);
    process.stdout.write("Generated multi-resolution Windows icon\n");
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
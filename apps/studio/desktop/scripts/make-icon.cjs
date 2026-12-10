const fs = require("node:fs/promises");
const path = require("node:path");
const pngToIco = require("png-to-ico");

async function main() {
  const png = path.resolve(__dirname, "../../assets/icon.png");
  const ico = path.resolve(__dirname, "../../assets/icon.ico");
  await fs.access(png);
  const buffer = await pngToIco([png]);
  await fs.writeFile(ico, buffer);
  process.stdout.write("Generated Windows icon\n");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
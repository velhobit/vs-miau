import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readdir } from "node:fs/promises";

const require = createRequire(import.meta.url);
const { removeBackground, optimizedPath, BACKGROUND, CLOCK, SPRITE_CONFIG } = require("../app.js");
const assetDirectory = new URL("../assets/", import.meta.url);
const originalName = path => path.split("/").at(-1);
const sceneName = originalName(BACKGROUND);
const clockName = originalName(CLOCK);
const spriteGrids = new Map(Object.values(SPRITE_CONFIG).map(config => [originalName(config.src), config]));

async function prepareAssets() {
  const sharp = require("sharp");
  const files = await readdir(assetDirectory, { withFileTypes: true });

  for (const file of files) {
    if (!file.isFile() || !/\.(jpe?g|png)$/i.test(file.name)) continue;

    const source = fileURLToPath(new URL(file.name, assetDirectory));
    const target = optimizedPath(source);
    const { data, info } = await sharp(source).toColourspace("srgb").ensureAlpha()
      .raw().toBuffer({ resolveWithObject: true });
    const { width, height, channels } = info;
    const grid = spriteGrids.get(file.name);
    if (grid && (Math.abs(width - grid.frameWidth * grid.cols) > 1 || Math.abs(height - grid.frameHeight * grid.rows) > 1)) {
      throw new Error(`Unexpected grid dimensions for ${file.name}: ${width} × ${height}`);
    }

    if (file.name !== sceneName && file.name !== clockName) removeBackground(data, width, height, grid?.rows ?? (file.name === "walk.jpeg" ? 4 : 3));
    const output = sharp(data, { raw: { width, height, channels } });
    if (file.name === sceneName) output.resize({ width: 720, kernel: "lanczos3" });
    const result = await output
      .webp(file.name === sceneName ? { lossless: true } : { quality: 89, alphaQuality: 100, smartSubsample: true, effort: 5 })
      .toFile(target);
    console.log(`${file.name} → ${optimizedPath(file.name)} (${result.width} × ${result.height})`);
  }
}

prepareAssets().catch(error => {
  console.error(error.code === "MODULE_NOT_FOUND" ?
    "Install the converter dependency with: npm install --no-save sharp" : error.message);
  process.exitCode = 1;
});

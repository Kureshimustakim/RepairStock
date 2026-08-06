// One-off generator for Capacitor's PNG icon/splash source art.
// The repo only ships SVG app icons; @capacitor/assets needs PNG sources.
// Reuses the existing black-circle/white-triangle mark from public/favicon.svg.
const path = require("path");
const sharp = require("sharp");

const OUT_DIR = path.resolve(__dirname, "..", "resources");
const BG = "#000000";
const FG = "#ffffff";
const SPLASH_BG = "#f8fafc"; // matches manifest.json background_color

const triangle = (size, scale) => {
  const half = size / 2;
  const top = half - (half * 0.66 * scale);
  const bottom = half + (half * 0.66 * scale);
  const left = half - (half * 0.75 * scale);
  const right = half + (half * 0.75 * scale);
  return `${half},${top} ${right},${bottom} ${left},${bottom}`;
};

const svg = (size, { withBg, scale = 1 }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${withBg ? `<rect width="${size}" height="${size}" fill="${BG}"/>` : ""}
  <polygon points="${triangle(size, scale)}" fill="${FG}"/>
</svg>`;

const splashSvg = (size) => {
  const iconSize = size * 0.32;
  const offset = (size - iconSize) / 2;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${SPLASH_BG}"/>
  <g transform="translate(${offset}, ${offset})">
    <circle cx="${iconSize / 2}" cy="${iconSize / 2}" r="${iconSize / 2}" fill="${BG}"/>
    <polygon points="${triangle(iconSize, 0.62)}" fill="${FG}"/>
  </g>
</svg>`;
};

async function render(svgString, size, outFile) {
  await sharp(Buffer.from(svgString))
    .resize(size, size)
    .png()
    .toFile(path.join(OUT_DIR, outFile));
  console.log(`wrote ${outFile}`);
}

async function main() {
  // Legacy/full-bleed icon: black square + white triangle (matches icon-maskable.svg design)
  await render(svg(1024, { withBg: true, scale: 1 }), 1024, "icon.png");
  // Adaptive foreground: transparent bg, triangle inset to Android's ~66% safe zone
  await render(svg(1024, { withBg: false, scale: 0.62 }), 1024, "icon-foreground.png");
  // Adaptive background: solid black square
  await render(svg(1024, { withBg: true, scale: 0 }), 1024, "icon-background.png");
  // Splash: manifest background_color with the icon centered
  await render(splashSvg(2732), 2732, "splash.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

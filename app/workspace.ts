import * as T from "three";

export const samples = {
  "index.html": `<main>
  <div class="view">
    <h1><span>Mart</span> <span>Gjepali</span></h1>
    <div class="ridge"></div>
  </div>

  <div class="about">
    <p class="lead">I’m a senior software developer
    in Tirana, Albania.</p>
    <p>For 5+ years I’ve built web apps and the services
    behind them in Python, Java and JavaScript. I
    studied Business Informatics and Artificial
    Intelligence, and I make 3D worlds for the browser.</p>
  </div>
</main>`,
  "style.css": `@font-face {
  font-family: "National Park";
  src: url(/monitor/national-park.woff2);
  font-weight: 200 800;
}

body {
  margin: 0;
  height: 100vh;
  overflow: hidden;
  color: #fff3e2;
  background: #101f22;
  font: 500 clamp(14px, 2.15vw, 26px)/1.38
    "National Park", sans-serif;
}

/* Dawn, then the name, then the mountains */
.view {
  position: absolute;
  bottom: 0;
  left: 50%;
  translate: -50%;
  width: max(100vw, 177.78vh);
  aspect-ratio: 16 / 9;
  background: url(/monitor/dawn.webp) 0 0 / 100% 100%;
}

h1 {
  position: absolute;
  bottom: 53.6%;
  left: 50%;
  translate: -50%;
  margin: 0;
  font-size: 12.7vw;
  font-weight: 800;
  line-height: .72;
  white-space: nowrap;
  text-transform: uppercase;
  color: #173543;
  animation: rise 2s cubic-bezier(.16, 1, .3, 1);
}

@keyframes rise {
  from { translate: -50% 105%; }
}

.ridge {
  position: absolute;
  inset: 37.78% 0 38.05%;
  background: url(/monitor/ridge.webp) 0 0 / 100% 100%;
}

.view::after {
  content: "";
  position: absolute;
  inset: 50% 0 0;
  background:
    linear-gradient(#0c1b1f00 10%, #0c1b1f8c 60%),
    linear-gradient(80deg, #0c1b1fb8 45%, #0c1b1f00 76%);
  mask: linear-gradient(#0000, #000 45%);
}

.about {
  position: absolute;
  inset: auto 5vw 6vh;
  display: grid;
  grid-template-columns: 34fr 40fr 14fr;
  gap: 4.5vw;
  align-items: end;
}

p { margin: 0; text-wrap: pretty; }
.lead {
  font-size: 1.5em;
  font-weight: 650;
  line-height: 1.2;
  text-wrap: balance;
}

/* Tall screens */
@media (max-aspect-ratio: 1/1) {
  h1 { font-size: 23vw; line-height: .8; bottom: 54.5%; }
  h1 span { display: block; }
  .view::after { background: linear-gradient(#0c1b1f00, #0c1b1fd9 55%); }
  .about { grid-template-columns: 1fr; gap: .8em; }
}

/* Small monitors */
@media (max-width: 560px) and (min-aspect-ratio: 1/1) {
  body { font-size: 12px; line-height: 1.3; }
  .about { grid-template-columns: 37fr 57fr; }
  .lead { font-size: 1.35em; }
}

/* Phones held sideways */
@media (min-aspect-ratio: 21/10) {
  .view { bottom: auto; top: -15vw; }
  .about { inset-block-end: 4vh; }
  .lead { font-size: 1.3em; }
}

@media (prefers-reduced-motion: reduce) {
  h1 { animation: none; }
}`,
};
/** Files that the sample page may use. */
export const artwork = [
  "/monitor/dawn.webp",
  "/monitor/ridge.webp",
  "/monitor/national-park.woff2",
];
export type Files = typeof samples;
export const storageKey = "mart.studio.files.v2";

export function readFiles(): Files {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (
      typeof data?.["index.html"] === "string" &&
      typeof data?.["style.css"] === "string"
    )
      return data;
  } catch {
    /* Storage can be disabled in private windows. */
  }
  return samples;
}

// Render legible desktop thumbnails on the actual meshes during the camera flight.
export function monitor(right: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d")!;
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    color: string,
  ) {
    ctx.font = size + "px monospace";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  }
  rect("#161922", 0, 0, 1024, 640);
  rect("#292d3b", 0, 0, 1024, 52);
  text(
    "Mart OS    /    " + (right ? "Preview" : "Studio Code"),
    28,
    35,
    24,
    "#f9e9c2",
  );
  if (right) {
    rect("#8d90a4", 0, 52, 1024, 588);
  } else {
    text("index.html       style.css", 78, 96, 25, "#ffcf89");
    const lines = readFiles()["index.html"].split("\n").slice(0, 13);
    lines.forEach((line, i) => {
      text(String(i + 1), 25, 156 + 38 * i, 22, "#8592aa");
      text(
        line.slice(0, 60),
        78,
        156 + 38 * i,
        25,
        i % 2 ? "#83d5d5" : "#ffae87",
      );
    });
    rect("#c28d4d", 0, 608, 1024, 32);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  if (right) {
    // The same layers as the live page: dawn, the name, then the mountains.
    const load = async (name: string) => {
      const image = new Image();
      image.src = "/monitor/" + name;
      await image.decode();
      return image;
    };
    const face = new FontFace(
      "National Park",
      "url(/monitor/national-park.woff2)",
      { weight: "200 800" },
    );
    Promise.all([load("dawn.webp"), load("ridge.webp"), face.load()])
      .then(([dawn, ridge]) => {
        const w = 1045,
          h = 588,
          x = (1024 - w) / 2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 52, 1024, h);
        ctx.clip();
        ctx.drawImage(dawn, x, 52, w, h);
        document.fonts.add(face);
        ctx.textAlign = "center";
        ctx.font = '800 129px "National Park"';
        ctx.fillStyle = "#173543";
        ctx.fillText("MART GJEPALI", 512, 52 + h * 0.464);
        ctx.drawImage(ridge, x, 52 + h * 0.3778, w, h * 0.2417);
        const shade = ctx.createLinearGradient(0, 52 + h * 0.52, 0, 540);
        shade.addColorStop(0, "#0c1b1f00");
        shade.addColorStop(1, "#0c1b1fd9");
        ctx.fillStyle = shade;
        ctx.fillRect(0, 52 + h * 0.52, 1024, h * 0.48);
        ctx.textAlign = "left";
        ctx.font = '650 34px "National Park"';
        ctx.fillStyle = "#fff3e2";
        ["I’m a senior software", "developer in Tirana,", "Albania."].forEach(
          (line, i) => ctx.fillText(line, 52, 520 + i * 40),
        );
        ctx.font = '500 23px "National Park"';
        [
          "For 5+ years I’ve built web apps and",
          "the services behind them in Python,",
          "Java and JavaScript, and 3D worlds",
          "for the browser.",
        ].forEach((line, i) => ctx.fillText(line, 450, 506 + i * 31));
        ctx.restore();
        texture.needsUpdate = true;
      })
      // Without the artwork the screen keeps its plain sky.
      .catch(() => {});
  }
  return new T.MeshBasicMaterial({ map: texture });
}

export const display = {
  halfGap: 0.714 - 0.06 * Math.sin(0.19),
  width: 1.31 * Math.cos(0.19),
  height: 0.817,
};

import * as T from "three";

export const samples = {
  "index.html": `<main>
  <div class="sun"></div>
  <p>SOFTWARE DEVELOPER</p>
  <h1>Mart Gjepali</h1>
  <section>Python · JavaScript · Three.js</section>
</main>`,
  "style.css": `body {
  margin: 0;
  font-family: system-ui, sans-serif;
  color: #fff4dc;
  background: #241e28;
}

main {
  min-height: 100vh;
  display: grid;
  place-content: center;
  justify-items: center;
  background: radial-gradient(ellipse at bottom,
    #a65538, transparent 78%);
}

.sun {
  width: 16vmin;
  aspect-ratio: 1;
  border-radius: 50%;
  background: linear-gradient(#ffe692, #ff8244);
  box-shadow: 0 0 15vmin #ffb15580;
}

p {
  margin: 7vmin 0 0;
  font-size: 4vmin;
  letter-spacing: .22em;
}

h1 {
  margin: 1vmin 0 4vmin;
  font-size: 16vmin;
  letter-spacing: -.055em;
}

section { font-size: 5vmin; }`,
};
export type Files = typeof samples;
export const storageKey = "mart.studio.files.v1";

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
    const g = ctx.createLinearGradient(0, 60, 0, 640);
    g.addColorStop(0, "#241e28");
    g.addColorStop(1, "#a65538");
    ctx.fillStyle = g;
    ctx.fillRect(0, 52, 1024, 588);
    ctx.fillStyle = "#ffbc62";
    ctx.beginPath();
    ctx.arc(512, 218, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "center";
    text("SOFTWARE DEVELOPER", 512, 353, 26, "#ffd3a8");
    text("Mart Gjepali", 512, 450, 80, "#fff4dc");
    text("Python · JavaScript · Three.js", 512, 524, 26, "#fff4dc");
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
  return new T.MeshBasicMaterial({ map: texture });
}

export const display = {
  halfGap: 0.714 - 0.06 * Math.sin(0.19),
  width: 1.31 * Math.cos(0.19),
  height: 0.817,
};

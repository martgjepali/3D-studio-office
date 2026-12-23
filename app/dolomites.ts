import * as T from "three";

type Point = [number, number, number];

// A shallow relief behind the glass. Keep the entire valley inside the wall
// thickness so the room can still be viewed almost edge-on.
export function dolomites(windowFrame: T.Group) {
  let seed = 518;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = new T.MeshBasicMaterial({ color: "#77bdea" });
  const horizon = { value: new T.Color("#ffe7bd") };
  const clouds = { value: 0.15 },
    night = { value: 0 },
    sunY = { value: 1 };
  sky.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { horizon, clouds, night, sunY });
    shader.vertexShader =
      "varying vec2 skyPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n skyPos=position.xy;",
      );
    shader.fragmentShader =
      `
 varying vec2 skyPos;
 uniform vec3 horizon;
 uniform float clouds,night,sunY;
 float hash(vec2 p){
   vec3 p3=fract(p.xyx*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec2 p=skyPos;
 vec3 c=mix(horizon,diffuseColor.rgb,smoothstep(-.24,1.48,p.y));
 vec2 q=p*vec2(2.4,5.);
 float n=noise(q)*.58+noise(q*2.3)*.26+noise(q*5.)*.11+noise(q*11.)*.05;
 float cover=smoothstep(.63-clouds*.5,.76-clouds*.4,n);
 float d=length(p-vec2(.245,sunY));
 vec2 star=p*14.;
 float point=1.-smoothstep(.015,.12,length(fract(star)-.5));
 c+=night*point*step(.77,hash(floor(star)))*.95;
 c+=vec3(1.,.76,.44)*exp(-5.*d)*mix(.87,.28,night);
 c=mix(c,vec3(1.6,1.36,.94),(1.-clouds)*(1.-smoothstep(.135,.15,d)));
 vec3 cloudColor=mix(horizon,vec3(.42,.53,.64),clouds)*(.68+.48*n);
 c=mix(c,cloudColor,cover*(.69+.31*clouds)*(1.-night*.78));
 diffuseColor.rgb=c;
 `,
      );
  };
  const backdrop = new T.Mesh(new T.PlaneGeometry(3.96, 3.72), sky);
  backdrop.position.z = -0.203;
  windowFrame.add(backdrop);

  // Paint the facets by material and orientation, then batch them in one draw.
  const palette = {
    far: "#92a8b5",
    shadow: "#586581",
    stone: "#b9a9a0",
    sun: "#ffdfb1",
    snow: "#fff7ed",
    forest: "#294e4c",
    pine: "#183e35",
    needle: "#477143",
    grass: "#93ba52",
    pasture: "#628d40",
    timber: "#81442a",
    gable: "#cc8651",
    roof: "#423c41",
    glass: "#ffe5aa",
  };
  type Paint = keyof typeof palette;
  const positions: number[] = [],
    shades: number[] = [],
    paints: Paint[] = [];
  function face(a: Point, b: Point, c: Point, paint: Paint, light = 1) {
    positions.push(...a, ...b, ...c);
    paints.push(paint);
    shades.push(light);
  }
  function quad(
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    paint: Paint,
    light = 1,
  ) {
    face(a, b, c, paint, light);
    face(a, c, d, paint, light);
  }
  // Steep towers on the left and the long sloping shoulder on the right.
  const ridge = [
    [-2, 0.12],
    [-1.3, 0.19],
    [-1.1, 0.4],
    [-0.92, 0.28],
    [-0.76, 0.36],
    [-0.68, 0.55],
    [-0.57, 0.58],
    [-0.49, 0.84],
    [-0.4, 0.91],
    [-0.33, 0.72],
    [-0.25, 0.78],
    [-0.17, 0.57],
    [-0.11, 0.61],
    [0.02, 0.27],
    [0.14, 0.48],
    [0.21, 0.41],
    [0.32, 0.64],
    [0.41, 0.57],
    [0.49, 0.65],
    [0.54, 0.78],
    [0.68, 0.7],
    [0.91, 0.51],
    [1.12, 0.43],
    [1.47, 0.04],
    [2, 0.26],
  ];
  function profile(x: number) {
    const i = ridge.findIndex(([u]) => u >= x);
    if (i <= 0) return 0;
    const [u, v] = ridge[i - 1],
      [a, b] = ridge[i];
    return T.MathUtils.lerp(v, b, (x - u) / (a - u));
  }
  function hills(
    z: number,
    top: (x: number) => number,
    paint: Paint,
    rough: number,
  ) {
    let prev: Point = [-2, top(-2), z];
    for (let i = 1; i <= 96; i++) {
      const x = i / 24 - 2;
      const next: Point = [x, top(x) + random() * rough, z];
      quad(prev, next, [x, -1.8, z], [prev[0], -1.8, z], paint);
      prev = next;
    }
  }
  hills(
    -0.199,
    (x) => 0.095 + 0.13 * Math.sin(x * 5) + 0.12 * Math.sin(x * 9),
    "far",
    0.105,
  );
  const rows = 9;
  let previous: Point[] = [];
  for (let i = 0; i <= 108; i++) {
    const x = i / 27 - 2,
      h = profile(x) * 0.93 + random() * 0.065;
    const column: Point[] = [];
    const fold = 0.005 * Math.sin(16 * x) + 0.002 * Math.sin(40 * x);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const vertex: Point = [
        x + t * 0.22 * Math.sin(x * 4) + (random() - 0.5) * 0.031,
        h - (h + 0.68) * t + random() * 0.073,
        -0.182 + 0.02 * t + fold + random() * 0.003,
      ];
      column.push(vertex);
      if (!i || !j) continue;
      const a = previous[j - 1],
        b = column[j - 1],
        c = previous[j];
      const light =
        Math.sin(14 * x + 2 * t) +
        0.7 * Math.sin(31 * x - 5 * t) +
        0.44 * Math.cos(62 * x) +
        random() * 0.5;
      const cap = j === 1 && h > 0.54 && random() > 0.42;
      const rock: Paint =
        vertex[1] < 0.03 + random() * 0.16
          ? "shadow"
          : light > 0.53
            ? "sun"
            : light > -0.08
              ? "stone"
              : "shadow";
      const value = (0.79 + random() * 0.21) * (1 - t * 0.45);
      face(a, b, c, cap ? "snow" : rock, value);
      face(
        b,
        vertex,
        c,
        light > 0.8 && j < 3 && random() > 0.81 ? "snow" : rock,
        value * 0.83,
      );
    }
    previous = column;
  }
  hills(
    -0.151,
    (x) => -0.115 + 0.137 * Math.cos(4 * x + 2) + 0.04 * Math.cos(10 * x),
    "shadow",
    0.05,
  );
  const woods = (x: number) =>
    -0.235 + 0.167 * Math.sin(x * 3 + 0.6) + 0.04 * Math.cos(x * 8);
  hills(-0.147, woods, "forest", 0.055);
  function pine(x: number, y: number, z: number, h: number) {
    for (let i = 0; i < 3; i++) {
      const v = y + i * h * 0.23,
        w = h * (0.235 - i * 0.036);
      const tip: Point = [x, v + h * 0.54, z + 0.0003 * i];
      const foot: Point = [x, v, z + 0.0003 * i];
      face([x - w, v, z], tip, foot, "needle", 0.73 + i * 0.12);
      face(foot, tip, [x + w, v, z], "pine");
    }
  }
  for (let i = 0; i < 145; i++) {
    const x = random() * 3.6 - 1.8;
    pine(x, woods(x) - 0.038, -0.144, 0.05 + random() * 0.122);
  }
  const meadow = (x: number) => -0.51 + 0.141 * Math.cos(3.35 * x + 0.6);
  const slope = (x: number) => -0.77 + 0.166 * Math.sin(2.4 * x + 0.19);
  hills(-0.13, meadow, "grass", 0.009);
  hills(-0.118, slope, "pasture", 0.008);
  function cabin(x: number, y: number, z: number, s: number) {
    const p = (u: number, v: number, d = 0): Point => [
      x + s * u,
      y + s * v,
      z + d * 0.001,
    ];
    quad(p(-0.55, 0), p(0.13, 0), p(0.13, 0.44), p(-0.55, 0.44), "timber");
    quad(p(0.13, 0), p(0.58, 0.04), p(0.58, 0.45), p(0.13, 0.44), "gable");
    face(p(0.13, 0.44), p(0.58, 0.45), p(0.34, 0.73), "gable");
    quad(
      p(-0.64, 0.4, 1),
      p(0.06, 0.4, 1),
      p(0.35, 0.74, 1),
      p(-0.34, 0.74, 1),
      "roof",
    );
    face(p(0.3, 0.74, 2), p(0.36, 0.74, 2), p(0.67, 0.38, 2), "roof");
    for (const u of [-0.42, -0.13, 0.29])
      quad(
        p(u, 0.13, 1),
        p(u + 0.125, 0.13, 1),
        p(u + 0.125, 0.29, 1),
        p(u, 0.29, 1),
        "glass",
      );
  }
  cabin(0.18, meadow(0.18), -0.124, 0.163);
  cabin(-0.18, slope(-0.18) - 0.042, -0.11, 0.355);
  pine(-0.45, -0.864, -0.107, 0.437);
  pine(0.086, -0.775, -0.107, 0.27);
  for (const x of [-1.14, -1, -0.91, -0.8, -0.67, 0.78, 0.9, 1.02, 1.11])
    pine(x, slope(x) - 0.06, -0.105, 0.42 + random() * 0.39);
  hills(-0.093, (x) => -1.21 + 0.19 * Math.cos(x * 3 + 1.24), "grass", 0.008);
  for (const x of [-0.92, -0.74, -0.58, 0.56, 0.69, 0.88])
    pine(x, -1.29, -0.081, 0.44 + random() * 0.36);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  const colors = new T.BufferAttribute(new Float32Array(positions.length), 3);
  geometry.setAttribute("color", colors);
  const valley = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  windowFrame.add(valley);

  const keys = Object.keys(palette) as Paint[];
  const colorsOf = () =>
    Object.fromEntries(
      keys.map((key) => [key, new T.Color(palette[key])]),
    ) as Record<Paint, T.Color>;
  const current = colorsOf(),
    target = colorsOf();
  const tint = new T.Color(),
    fog = new T.Color();
  let last = -1,
    settled = false;
  return function update(
    time: number,
    weather: number,
    season: number,
    ease: number,
  ) {
    const state = time * 16 + weather * 4 + season;
    if (last !== state) {
      settled = false;
      const winter = season === 3;
      const overcast = weather !== 0;
      for (const key of keys) target[key].set(palette[key]);
      target.grass.set(["#a7c85b", "#a8b956", "#dca44d", "#e4effb"][season]);
      target.pasture.set(["#60944a", "#628547", "#aa7038", "#a2bdda"][season]);
      if (winter) {
        target.roof.set("#dee5ed");
        target.needle.set("#94b6bd");
        target.stone.set("#d3e1f1");
        target.shadow.set("#6b80a2");
      }
      if (time === 0 || time === 2) {
        target.sun.set(time === 0 ? "#ffa78d" : "#ff955d");
        target.stone.set(winter ? "#ffe0cb" : "#c97e69");
        target.shadow.set("#565073");
        target.snow.set("#ffe8cf");
      }
      tint.set(["#efd2dc", "#ffffff", "#ffddaf", "#637dbb"][time]);
      fog.set(time === 3 ? "#304369" : "#adbbca");
      for (const key of keys) {
        const c = target[key];
        if (key === "glass") {
          c.set(time === 3 ? "#ffc86a" : "#ffe0a2").multiplyScalar(
            time === 3 ? 2 : 1,
          );
          continue;
        }
        if (time === 3) c.set(palette[key]).multiplyScalar(0.67);
        if (
          time === 3 &&
          winter &&
          ["stone", "grass", "roof", "pasture", "needle"].includes(key)
        )
          c.set("#a9bfde");
        if (overcast) c.lerp(fog, weather === 2 ? 0.45 : 0.3);
        c.multiply(tint);
      }
      if (last === -1) ease = 1;
      last = state;
    }
    if (settled) return;
    night.value += ((time === 3 ? 1 : 0) - night.value) * ease;
    clouds.value += ([0.02, 0.73, 1, 0.92][weather] - clouds.value) * ease;
    const altitude = [0.87, 1.08, 0.89, 1.02][time];
    sunY.value += (altitude - sunY.value) * ease;
    sky.color.lerp(
      tint.set(
        time === 3
          ? "#091436"
          : weather
            ? "#718fa8"
            : ["#997fb3", "#318ed1", "#9274a1"][time],
      ),
      ease,
    );
    horizon.value.lerp(
      tint.set(
        time === 3
          ? "#496697"
          : weather
            ? "#d9e3e7"
            : ["#ffc298", "#fff8e3", "#ffbd68"][time],
      ),
      ease,
    );
    settled = Math.abs(sunY.value - altitude) < 0.0001;
    for (const key of keys) {
      const c = current[key].lerp(target[key], ease),
        goal = target[key];
      if (
        Math.abs(c.r - goal.r) +
          Math.abs(c.g - goal.g) +
          Math.abs(c.b - goal.b) >
        0.0001
      )
        settled = false;
    }
    for (let i = 0; i < paints.length; i++) {
      const c = current[paints[i]],
        f = shades[i];
      for (let j = 0; j < 3; j++)
        colors.setXYZ(i * 3 + j, c.r * f, c.g * f, c.b * f);
    }
    colors.needsUpdate = true;
  };
}

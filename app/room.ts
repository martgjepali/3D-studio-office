import { dolomites } from "./dolomites";
import { monitor as displayTexture } from "./workspace";
import * as T from "three";
import {
  type Kit,
  type Paint,
  brass,
  walnut,
  oak,
  ink,
  cream,
  pi,
} from "./kit";
import { plan, spots } from "./plan";

export function buildRoom(scene: T.Scene, k: Kit, models: T.Group) {
  const { group, mesh, box, ball, rod, cyl, ring, shade, batch, rand } = k;
  // Light scatters around the glass bulbs. Depth testing keeps halos behind solid props.
  const haloMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 st; void main(){
      st=uv-.5;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      center.xy+=position.xy*length(modelMatrix[0].xyz);
      center.z+=.15;gl_Position=projectionMatrix*center;
    }`,
    fragmentShader: `varying vec2 st;void main(){
      float power=max(0.,1.-length(st)*2.);
      gl_FragColor=vec4(1.,.39,.07,power*power*power*.49);
    }`,
  });
  const haloShape = new T.PlaneGeometry();
  function halo(host: T.Object3D, x: number, y: number, z: number, d: number) {
    const h = mesh(host, haloShape, haloMaterial, x, y, z);
    h.scale.setScalar(d);
    h.castShadow = h.receiveShadow = false;
  }
  // Blender timber and cloth share the grain and window light of the room.
  models.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const color = /^Paint (#\w{6})/.exec(o.material.name)?.[1];
    if (color) o.material = k.finish(color);
  });
  function place(p: T.Object3D, name: string, x = 0, y = 0, z = 0, yaw = 0) {
    const prop = models.getObjectByName(name)!;
    prop.position.set(x, y, z);
    prop.rotation.y = yaw;
    p.add(prop);
    return prop;
  }
  const volume = models.getObjectByName("Book")!;
  const [cover, pages] = ["Cover", "Paper"].map((name) => {
    let part!: T.Mesh;
    volume.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === name) part = o;
    });
    return part;
  });
  function book(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    thick: number,
    tall: number,
    deep: number,
    turn?: number,
  ) {
    const b = group(p, x, y, z);
    mesh(b, cover.geometry, c, 0, 0, 0);
    mesh(b, pages.geometry, "#ebcd9e", 0, 0, 0);
    b.scale.set(thick, tall, deep);
    // Stacked volumes lie flat with their spines facing out.
    if (turn !== undefined) b.rotation.set(0, turn, pi / 2, "YXZ");
    return b;
  }
  const room = group(scene),
    floor = group(room);
  const gold = new T.MeshBasicMaterial({
    color: new T.Color("#ffbf76").multiplyScalar(2.3),
  });
  const trim = "#fff9f3",
    ash = "#e3bd91",
    wood = "#d0aa80";
  const shelfLight = new T.MeshBasicMaterial({ color: "#fff2d8" });
  const books = [
    cream,
    "#eaded0",
    "#707d76",
    "#ba8569",
    "#454043",
    "#cbbbac",
    "#f6ead9",
  ];
  const leaves = ["#358257", "#6c9b41", "#204f39", "#92ad45"];
  function pot(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    s: number,
    c: Paint = cream,
  ) {
    const plant = group(p, x, y, z);
    plant.scale.setScalar(s);
    cyl(plant, c, 0, 0.176, 0, 0.212, 0.35, 0.153);
    cyl(plant, walnut, 0, 0.354, 0, 0.187, 0.012);
    cyl(plant, c, 0, 0.32, 0, 0.23, 0.076);
    const foliage = models.getObjectByName("Botanical")!.clone();
    foliage.position.y = 0.35;
    plant.add(foliage);
    for (const h of [0.047, 0.099, 0.151, 0.203])
      ring(plant, c, 0, h, 0, 0.153 + h * 0.174, 0.008).rotation.x = pi / 2;
  }
  function library(
    p: T.Object3D,
    x: number,
    y: number,
    z: number,
    count: number,
  ) {
    let offset = x;
    for (let i = 0; i < count; i++) {
      const w = 0.084 + rand() * 0.075,
        h = 0.32 + rand() * 0.232;
      offset += w / 2;
      book(
        p,
        books[Math.floor(rand() * books.length)],
        offset,
        y + h / 2,
        z,
        w,
        h,
        0.294,
      );
      for (const dy of [0.064, h - 0.055])
        box(p, brass, offset, y + dy, z + 0.142, w * 0.5, 0.014, 0.012);
      offset += w / 2 + 0.012;
    }
  }
  function vine(p: T.Object3D, x: number, y: number, z: number) {
    pot(p, x, y, z, 0.91, "#b96237");
    for (let j = 0; j < 3; j++) {
      let v = [x, y + 0.29, z + 0.12];
      for (let i = 0; i < 5 + j * 2; i++) {
        const dest = [
          x + (0.17 * j - 0.16) + 0.085 * Math.sin(i * 1.1 + j),
          y + 0.2 - i * 0.132,
          z + 0.29 + 0.036 * Math.cos(i),
        ];
        rod(p, "#416630", v, dest, 0.014);
        ball(
          p,
          leaves[(i + j) % 4],
          dest[0],
          dest[1],
          dest[2],
          0.085,
          0.13,
          0.049,
          true,
        ).rotation.z = i % 2 ? 0.63 : -0.56;
        v = dest;
      }
    }
  }
  // A soft contact shadow follows the plinth when the camera orbits.
  const contact = mesh(
    room,
    new T.PlaneGeometry(14, 12.6),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 local;
      void main(){local=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 local;
      void main(){
        vec2 edge=max(abs(local)-vec2(5.17,4.23),0.);
        float d=length(edge);
        float opacity=.43*exp(-d*6.)+.21*exp(-d*d*2.8);
        gl_FragColor=vec4(.047,.023,.018,opacity);
      }`,
    }),
    plan.x - 0.075,
    -0.374,
    plan.z + 0.02,
  );
  contact.rotation.x = -pi / 2;
  contact.castShadow = contact.receiveShadow = false;
  // Porcelain-white plinth with an inset shadow line.
  box(floor, "#ad9481", plan.x, -0.308, plan.z, 10.28, 0.12, 8.44, 0.05);
  box(floor, trim, plan.x, -0.151, plan.z, 10.51, 0.285, 8.63, 0.048);
  for (let i = 0; i < 21; i++) {
    let x = -4.17;
    while (x < 6.165) {
      const length = Math.min(6.17 - x, 1.97 + rand() * 1.66);
      const c = ["#dec8b1", "#ebdac7", "#e9d3bc", "#e6ceb5", "#e1cbb5"][
        Math.floor(rand() * 5)
      ];
      box(
        floor,
        c,
        x + length / 2,
        -0.024,
        (i - 8) * 0.4,
        length - 0.012,
        0.06,
        0.388,
        0.008,
      );
      x += length;
    }
  }
  box(room, "#fff6ef", -4.09, 2.38, plan.z, 0.22, 4.76, 8.43);
  box(room, trim, -4.08, 4.79, plan.z, 0.32, 0.16, 8.54, 0.04);
  box(room, trim, -4.08, 2.4, 4.99, 0.317, 4.8, 0.16, 0.026);
  box(room, trim, -3.94, 0.14, plan.z, 0.09, 0.26, 8.4);

  // Oak acoustic battens with a headphone hook.
  box(room, "#946d50", -3.959, 2.4, 2.717, 0.042, 4.67, 1.16);
  for (let i = 0; i < 10; i++)
    box(room, ash, -3.9, 2.4, 2.19 + i * 0.116, 0.096, 4.67, 0.083, 0.009);
  const hook = group(room, -3.62, 2.32, 2.75);
  rod(hook, brass, [-0.24, 0.27, 0], [0.05, 0.27, 0], 0.035);
  // Leave the movable headset out of the static furniture batch.
  const phones = new T.Group();
  const band = group(phones);
  mesh(
    band,
    new T.TorusGeometry(0.296, 0.041, 10, 32, pi),
    ink,
    0,
    0,
    0,
  ).rotation.y = pi / 2;
  const cups = [-1, 1].map((side) => {
    rod(band, ink, [0, 0, side * 0.296], [0, -0.167, side * 0.26], 0.034);
    const cup = group(phones);
    ball(cup, ink, 0, 0, 0, 0.14, 0.189, 0.082);
    ball(cup, "#584b43", 0, 0, -side * 0.072, 0.131, 0.179, 0.047);
    ball(cup, brass, 0, 0, side * 0.075, 0.073, 0.099, 0.013);
    return { cup, side };
  });
  function placeHeadphones(head?: T.Group) {
    const mount = head ?? hook;
    if (phones.parent === mount) return;
    mount.add(phones);
    phones.position.set(0, head ? 0.64 : 0, head ? -0.03 : 0);
    phones.rotation.y = head ? pi / 2 : 0;
    // Extend the band over the hair without stretching the ear cushions.
    if (head) band.scale.set(1.3, 1.16, 1.17);
    else band.scale.setScalar(1);
    for (const { cup, side } of cups)
      cup.position.set(0, head ? -0.21 : -0.18, side * (head ? 0.345 : 0.255));
  }

  // Deep circular window with a miniature mountain landscape behind the wall.
  const wall = new T.Shape();
  wall.moveTo(-4, 0);
  wall.lineTo(6.18, 0);
  wall.lineTo(6.18, 4.77);
  wall.lineTo(-4, 4.77);
  wall.closePath();
  const opening = new T.Path();
  opening.absarc(0.93, 2.82, 1.53, 0, pi * 2, true);
  wall.holes.push(opening);
  mesh(
    room,
    new T.ExtrudeGeometry(wall, {
      depth: 0.215,
      bevelEnabled: false,
      curveSegments: 48,
    }),
    "#fff6ef",
    0,
    0,
    -3.415,
  );
  box(room, trim, 1.04, 4.79, -3.33, 10.4, 0.165, 0.32, 0.04);
  box(room, trim, 6.106, 2.39, -3.32, 0.17, 4.8, 0.31, 0.028);
  box(room, trim, 1.03, 0.16, -3.15, 10.12, 0.31, 0.13);
  const win = group(room, 0.93, 2.82, -3.21);
  ring(win, walnut, 0, 0, 0, 1.594, 0.147);
  ring(win, brass, 0, 0, 0.104, 1.528, 0.055);
  ring(win, wood, 0, 0, 0.115, 1.665, 0.022);
  const landscape = dolomites(win);
  place(win, "CurtainL", 0, 0, 0.23);
  place(win, "CurtainR", 0, 0, 0.23);
  box(win, oak, 0, 1.735, 0.23, 3.85, 0.135, 0.35, 0.029);
  box(win, gold, 0, 1.665, 0.224, 3.69, 0.022, 0.105);
  for (const x of [-0.64, 0.64])
    box(win, walnut, x, 0, -0.011, 0.045, 2.75, 0.077);
  box(win, walnut, 0, 0.24, -0.01, 2.974, 0.057, 0.083);
  // Recessed shelves, then a fireplace between low cabinets under the window.
  const shelf = group(room, -2.305, 0, -2.91);
  box(shelf, "#a78265", 0, 1.95, -0.248, 2.42, 3.86, 0.135);
  for (const s of [-1, 1])
    box(shelf, ash, s * 1.155, 1.95, 0, 0.125, 3.88, 0.64, 0.021);
  for (let i = 0; i < 6; i++) {
    const y = 0.153 + i * 0.731;
    box(shelf, ash, 0, y, 0, 2.42, 0.104, 0.667, 0.023);
    if (i === 5) break;
    box(shelf, shelfLight, 0, y + 0.652, 0.216, 2.16, 0.028, 0.027);
    library(shelf, -1.056, y + 0.052, 0.095, i % 2 ? 8 : 12);
    if (i % 2 === 0) {
      for (let j = 0; j < 3; j++)
        book(
          shelf,
          books[i + j],
          0.81,
          y + 0.101 + j * 0.098,
          0.05,
          0.097,
          0.49,
          0.33,
          j * 0.085,
        );
    } else pot(shelf, 0.625, y + 0.052, 0, 0.72);
  }
  vine(shelf, 0.74, 3.858, 0.08);
  for (let i = 0; i < 3; i++)
    book(
      shelf,
      books[i + 1],
      -0.41,
      3.916 + i * 0.1,
      0.04,
      0.1,
      0.75,
      0.384,
      0.09 * i,
    );
  const { fireplace, rack, chair, fireTable } = spots;
  place(room, "CabinetL", -1.075, 0, -2.83);
  place(room, "Fireplace", fireplace.x, 0, fireplace.z);
  place(room, "CabinetR", 1.975, 0, -2.83);
  place(room, "LogRack", rack.x, 0, rack.z);
  shade(room, rack.x, rack.z, 0.5, 0.36);
  pot(room, -0.59, 1.003, -2.89, 0.96);
  // Cork board with pinned sketches and a small landscape print.
  const board = group(room, 3.408, 3.36, -3.147);
  box(board, walnut, 0, 0, 0, 1.01, 1.49, 0.088, 0.02);
  box(board, "#ce9567", 0, 0, 0.05, 0.935, 1.414, 0.024);
  for (const [i, x, y, angle] of [
    [0, -0.18, 0.34, 0.1],
    [1, 0.17, 0.15, -0.19],
    [2, -0.17, -0.24, -0.1],
    [3, 0.22, -0.432, 0.09],
  ]) {
    const note = group(board, x, y, 0.074 + i * 0.008);
    note.rotation.z = angle;
    box(
      note,
      i === 3 ? "#ffe29b" : trim,
      0,
      0,
      0,
      0.338,
      i === 3 ? 0.25 : 0.412,
      0.009,
    );
    ball(note, brass, 0, i === 3 ? 0.087 : 0.17, 0.018, 0.024);
    if (i === 1) {
      box(note, "#75948b", 0, 0.015, 0.008, 0.282, 0.28, 0.006);
      ball(note, cream, 0.04, 0.071, 0.015, 0.051, 0.051, 0.006);
    } else
      for (let j = 0; j < 4; j++)
        box(
          note,
          "#987760",
          -0.015,
          0.045 - j * 0.041,
          0.007,
          j === 3 ? 0.134 : 0.224,
          0.012,
          0.004,
        );
  }
  library(room, 2.895, 1.003, -2.9, 5);
  const desk = group(room, -3.22, 0, 0.49);
  desk.rotation.y = pi / 2;
  place(desk, "DeskSet");
  for (const [i, color] of ["#ffdf82", "#a0dad3", "#f2b4b3"].entries())
    box(
      desk,
      color,
      1.45 + i * 0.1,
      1.156 + i * 0.006,
      0.431 + (i % 2) * 0.083,
      0.186,
      0.012,
      0.18,
      0.005,
    ).rotation.y = 0.18 - i * 0.173;
  shade(room, -3.06, 0.51, 1.31, 2.73);
  for (const s of [-1, 1]) {
    const m = group(desk, s * 0.714, 1.156, -0.253);
    m.rotation.y = -s * 0.19;
    const glass = mesh(
      m,
      new T.PlaneGeometry(1.31, 0.817),
      displayTexture(s > 0),
      0,
      0.773,
      0.06,
    );
    glass.castShadow = glass.receiveShadow = false;
  }
  pot(desk, 1.49, 1.154, 0.02, 0.87);
  // Offset floating shelves with recessed diffusers.
  for (const [x, y, w] of [
    [-0.35, 2.89, 2.36],
    [1.12, 3.59, 1.99],
  ]) {
    box(desk, ash, x, y, -0.485, w, 0.104, 0.526, 0.018);
    box(desk, shelfLight, x, y - 0.054, -0.551, w - 0.16, 0.015, 0.064);
  }
  library(desk, -1.394, 2.942, -0.441, 8);
  for (let j = 0; j < 3; j++)
    book(
      desk,
      books[5 - j],
      0.284,
      2.995 + j * 0.106,
      -0.454,
      0.104,
      0.635,
      0.36,
      j * 0.117,
    );
  pot(desk, 0.58, 3.642, -0.45, 0.68, "#bc7058");
  vine(desk, 1.71, 3.642, -0.45);
  pot(room, -3.224, 0.02, 2.809, 1.963, "#d6a56e");
  pot(room, -3.317, 0.02, -1.93, 1.428);
  place(room, "Rug", spots.rug.x, 0.006, spots.rug.z);
  // Coffee corner on the longer wall, then a lamp and side table under the maple.
  place(room, "CoffeeBar", spots.coffee.x, 0, spots.coffee.z, pi / 2);
  shade(room, -3.5, spots.coffee.z, 0.85, 1.35);
  const { ottoman, table } = spots;
  // The armchair and its leg rest face the fire.
  for (const [name, at] of [
    ["Lounge", chair],
    ["Ottoman", ottoman],
  ] as const)
    place(room, name, at.x, 0, at.z, chair.yaw).scale.setScalar(0.86);
  place(room, "FireTable", fireTable.x, 0, fireTable.z).scale.setScalar(0.92);
  shade(room, chair.x, chair.z, 0.9, 0.9);
  shade(room, fireTable.x, fireTable.z, 0.5, 0.5);
  place(room, "SideTable", table.x, 0, table.z);
  place(room, "FloorLamp", spots.lamp.x, 0, spots.lamp.z);
  place(room, "Frames", 5.0, 3.62, -3.2);
  shade(room, ottoman.x, ottoman.z, 0.6, 0.6);
  shade(room, table.x, table.z, 0.55, 0.55);
  shade(room, spots.lamp.x, spots.lamp.z, 0.45, 0.45);
  const stool = group(scene, -2.44, 0, 0.49);
  // Set back so the seat, not the gas column, sits under Mart.
  place(stool, "DeskChair", 0.1, 0, 0, -pi / 2);
  shade(stool, 0, 0, 0.767, 0.689);
  // A potted maple changes foliage with the season.
  const tree = group(room, spots.maple.x, 0, spots.maple.z);
  tree.scale.set(0.87, 0.94, 0.87);
  cyl(tree, "#bf905f", 0, 0.42, 0, 0.546, 0.83, 0.4);
  cyl(tree, walnut, 0, 0.831, 0, 0.498, 0.048);
  for (let y = 0.047; y < 0.83; y += 0.05)
    ring(tree, "#deb785", 0, y, 0, 0.401 + y * 0.174, 0.024).rotation.x =
      pi / 2;
  const maple = models.getObjectByName("Maple")!;
  const crowns: T.MeshStandardMaterial[] = [];
  maple.traverse((o) => {
    if (o instanceof T.Mesh && o.material.name.startsWith("Maple"))
      crowns.push(o.material);
  });
  tree.add(maple);
  shade(room, spots.maple.x - 0.3, spots.maple.z, 1.36, 1.21);
  // Pivoting reading lamp with an enamel shade and a recessed opal lens.
  const lamp = group(desk, -1.59, 1.156, -0.11);
  const enamel = "#304641";
  cyl(lamp, enamel, 0, 0.024, 0, 0.156, 0.048, 0.172);
  rod(lamp, brass, [0, 0.042, 0], [-0.121, 0.427, 0], 0.021);
  rod(lamp, brass, [-0.121, 0.427, 0], [0.161, 0.718, 0.126], 0.021);
  ball(lamp, enamel, -0.121, 0.427, 0, 0.047);
  const hood = group(lamp, 0.161, 0.718, 0.126);
  hood.rotation.z = 0.47;
  hood.rotation.x = -0.37;
  cyl(hood, brass, 0, 0, 0, 0.056, 0.103);
  cyl(hood, enamel, 0, -0.117, 0, 0.081, 0.178, 0.19);
  ring(hood, brass, 0, -0.208, 0, 0.185, 0.01).rotation.x = pi / 2;
  ball(hood, gold, 0, -0.207, 0, 0.171, 0.036, 0.171);
  halo(hood, 0, -0.252, 0, 0.68);
  let shadeGlow!: T.MeshStandardMaterial;
  room.traverse((o) => {
    if (o instanceof T.Mesh && o.material.name === "Lampshade")
      shadeGlow = o.material;
  });
  shadeGlow.emissive.set("#ffb464");
  shadeGlow.emissiveIntensity = 0;
  batch(room);
  placeHeadphones();
  batch(stool);
  const daylight = new T.HemisphereLight("#fff0d1", "#f1d6c6", 1.6);
  const key = new T.DirectionalLight("#ffe0b0", 2.39);
  key.target.position.set(plan.x, 0, plan.z);
  key.position.set(5.4 + plan.x, 7, 2.1 + plan.z);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -7.6,
    right: 7.6,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 24,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.026;
  key.shadow.bias = -0.00038;
  key.shadow.radius = 4;
  const warm = new T.PointLight("#ffac52", 7, 6);
  warm.position.set(-2.96, 1.49, 1.82);
  const sill = new T.PointLight("#ffbe65", 8, 7);
  sill.position.set(0.83, 2.46, -2.216);
  const fill = new T.DirectionalLight("#fff7f4", 0.61);
  fill.position.set(-0.3, 1.14, 5);
  scene.add(fill);
  const monitor = new T.PointLight("#62ceff", 1.3, 3);
  monitor.position.set(-2.7, 1.88, 0.5);
  const accent = new T.PointLight("#ffb052", 0, 7);
  accent.position.set(-2.2, 3.06, -1.38);
  const reading = new T.PointLight("#ffb667", 0, 5.5);
  reading.position.set(spots.lamp.x - 0.1, 1.9, spots.lamp.z + 0.15);
  scene.add(daylight, key, key.target, warm, sill, monitor, accent, reading);
  const palettes = [
    ["#f7b5ba", "#c96584", "#ffe0ca"],
    ["#719443", "#367352", "#a6bf48"],
    ["#ef8329", "#d94e23", "#ffae28"],
    ["#cce4ed", "#809ab8", "#f8f8ff"],
  ];
  const target = new T.Color();
  function lighting(dt: number, time: number, weather: number, season: number) {
    const ease = 1 - Math.exp(-dt * 2.2),
      night = time === 3;
    const blend = (color: T.Color, hex: string) =>
      color.lerp(target.set(hex), ease);
    maple.rotation.z = Math.sin(performance.now() * 0.0012) * 0.009;
    const dim = weather === 0 ? 1 : weather === 2 ? 0.54 : 0.76;
    k.sunlight.value +=
      ([0.45, 0.76, 0.83, 0][time] * (weather === 0 ? 1 : 0.07) -
        k.sunlight.value) *
      ease;
    k.shelfGlow.value += ((night ? 2.35 : 0.45) - k.shelfGlow.value) * ease;
    blend(key.color, ["#ffbc8e", "#fffaf6", "#ffeddc", "#a4bcff"][time]);
    blend(daylight.color, night ? "#99b6ff" : "#fffaf5");
    blend(daylight.groundColor, night ? "#a46da6" : "#f1d6c6");
    key.intensity +=
      ([1.62, 2.6, 2.25, 0.84][time] * dim - key.intensity) * ease;
    daylight.intensity +=
      ((night ? 1.02 : 1.84) * (0.6 + dim * 0.4) - daylight.intensity) * ease;
    warm.intensity += ((night ? 0.92 : 0.22) - warm.intensity) * ease;
    sill.intensity += ((night ? 4 : 3 * dim) - sill.intensity) * ease;
    blend(sill.color, night ? "#ffac5e" : time === 1 ? "#ffedbb" : "#ffddb1");
    landscape(time, weather, season, ease);
    crowns.forEach((c, i) => blend(c.color, palettes[season][i]));
    blend(shelfLight.color, night ? "#ffca86" : "#ebd8b7");
    accent.intensity += ((night ? 7 : 0) - accent.intensity) * ease;
    reading.intensity += ((night ? 8 : 0) - reading.intensity) * ease;
    shadeGlow.emissiveIntensity +=
      ((night ? 1.25 : 0.08) - shadeGlow.emissiveIntensity) * ease;
  }
  return { lighting, stool, phones, placeHeadphones };
}

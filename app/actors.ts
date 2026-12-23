import * as T from "three";
import { type Kit, brass, cream, ink, pi } from "./kit";

export function developer(scene: T.Scene, k: Kit, models: T.Group) {
  const { group, ball, box, cyl, ring, rod, shade } = k;
  const actor = group(scene),
    hips = group(actor),
    body = group(actor, 0, 0.04, 0);
  shade(actor, 0, 0, 0.83, 0.55, 0.065);
  const skin = "#ffdccb",
    hair = "#36251d",
    hoodie = "#117776",
    dark = "#105155",
    pants = "#343551";
  const head = group(body, 0, 1.54, 0);
  box(head, skin, 0, 0, 0, 0.94, 0.84, 0.85, 0.33);
  // Follow the rounded jaw with a close crop, leaving the smile clear.
  const beard = "#543d34";
  const jaw = new T.PlaneGeometry(1, 1, 80, 16);
  const vertices = jaw.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const angle = vertices.getX(i) * pi * 1.22;
    const side = Math.abs(Math.sin(angle));
    const t = 0.5 - vertices.getY(i);
    const top = -0.251 + 0.118 * side + 0.174 * side ** 14;
    const y = T.MathUtils.lerp(top, -0.425, t);
    // The head's bevel is a .33 radius around a .28 by .19 core.
    const r = Math.sqrt(Math.max(0, 0.339 ** 2 - Math.max(0, -y - 0.09) ** 2));
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    vertices.setXYZ(
      i,
      0.14 * Math.tanh(dx * 4) + r * dx,
      y,
      0.095 * Math.tanh(dz * 6) + r * dz,
    );
  }
  jaw.computeVertexNormals();
  k.mesh(
    head,
    jaw,
    new T.MeshPhongMaterial({ color: beard, side: T.DoubleSide, shininess: 4 }),
    0,
    0,
    0,
  );
  for (const side of [-1, 1]) {
    ball(
      head,
      beard,
      0.055 * side,
      -0.157,
      0.428,
      0.066,
      0.019,
      0.013,
    ).rotation.z = -side * 0.22;
  }
  head.add(models.getObjectByName("Quiff")!);
  ball(head, skin, 0, -0.085, 0.432, 0.058, 0.048, 0.047);
  const eyes: T.Group[] = [];
  const legs: T.Group[] = [],
    arms: T.Group[] = [];
  for (const s of [-1, 1]) {
    ball(head, skin, s * 0.46, -0.06, 0, 0.089, 0.12, 0.1);
    const eye = group(head, s * 0.175, -0.024, 0.431);
    eyes.push(eye);
    ball(eye, "#2c1820", 0, 0, 0, 0.039, 0.071, 0.023);
    ball(eye, "#fff6dc", 0.012, 0.029, 0.018, 0.013);
    box(
      head,
      hair,
      s * 0.18,
      0.145,
      0.405,
      0.116,
      0.026,
      0.021,
      0.01,
    ).rotation.z = -s * 0.08;
    const arm = group(body, s * 0.306, 1.015, 0);
    ball(arm, hoodie, 0, -0.19, 0, 0.119, 0.271, 0.135);
    cyl(arm, dark, 0, -0.39, 0, 0.111, 0.08);
    ball(arm, skin, 0, -0.475, 0.017, 0.093, 0.114, 0.098);
    arms.push(arm);
    const leg = group(hips, s * 0.154, 0.614, 0);
    cyl(leg, pants, 0, -0.22, 0, 0.132, 0.43, 0.115);
    box(leg, cream, 0, -0.49, 0.047, 0.256, 0.18, 0.37, 0.076);
    box(leg, "#c26d41", 0, -0.56, 0.05, 0.26, 0.055, 0.377, 0.025);
    box(leg, "#f9ba57", 0, -0.424, 0.12, 0.18, 0.032, 0.042, 0.013);
    legs.push(leg);
  }
  meshSmile();
  function meshSmile() {
    const smile = k.mesh(
      head,
      new T.TorusGeometry(0.07, 0.009, 8, 20, 1.75),
      "#703227",
      0,
      -0.135,
      0.426,
    );
    smile.rotation.z = pi * 1.5 - 0.875;
  }
  box(body, hoodie, 0, 0.873, 0, 0.612, 0.632, 0.475, 0.155);
  box(body, dark, 0, 0.603, 0, 0.58, 0.088, 0.44, 0.04);
  ball(body, dark, 0, 1.123, -0.11, 0.4, 0.166, 0.305);
  box(body, "#196967", 0, 0.76, 0.233, 0.333, 0.16, 0.035, 0.017);
  for (const s of [-1, 1])
    rod(
      body,
      cream,
      [s * 0.064, 1.113, 0.19],
      [s * 0.092, 0.899, 0.248],
      0.012,
    );
  const cup = group(arms[1], 0, -0.535, 0.115);
  cyl(cup, "#ffbe58", 0, 0, 0, 0.093, 0.18, 0.075);
  cyl(cup, "#5b291c", 0, 0.091, 0, 0.077, 0.01);
  ring(cup, "#ffbe58", 0.09, 0.012, 0, 0.05, 0.015);
  for (const sign of [-1, 1]) {
    ball(head, "#edb7a9", sign * 0.48, -0.056, 0.078, 0.048, 0.071, 0.034);
    ball(body, brass, sign * 0.09, 0.898, 0.247, 0.019);
    const sleeve = arms[sign === 1 ? 1 : 0];
    for (let j = 0; j < 3; j++)
      ring(sleeve, dark, 0, -0.368 - j * 0.021, 0, 0.109, 0.008).rotation.x =
        pi / 2;
  }

  // The bent sleeve needs two joints so the palm can follow the kitten's head.
  const reach = group(body, -0.306, 1.015, 0);
  const upper = ball(reach, hoodie, 0, 0, 0, 0.12, 0.2, 0.123);
  const forearm = group(reach);
  ball(forearm, hoodie, 0, -0.08, 0, 0.116, 0.171, 0.119);
  cyl(forearm, dark, 0, -0.18, 0, 0.111, 0.08);
  const palm = ball(forearm, skin, 0, -0.27, 0, 0.097, 0.122, 0.082);
  const down = new T.Vector3(0, -1, 0);
  const wrist = new T.Vector3(),
    axis = new T.Vector3(),
    bend = new T.Vector3();
  function stroke(target: T.Vector3, amount: number) {
    // Solve the elbow in shoulder space, with a low, slightly outward bend.
    reach.worldToLocal(wrist.copy(target));
    wrist.lerp(axis.set(-0.04, -0.475, 0.017), 1 - amount);
    wrist.y += Math.sin(pi * amount) * 0.14;
    const length = wrist.length();
    axis.copy(wrist).normalize();
    bend.set(-0.36, -1, -0.17);
    bend.addScaledVector(axis, -bend.dot(axis)).normalize();
    const half = length / 2;
    const offset = Math.sqrt(Math.max(0, 0.27 ** 2 - half ** 2));
    const elbow = forearm.position
      .copy(axis)
      .multiplyScalar(half)
      .addScaledVector(bend, offset);
    upper.position.copy(elbow).multiplyScalar(0.5);
    upper.scale.y = elbow.length() / 2 + 0.099;
    upper.quaternion.setFromUnitVectors(down, axis.copy(elbow).normalize());
    forearm.quaternion.setFromUnitVectors(
      down,
      axis.subVectors(wrist, elbow).normalize(),
    );
    forearm.scale.y = elbow.distanceTo(wrist) / 0.27;
    palm.scale.y = 0.122 / forearm.scale.y;
  }
  let gait = 0;
  function animate(
    t: number,
    dt: number,
    walking: boolean,
    typing: boolean,
    drink: boolean,
    look: boolean,
    handTarget?: T.Vector3,
    pet = 0,
  ) {
    gait += dt * 11;
    const step = walking ? Math.sin(gait) : 0;
    hips.position.y = 0.043 + Math.abs(step) * 0.086 + (typing ? 0.073 : 0);
    const lean = 0.32 * pet;
    body.rotation.x = lean;
    body.position.set(
      0,
      hips.position.y + 0.61 * (1 - Math.cos(lean)),
      -0.61 * Math.sin(lean),
    );
    head.rotation.y = look ? -0.85 : Math.sin(t * 1.3) * 0.085;
    head.rotation.x = look ? -0.19 : typing ? 0.12 : Math.sin(t * 2.5) * 0.037;
    head.rotation.x += pet * 0.28;
    head.rotation.y -= pet * 0.3;
    eyes.forEach((eye) => (eye.scale.y = t % 4.3 < 0.13 ? 0.06 : 1));
    cup.visible = drink;
    for (let i = 0; i < 2; i++) {
      const dir = i === 0 ? 1 : -1;
      legs[i].rotation.x = typing ? -1.22 : step * dir * 0.67;
      arms[i].rotation.x = typing
        ? -1.78 + Math.sin(t * 15) * dir * 0.115
        : drink && i === 1
          ? -2.07
          : -step * dir * 0.6 - 0.08;
      arms[i].rotation.z = drink && i === 1 ? -0.48 : dir * -0.1;
    }
    reach.visible = !!handTarget && pet > 0;
    arms[0].visible = !reach.visible;
    if (handTarget && reach.visible) stroke(handTarget, pet);
    cup.rotation.x = -arms[1].rotation.x;
    cup.rotation.z = -arms[1].rotation.z;
  }
  return { actor, head, animate };
}

export function kitten(scene: T.Scene, k: Kit) {
  const { group, ball, ring, cyl, shade, rod } = k;
  const bed = group(scene, 2.84, 0.055, 1.87);
  shade(bed, 0, 0, 1.25, 0.88, 0.002);
  ball(bed, "#b45b40", 0, 0.11, 0, 0.754, 0.19, 0.594);
  ball(bed, "#f0b479", 0, 0.166, 0, 0.68, 0.164, 0.53);

  const fur = "#e7852d",
    stripe = "#b9521d";
  const cat = group(scene, 1.56, 0.055, 1.42);
  const shadow = group(scene);
  shade(shadow, 0, 0, 1.07, 0.73, 0.005);
  const torso = group(cat);
  const body = ball(torso, fur, 0, 0, 0, 0.293, 0.279, 0.466);
  ball(torso, cream, 0, -0.023, 0.283, 0.222, 0.229, 0.16);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      ball(
        torso,
        stripe,
        0.237 * s,
        0.119,
        j * 0.136 - 0.18,
        0.034,
        0.103,
        0.039,
      ).rotation.z = s * 0.47;
  }
  const head = group(torso, 0, 0.19, 0.343);
  ball(head, fur, 0, 0, 0, 0.32, 0.28, 0.272);
  const eyes = group(head),
    lids = group(head);
  for (const s of [-1, 1]) {
    for (const [color, z, size] of [
      [fur, 0, 0.135],
      ["#ffb19a", 0.065, 0.077],
    ] as const)
      cyl(head, color, s * 0.19, 0.226, z, 0.006, size * 1.9, size).rotation.z =
        -s * 0.32;
    ball(head, cream, s * 0.065, -0.08, 0.243, 0.082, 0.062, 0.038);
    ball(eyes, ink, s * 0.127, 0.006, 0.25, 0.039, 0.056, 0.024);
    ball(eyes, "#fffaf1", s * 0.127 + 0.008, 0.026, 0.271, 0.012);
    rod(lids, ink, [s * 0.088, 0, 0.264], [s * 0.167, 0.025, 0.229], 0.015);
  }
  ball(head, "#713826", 0, -0.055, 0.282, 0.035, 0.022, 0.024);
  for (let j = -1; j <= 1; j++) {
    ball(head, stripe, j * 0.082, 0.18, 0.182, 0.026, 0.088, 0.033);
    for (const side of [-1, 1])
      rod(
        head,
        cream,
        [side * 0.1, -0.09, 0.273],
        [side * 0.34, -0.08 + j * 0.042, 0.307],
        0.005,
      );
  }
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const leg = group(cat, side * 0.145, 0, end * 0.248);
      const shin = ball(leg, fur, 0, 0.213, 0, 0.091, 0.19, 0.095);
      const paw = ball(leg, cream, 0, 0.065, 0.046, 0.096, 0.073, 0.119);
      return { leg, shin, paw, side, end };
    }),
  );
  const tail = Array.from({ length: 12 }, (_, i) =>
    ball(
      torso,
      i > 9 ? cream : i % 4 === 1 ? stripe : fur,
      0,
      0,
      0,
      0.074 - i * 0.0016,
    ),
  );

  // The toy rolls about the axis perpendicular to its travel.
  const toy = group(scene, 0.88, 0.21, 1.85);
  const toyShadow = group(scene);
  shade(toyShadow, 0, 0, 0.47, 0.4, 0.005);
  ball(toy, "#087c86", 0, 0, 0, 0.155);
  ring(toy, "#ffdea0", 0, 0, 0, 0.15, 0.014);
  ring(toy, "#ffdea0", 0, 0, 0, 0.15, 0.014).rotation.y = pi / 2;
  const target = toy.position.clone(),
    dir = new T.Vector3(),
    axis = new T.Vector3();
  const sites = [
    [0.15, 0.12],
    [2.32, -0.46],
    [-0.82, 1.84],
    [1.72, 0.55],
    [0.48, 1.84],
    [2.38, 0.35],
    [-0.88, -0.47],
  ];
  let index = 0,
    speed = 0,
    vertical = 0,
    clock = 0,
    wait = 0,
    stride = 0,
    sleep = 0,
    swat = 0,
    first = true;
  const distance = (a: T.Vector3, b: T.Vector3) =>
    Math.hypot(a.x - b.x, a.z - b.z);
  function toss(player: T.Vector3, thrown = true) {
    for (let i = 0; i < sites.length; i++) {
      const [x, z] = sites[index++ % sites.length];
      target.set(x, 0.21, z);
      if (
        distance(target, player) > 1.05 &&
        distance(target, toy.position) > 1.35 &&
        distance(target, cat.position) > 1
      )
        break;
    }
    dir.subVectors(target, toy.position).setY(0).normalize();
    axis.set(dir.z, 0, -dir.x);
    speed = thrown ? 4.7 : 3.15;
    vertical = thrown ? 2.98 : 1.12;
    wait = thrown ? 0.24 : 0.36;
    swat = 0;
  }
  function animate(
    dt: number,
    night: boolean,
    pet: number,
    player: T.Vector3,
    reduced: boolean,
    waiting = false,
  ) {
    const p = cat.position,
      b = toy.position;
    if (first) {
      if (night) {
        p.copy(bed.position);
        sleep = 1;
        cat.rotation.y = -1.19;
      }
      first = false;
    }
    // Bedtime ends play, but a moving ball still rolls to a stop.
    if (night) wait = swat = 0;
    let running = false;
    const steps = Math.max(1, Math.ceil(dt * 60)),
      step = dt / steps;
    for (let i = 0; i < steps; i++) {
      clock += step;
      wait = Math.max(0, wait - step);
      if (speed > 0) {
        const left = distance(b, target);
        const move = Math.min(left, speed * step);
        b.addScaledVector(dir, move);
        toy.rotateOnWorldAxis(axis, move / 0.155);
        speed = left <= move ? 0 : speed * (1 - move / (2 * left));
      }
      if (vertical || b.y > 0.21) {
        vertical -= 10 * step;
        b.y += vertical * step;
        if (b.y <= 0.21) {
          b.y = 0.21;
          vertical = vertical < -0.48 ? -vertical * 0.4 : 0;
        }
      }
      const goal = night ? bed.position : b;
      const d = distance(p, goal);
      const resting = night && d < 0.015;
      sleep = T.MathUtils.damp(sleep, resting ? 1 : 0, 6, step);
      const yaw = resting ? -1.19 : Math.atan2(goal.x - p.x, goal.z - p.z);
      const turn = waiting ? 0 : yaw - cat.rotation.y;
      cat.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-11 * step));
      if (waiting) {
        running = false;
        swat = 0;
        continue;
      }
      running = !resting && !wait && d > (night ? 0.015 : 0.695);
      if (running) {
        const move = Math.min(
          d - (night ? 0 : 0.69),
          step * (night ? 1.86 : 2.35),
        );
        p.x += ((goal.x - p.x) * move) / d;
        p.z += ((goal.z - p.z) * move) / d;
        stride += move * 9;
      } else if (!night && !speed && !wait && d < 0.74 && !reduced) {
        swat += step;
        if (swat > 1.76) toss(player, false);
      }
      // Give the ball room if it rolls under her chin.
      if (!night && !speed && d < 0.59) {
        p.x -= Math.sin(yaw) * step;
        p.z -= Math.cos(yaw) * step;
      }
      // Keep the two characters apart when their paths cross.
      if (!night && distance(p, bed.position) > 0.86) {
        const gap = distance(p, player);
        if (gap < 0.66 && gap > 0.001) {
          p.x += ((p.x - player.x) * (0.66 - gap)) / gap;
          p.z += ((p.z - player.z) * (0.66 - gap)) / gap;
          if (distance(b, player) < 1.1 && !speed) toss(player);
        }
      }
    }
    const t = reduced ? 0 : clock;
    const lift =
      1 - T.MathUtils.smoothstep(distance(p, bed.position), 0.12, 0.79);
    p.y = 0.055 + lift * 0.282;
    const tap = T.MathUtils.smoothstep(swat, 1.47, 1.75);
    const bounce = running && !reduced ? 0.043 * Math.abs(Math.sin(stride)) : 0;
    const breath = Math.sin(t * 3);
    torso.position.y = 0.397 - 0.204 * sleep + bounce - 0.073 * tap;
    body.scale.y = 0.279 + 0.012 * breath;
    head.position.y = 0.19 - 0.154 * sleep + pet * 0.105 + 0.012 * breath;
    const glance =
      !running && !night && !reduced && !pet
        ? Math.sin(Math.min(1, swat / 1.44) * pi)
        : 0;
    head.rotation.y =
      sleep * 0.88 + pet * 0.23 * Math.sin(t * 5) + glance * 0.36;
    head.rotation.x = T.MathUtils.lerp(
      night ? 0.06 : 0.32 + tap * 0.24 - glance * 0.32,
      -0.22,
      pet,
    );
    head.rotation.z = pet * 0.18 * Math.sin(t * 6);
    eyes.visible = sleep < 0.6 && pet < 0.82 && t % 4.2 < 4.05;
    lids.visible = !eyes.visible;
    for (const { leg, shin, paw, side, end } of legs) {
      const swing = running && !reduced ? Math.sin(stride) * side * end : 0;
      const reach = side === 1 && end === 1 ? tap : 0;
      leg.position.z = end * 0.248 + swing * 0.119 + reach * 0.254;
      leg.position.y = Math.max(0, swing) * 0.11 + reach * 0.073;
      shin.scale.y = 0.19 - 0.11 * sleep;
      shin.position.y = 0.213 - 0.12 * sleep;
      paw.position.z = 0.046 + end * sleep * 0.033;
    }
    let x = 0,
      y = 0.01,
      z = -0.324;
    for (const [i, link] of tail.entries()) {
      const angle = i * 0.21;
      x +=
        0.067 * sleep * Math.sin(angle) +
        0.019 * (1 - sleep) * Math.sin(t * 3 + i * 0.21);
      y += 0.064 * (1 - sleep) * Math.sin(angle);
      z -=
        0.065 *
        (sleep * Math.cos(angle) + (1 - sleep) * Math.cos(angle * 0.82));
      link.position.set(x, y, z);
    }
    shadow.position.set(p.x, 0.056, p.z);
    shadow.visible = lift < 0.5;
    toyShadow.position.set(b.x, 0.057, b.z);
    toyShadow.scale.setScalar(0.21 / b.y);
    return running || speed > 0;
  }
  return { cat, head, bed, toy, toss, animate };
}

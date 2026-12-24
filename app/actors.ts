import * as T from "three";
import { type Kit, cream, ink, pi } from "./kit";
import { spots } from "./plan";

// Clothing outlines as rows of height, half width, half depth and forward offset.
type Outline = [number, number, number, number?][];
const torso: Outline = [
    [0.555, 0.273, 0.19],
    [0.62, 0.264, 0.183],
    [0.76, 0.241, 0.166],
    [0.88, 0.262, 0.18, 0.006],
    [0.98, 0.287, 0.192, 0.01],
    [1.05, 0.291, 0.183, 0.005],
    [1.105, 0.268, 0.16],
    [1.145, 0.21, 0.138, 0],
    [1.17, 0.14, 0.118, 0.004],
    [1.186, 0.11, 0.112, 0.008],
  ],
  hem: Outline = [
    [0.55, 0.269, 0.186],
    [0.552, 0.277, 0.194],
    [0.574, 0.275, 0.192],
    [0.576, 0.267, 0.184],
  ],
  collar: Outline = [
    [1.17, 0.12, 0.118, 0.008],
    [1.182, 0.124, 0.125, 0.008],
    [1.2, 0.115, 0.118, 0.008],
    [1.204, 0.107, 0.11, 0.008],
    [1.19, 0.1, 0.104, 0.008],
  ],
  sleeve: Outline = [
    [-0.205, 0.093, 0.1],
    [-0.13, 0.098, 0.108],
    [-0.02, 0.1, 0.116],
    [0.04, 0.086, 0.106],
    [0.075, 0.052, 0.068],
    [0.087, 0.001, 0.001],
  ],
  cuff: Outline = [
    [-0.2, 0.07, 0.076],
    [-0.212, 0.09, 0.097],
    [-0.21, 0.096, 0.103],
    [-0.19, 0.096, 0.103],
    [-0.188, 0.09, 0.097],
  ],
  bare: Outline = [
    [-0.265, 0.064, 0.066],
    [-0.21, 0.07, 0.073],
    [-0.15, 0.077, 0.082],
  ],
  forearm: Outline = [
    [-0.25, 0.044, 0.046],
    [-0.19, 0.049, 0.052],
    [-0.09, 0.064, 0.067],
    [0, 0.064, 0.066],
  ],
  seat: Outline = [
    [0.455, 0.001, 0.001],
    [0.47, 0.17, 0.12],
    [0.51, 0.248, 0.164],
    [0.58, 0.252, 0.168],
    [0.64, 0.235, 0.155],
  ],
  trouser: Outline = [
    [-0.395, 0.121, 0.138],
    [-0.24, 0.123, 0.143],
    [-0.07, 0.112, 0.138],
    [0.01, 0.092, 0.12],
    [0.04, 0.06, 0.08],
  ],
  turnup: Outline = [
    [-0.39, 0.098, 0.113],
    [-0.402, 0.119, 0.136],
    [-0.398, 0.124, 0.141],
    [-0.372, 0.123, 0.141],
    [-0.37, 0.118, 0.136],
  ],
  thigh: Outline = [
    [-0.5, 0.066, 0.07],
    [-0.41, 0.075, 0.08],
    [-0.3, 0.083, 0.091],
  ],
  calf: Outline = [
    [-0.41, 0.044, 0.048],
    [-0.3, 0.054, 0.06, -0.006],
    [-0.15, 0.071, 0.08, -0.014],
    [0, 0.066, 0.07],
  ],
  sock: Outline = [
    [-0.385, 0.055, 0.06, -0.004],
    [-0.285, 0.064, 0.071, -0.008],
    [-0.281, 0.059, 0.066, -0.008],
  ];
// Hip to knee, knee to floor, and the hip height those add up to.
const upperLeg = 0.5,
  lowerLeg = 0.56,
  hipLine = 0.614,
  stand = upperLeg + lowerLeg - hipLine - 0.012,
  ankle = 0.06;
const upperArm = 0.26,
  foreArm = 0.27;
// One foot's share of the walk: the ground it covers while planted, and for how
// much of the cycle. Together they fix the distance walked per cycle.
const pace = 0.9,
  planted = 0.56;
/** The cat, her bed and her ball were modelled larger than life. */
const catSize = 0.6;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export type Pose = {
  t: number;
  dt: number;
  /** Distance walked this frame. */
  travel: number;
  desk: boolean;
  /** How far he has settled into the armchair, 0 to 1. */
  sit: number;
  /** How far his legs are up on the leg rest, 0 to 1. */
  rest: number;
  /** 0 standing, 1 down on his haunches. */
  crouch: number;
  drink: boolean;
  look: boolean;
  /** Places for each hand to hold, right then left, in body space. */
  hands: [T.Vector3?, T.Vector3?];
  /** Extra downward gaze and sideways lean. */
  gaze: number;
  tip: number;
};

export function developer(scene: T.Scene, k: Kit, models: T.Group) {
  const { group, ball, cyl, ring, loft, shade } = k;
  const actor = group(scene),
    hips = group(actor),
    // The upper body leans from the hips.
    spine = group(actor),
    body = group(spine, 0, -hipLine, 0);
  shade(actor, 0, 0, 0.83, 0.55, 0.065);
  const skin = "#d08c70",
    shirt = "#1b1c20",
    seam = "#121316",
    shorts = "#f3f1ec",
    crease = "#d9d5cd";
  // The portrait hangs from the chin, so nods pivot at the neck.
  const head = group(body, 0, 1.195, 0.02);
  // Scaling the joint keeps the headphones fitted to the portrait.
  head.scale.setScalar(0.62);
  const portrait = models.getObjectByName("Portrait")!;
  portrait.scale.setScalar(0.37);
  head.add(portrait);
  const legs: T.Group[] = [],
    shins: T.Group[] = [],
    feet: T.Group[] = [],
    arms: T.Group[] = [],
    elbows: T.Group[] = [];
  const sneaker = models.getObjectByName("Sneaker")!;
  loft(hips, shorts, seat);
  for (const s of [-1, 1]) {
    const arm = group(body, s * 0.284, 1.035, 0);
    loft(arm, shirt, sleeve);
    loft(arm, seam, cuff);
    loft(arm, skin, bare);
    const elbow = group(arm, 0, -upperArm, 0);
    ball(elbow, skin, 0, 0, 0, 0.064, 0.064, 0.066);
    loft(elbow, skin, forearm);
    ball(elbow, skin, 0, -foreArm - 0.012, 0.008, 0.054, 0.08, 0.066);
    ball(elbow, skin, -s * 0.04, -foreArm + 0.018, 0.04, 0.023, 0.046, 0.027);
    arms.push(arm);
    elbows.push(elbow);
    const leg = group(hips, s * 0.137, hipLine, 0);
    loft(leg, shorts, trouser);
    loft(leg, crease, turnup);
    loft(leg, skin, thigh);
    const shin = group(leg, 0, -upperLeg, 0);
    ball(shin, skin, 0, 0, 0.002, 0.067, 0.07, 0.073);
    loft(shin, skin, calf);
    loft(shin, shorts, sock);
    // The shoe turns at the ankle, a little above its sole.
    const foot = group(shin, 0, ankle - lowerLeg, 0.01);
    const shoe = sneaker.clone();
    shoe.position.set(0, -ankle, 0);
    foot.add(shoe);
    shins.push(shin);
    feet.push(foot);
    legs.push(leg);
  }
  loft(body, shirt, torso);
  loft(body, seam, hem);
  loft(body, seam, collar);
  const cup = group(body);
  cup.scale.setScalar(0.82);
  cyl(cup, "#ffbe58", 0, 0, 0, 0.093, 0.18, 0.075);
  cyl(cup, "#5b291c", 0, 0.091, 0, 0.077, 0.01);
  ring(cup, "#ffbe58", 0.09, 0.012, 0, 0.05, 0.015);

  const reach = new T.Vector3(),
    bend = new T.Vector3(),
    upper = new T.Vector3(),
    fore = new T.Vector3(),
    across = new T.Vector3(),
    basis = new T.Matrix4(),
    turned = new T.Quaternion(),
    swingTo = new T.Euler();
  /** Turn shoulder and elbow until the palm rests on a point in body space. */
  function hold(i: number, target: T.Vector3, rate: number) {
    const side = i ? 1 : -1;
    reach.subVectors(target, arms[i].position);
    const d = T.MathUtils.clamp(
      reach.length(),
      0.12,
      upperArm + foreArm - 0.004,
    );
    reach.normalize();
    // Elbows drop, and drift a little outwards and back.
    bend.set(side * 0.55, -1, -0.3);
    bend.addScaledVector(reach, -bend.dot(reach)).normalize();
    const along = (upperArm ** 2 + d ** 2 - foreArm ** 2) / (2 * d);
    upper
      .copy(reach)
      .multiplyScalar(along)
      .addScaledVector(
        bend,
        Math.sqrt(Math.max(0, upperArm ** 2 - along ** 2)),
      );
    fore.copy(reach).multiplyScalar(d).sub(upper).normalize();
    upper.normalize();
    const flex = Math.acos(T.MathUtils.clamp(upper.dot(fore), -1, 1));
    fore.addScaledVector(upper, -fore.dot(upper)).normalize();
    upper.negate();
    across.crossVectors(upper, fore);
    turned.setFromRotationMatrix(basis.makeBasis(across, upper, fore));
    arms[i].quaternion.slerp(turned, rate);
    elbows[i].rotation.x += (-flex - elbows[i].rotation.x) * rate;
  }
  /** Where a palm is now, in body space. */
  function palm(i: number, out: T.Vector3) {
    return out
      .set(0, -foreArm, 0)
      .applyQuaternion(elbows[i].quaternion)
      .add(upper.set(0, -upperArm, 0))
      .applyQuaternion(arms[i].quaternion)
      .add(arms[i].position);
  }
  // Bend hip and knee so the ankle lands on a point below the hip.
  function plant(i: number, below: number, forward: number, tilt: number) {
    const a = upperLeg,
      b = lowerLeg - ankle;
    const d = T.MathUtils.clamp(Math.hypot(below, forward), 0.2, a + b - 0.001);
    const hip =
      Math.atan2(-forward, below) -
      Math.acos((a * a + d * d - b * b) / (2 * a * d));
    const knee = pi - Math.acos((a * a + b * b - d * d) / (2 * a * b));
    legs[i].rotation.x = hip;
    shins[i].rotation.x = knee;
    feet[i].rotation.x = tilt - hip - knee;
  }
  let gait = 0,
    stride = 0,
    raise = 0,
    turn = 0,
    nod = 0,
    tip = 0;
  const grip = new T.Vector3();
  const { lerp, smoothstep, smootherstep, clamp } = T.MathUtils;
  function animate({
    t,
    dt,
    travel,
    desk,
    sit,
    rest,
    crouch,
    drink,
    look,
    hands,
    gaze,
    tip: aside,
  }: Pose) {
    // Steps follow the distance covered, so planted feet never slide.
    gait = (gait + (travel * planted) / pace) % 1;
    const speed = dt > 0 ? travel / dt : 0;
    if (dt > 0) stride += (clamp(speed / 1.5, 0, 1) - stride) * ease(9, dt);
    if (desk) stride = 0;
    raise += ((drink ? 1 : 0) - raise) * ease(7, dt);
    tip += (aside - tip) * ease(7, dt);
    const beat = Math.cos(gait * pi * 4);
    const upright = stand - stride * (0.07 + 0.026 * beat);
    // Sit at the desk, sink into the armchair, or crouch.
    hips.position.y = desk
      ? 0.116
      : lerp(lerp(upright, 0.145, sit), -0.19, crouch);
    const side = Math.sin((gait - planted / 2) * pi * 2 + pi / 2) * stride;
    // Lean forward on the way down into the chair, then settle back.
    const lean =
      0.55 * crouch +
      0.05 * stride +
      0.5 * Math.sin(pi * sit) * (1 - sit) -
      0.36 * smoothstep(sit, 0.5, 1);
    spine.position.y = hips.position.y + hipLine;
    spine.rotation.set(
      lean,
      Math.cos(gait * pi * 2) * stride * 0.1,
      side * 0.018 + tip,
    );
    turn += ((look ? -0.85 : Math.sin(t * 1.3) * 0.085) - turn) * ease(8, dt);
    nod +=
      ((look ? -0.19 : desk ? 0.12 : Math.sin(t * 2.5) * 0.037) + gaze - nod) *
      ease(6, dt);
    // The head stays level and forward while the shoulders swing.
    head.rotation.y = turn - spine.rotation.y;
    head.rotation.x = nod - lean * (lean > 0 ? 0.45 : 0.8);
    head.rotation.z = -tip * 0.7;
    for (let i = 0; i < 2; i++) {
      const dir = i === 0 ? 1 : -1;
      const phase = (gait + i / 2) % 1;
      let forward: number, lift: number, tilt: number;
      if (phase < planted) {
        const u = phase / planted;
        forward = pace * (0.5 - u);
        // Land on the heel, then roll up onto the toes.
        tilt =
          -0.24 * (1 - smoothstep(u, 0, 0.22)) + 0.55 * smoothstep(u, 0.6, 1);
        lift = Math.sin(Math.abs(tilt)) * (tilt > 0 ? 0.19 : 0.09);
      } else {
        const u = (phase - planted) / (1 - planted);
        forward = pace * (smootherstep(u, 0, 1) - 0.5);
        tilt = 0.55 - 0.79 * smoothstep(u, 0, 0.85);
        lift =
          0.19 * Math.sin(0.55) * (1 - smoothstep(u, 0, 0.7)) +
          0.11 * Math.sin(pi * u) +
          0.09 * Math.sin(0.24) * smoothstep(u, 0.6, 1);
      }
      forward *= stride;
      lift *= stride;
      tilt *= stride;
      if (desk) forward = 0.42;
      // One foot goes back onto its toes in a crouch.
      const toes = i ? 0.7 * crouch : 0;
      tilt += toes;
      lift += 0.19 * Math.sin(toes);
      forward += crouch * (i ? -0.2 : 0.17) + sit * (i ? 0.44 : 0.53);
      // Heels lift over the edge of the leg rest before they stretch out.
      const over = smoothstep(rest, 0.25, 1);
      forward = lerp(forward, i ? 0.9 : 0.94, over);
      lift = lerp(lift, 0.55, smoothstep(rest, 0, 0.7));
      tilt = lerp(tilt, i ? -1.05 : -1.2, over);
      plant(i, spine.position.y - ankle - lift, forward, tilt);
      let target = hands[i];
      if (desk)
        // Fingers dance over the keyboard.
        target = grip.set(
          -dir * 0.16,
          1.13 + Math.max(0, Math.sin(t * 15 + i * 2)) * 0.03,
          0.4 + Math.sin(t * 9 + i) * 0.012,
        );
      else if (i === 1 && raise > 0.02 && !target)
        target = grip.set(
          lerp(0.31, 0.085, raise),
          lerp(0.56, 1.2, raise),
          0.06 + 0.33 * smoothstep(raise, 0, 0.8),
        );
      if (target) hold(i, target, ease(desk ? 24 : 15, dt));
      else {
        swingTo.set(
          Math.cos(phase * pi * 2) * stride * 0.5 - 0.02,
          0,
          -dir * 0.1,
        );
        turned.setFromEuler(swingTo);
        arms[i].quaternion.slerp(turned, ease(15, dt));
        const flex =
          -0.16 - stride * (0.3 + 0.2 * Math.cos(phase * pi * 2 + pi));
        elbows[i].rotation.x += (flex - elbows[i].rotation.x) * ease(15, dt);
      }
    }
    cup.visible = raise > 0.3 && !hands[1];
    palm(1, cup.position);
    cup.position.x -= 0.075;
    cup.position.y += 0.03;
    cup.rotation.x = -0.45 * smoothstep(raise, 0.75, 1);
  }
  return { actor, head, body, palm, animate };
}

export function kitten(scene: T.Scene, k: Kit, models: T.Group) {
  const { group, ball, ring, cyl, shade, rod } = k;
  const u = catSize;
  const bed = group(scene, spots.bed.x, 0.02, spots.bed.z);
  bed.scale.setScalar(0.7);
  shade(bed, 0, 0, 1.25, 0.88, 0.002);
  bed.add(models.getObjectByName("CatBed")!);

  const fur = "#e7852d",
    stripe = "#b9521d";
  const cat = group(scene, 1.56, 0.055, 1.42);
  cat.scale.setScalar(u);
  const shadow = group(scene);
  shadow.scale.setScalar(u);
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
  const radius = 0.155 * u,
    rest = 0.055 + radius;
  const toy = group(scene, 1.3, rest, 1.75);
  toy.scale.setScalar(u);
  const toyShadow = group(scene);
  shade(toyShadow, 0, 0, 0.47, 0.4, 0.005);
  ball(toy, "#087c86", 0, 0, 0, 0.155);
  ring(toy, "#ffdea0", 0, 0, 0, 0.15, 0.014);
  ring(toy, "#ffdea0", 0, 0, 0, 0.15, 0.014).rotation.y = pi / 2;
  const target = toy.position.clone(),
    dir = new T.Vector3(),
    axis = new T.Vector3();
  const sites = [
    [0.62, 0.42],
    [3.3, -0.2],
    [-0.6, 3.2],
    [1.72, 0.55],
    [1.9, 2.7],
    [2.38, 0.35],
    [0.75, -0.3],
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
      target.set(x, rest, z);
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
        toy.rotateOnWorldAxis(axis, move / radius);
        speed = left <= move ? 0 : speed * (1 - move / (2 * left));
      }
      if (vertical || b.y > rest) {
        vertical -= 10 * step;
        b.y += vertical * step;
        if (b.y <= rest) {
          b.y = rest;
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
      running = !resting && !wait && d > (night ? 0.015 : 0.695 * u);
      if (running) {
        const move = Math.min(
          d - (night ? 0 : 0.69 * u),
          step * (night ? 1.3 : 1.75),
        );
        p.x += ((goal.x - p.x) * move) / d;
        p.z += ((goal.z - p.z) * move) / d;
        stride += (move * 9) / u;
      } else if (!night && !speed && !wait && d < 0.74 * u && !reduced) {
        swat += step;
        if (swat > 1.76) toss(player, false);
      }
      // Give the ball room if it rolls under her chin.
      if (!night && !speed && d < 0.59 * u) {
        p.x -= Math.sin(yaw) * step;
        p.z -= Math.cos(yaw) * step;
      }
      // Keep the two characters apart when their paths cross.
      if (!night && distance(p, bed.position) > 0.6) {
        const gap = distance(p, player);
        if (gap < 0.5 && gap > 0.001) {
          p.x += ((p.x - player.x) * (0.5 - gap)) / gap;
          p.z += ((p.z - player.z) * (0.5 - gap)) / gap;
          if (distance(b, player) < 1.1 && !speed) toss(player);
        }
      }
    }
    const t = reduced ? 0 : clock;
    const lift =
      1 - T.MathUtils.smoothstep(distance(p, bed.position), 0.09, 0.52);
    p.y = 0.055 + lift * 0.2;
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
    toyShadow.scale.setScalar((u * rest) / b.y);
    return running || speed > 0;
  }
  return { cat, head, bed, toy, toss, animate };
}

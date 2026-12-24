import * as T from "three";
import { type Kit, pi } from "./kit";
import type { developer } from "./actors";
import { byChair, spots } from "./plan";

export const comforts = ["pipe", "book", "coffee"] as const;
export type Comfort = (typeof comforts)[number];
export const most = 5;
// Seconds that one log lasts.
const burn = 60;
const top = 0.775;

const noise = `
  float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4758.5453);}
  float value(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p){return value(p)*.55+value(p*2.1+7.)*.29+value(p*4.3+3.)*.16;}`;

/** The hearth, and the pipe, book and coffee on the table beside the armchair. */
export function fireside(
  scene: T.Scene,
  k: Kit,
  models: T.Group,
  mart: ReturnType<typeof developer>,
) {
  const { group, mesh, ball, cyl, ring } = k;
  const { clamp, smoothstep, damp } = T.MathUtils;
  const { body, palm } = mart;

  // ---------------------------------------------------------------- the fire
  const hearth = group(
    scene,
    spots.fireplace.x,
    0.17,
    spots.fireplace.z + 0.09,
  );
  const timber = models.getObjectByName("Log")!;
  const logs = [
    [0, 0.145, -0.045, 0.05, 0],
    [0, 0.145, 0.115, -0.06, 0],
    [0.02, 0.255, 0.035, 0.2, 0.03],
    [-0.13, 0.27, 0.16, -0.5, 0.2],
    [0.12, 0.345, 0.06, -0.16, -0.05],
  ].map(([x, y, z, yaw, roll]) => {
    const log = timber.clone();
    log.position.set(x, y, z);
    log.rotation.set(0, yaw, roll);
    hearth.add(log);
    // Each log chars on its own as it is used up.
    const skins: { m: T.MeshStandardMaterial; fresh: T.Color }[] = [];
    log.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.material = o.material.clone();
      skins.push({ m: o.material, fresh: o.material.color.clone() });
    });
    return { log, skins, y };
  });
  const char = new T.Color("#17110f");
  // What is left of old wood lies among the coals.
  const stubs = [-0.2, 0.19].map((x, i) => {
    const stub = timber.clone();
    stub.scale.set(0.42, 0.5, 0.5);
    stub.position.set(x, 0.06, 0.07 - i * 0.05);
    stub.rotation.y = 0.5 - i * 1.1;
    stub.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = o.material.clone();
        o.material.color.copy(char);
      }
    });
    hearth.add(stub);
    return stub;
  });
  const fleck = new T.MeshBasicMaterial({
    color: new T.Color("#ffa24a").multiplyScalar(2.4),
  });
  const sparks = Array.from({ length: 26 }, () => {
    const spark = ball(hearth, fleck, 0, 0, 0, 0.0085, 0.0085, 0.0085, true);
    spark.castShadow = spark.receiveShadow = spark.visible = false;
    return { spark, size: spark.scale.x, v: new T.Vector3(), age: 9, life: 1 };
  });
  let nextSpark = 0;
  function crackle(count: number, force: number) {
    for (let i = 0; i < count; i++) {
      const s = sparks[nextSpark++ % sparks.length];
      s.spark.position.set((Math.random() - 0.5) * 0.5, 0.2, 0.1);
      s.v.set(
        (Math.random() - 0.5) * 0.7 * force,
        (0.55 + Math.random() * 0.8) * force,
        Math.random() * 0.25 * force,
      );
      s.age = 0;
      s.life = 0.5 + Math.random() * 0.7;
    }
  }
  const armful = timber.clone();
  armful.visible = false;
  body.add(armful);
  const flames = [-0.03, 0.09, 0.2].map((z, i) => {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        t: { value: 0 },
        heat: { value: 0 },
        seed: { value: i * 17.3 + 2 },
      },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float t,heat,seed;${noise}
      void main(){
        // A failing fire draws in towards its last log.
        float x=(v.x-.5)*2./(.42+.58*smoothstep(.1,.8,heat)),y=v.y;
        float sway=(fbm(vec2(x*1.4+seed,y*1.5-t*.9))-.5)*y*1.1;
        float tongues=fbm(vec2((x+sway)*3.4+seed,t*.55+seed));
        float curl=fbm(vec2((x+sway)*3.6+seed,y*2.6-t*1.9));
        float tall=heat*(.30+1.15*tongues)*max(0.,1.-pow(abs(x),2.6));
        float edge=tall-y+(curl-.5)*.42*heat;
        float a=smoothstep(0.,.09,edge)*smoothstep(0.,.05,y+.02)*smoothstep(.0,.12,heat);
        float core=smoothstep(.10,.50,edge);
        vec3 c=mix(vec3(1.25,.16,.015),vec3(1.7,.62,.07),smoothstep(.03,.24,edge));
        c=mix(c,vec3(2.1,1.45,.55),core);
        c*=mix(vec3(.8,.62,.6),vec3(1.),smoothstep(.12,.55,heat));
        gl_FragColor=vec4(c,a*.86);
      }`,
    });
    const flame = mesh(
      hearth,
      new T.PlaneGeometry(0.92 - i * 0.1, 0.58),
      material,
      0,
      0.36,
      z,
    );
    flame.castShadow = flame.receiveShadow = false;
    flame.renderOrder = 2 + i;
    return material;
  });
  const coals = new T.MeshBasicMaterial({ color: "#3a1a10" });
  for (let i = 0; i < 22; i++) {
    const coal = ball(
      hearth,
      coals,
      (k.rand() - 0.5) * 0.72,
      0.03,
      (k.rand() - 0.5) * 0.3 + 0.05,
      0.035 + k.rand() * 0.028,
      0.024,
      0.034,
      true,
    );
    coal.castShadow = false;
  }
  const glow = new T.PointLight("#ff8a3d", 0, 6.5, 1.7);
  glow.position.set(spots.fireplace.x, 0.66, spots.fireplace.z + 0.98);
  scene.add(glow);
  let fuel = 3,
    lit = true,
    heat = 0.9,
    // The coals outlast the flames.
    warmth = 1,
    wisp = 0,
    pop = 2;

  // --------------------------------------------------------------- the table
  const slots: Record<Comfort, [number, number, number]> = {
    pipe: [0.73, 0.28, 0.035],
    coffee: [0.7, 0.03, 0.078],
    book: [0.99, 0.1, 0.03],
  };
  const pipe = models.getObjectByName("Pipe")!;
  pipe.scale.setScalar(1.3);
  const ember = new T.MeshBasicMaterial({ color: "#2a160c" });
  pipe.traverse((o) => {
    if (o instanceof T.Mesh && o.material.name === "Tobacco")
      o.material = ember;
  });
  const mug = new T.Group();
  cyl(mug, "#2f6a66", 0, 0, 0, 0.066, 0.15, 0.054);
  cyl(mug, "#4a2616", 0, 0.074, 0, 0.055, 0.006);
  ring(mug, "#2f6a66", -0.076, 0.004, 0, 0.038, 0.011);
  const book = new T.Group();
  const spread = models.getObjectByName("OpenBook")!;
  const closed = new T.Group();
  k.box(closed, "#3f6f6b", 0, 0, 0, 0.2, 0.05, 0.275, 0.008);
  k.box(closed, "#f3e7d2", 0.006, 0, 0, 0.196, 0.034, 0.262);
  // One page turns about the spine.
  const page = group(spread);
  mesh(
    page,
    new T.PlaneGeometry(0.17, 0.25),
    "#f3e7d2",
    0.087,
    0,
    0,
  ).rotation.x = -pi / 2;
  const back = mesh(
    page,
    new T.PlaneGeometry(0.17, 0.25),
    "#f3e7d2",
    0.087,
    0,
    0,
  );
  back.rotation.x = pi / 2;
  page.position.y = 0.03;
  book.add(spread, closed);
  const things: Record<Comfort, T.Object3D> = { pipe, book, coffee: mug };
  const home = Object.fromEntries(
    comforts.map((name) => {
      const [right, ahead, height] = slots[name];
      const { x, z } = byChair(right, ahead);
      const flat = new T.Euler(0, name === "book" ? 1.2 : 0.4, 0);
      return [
        name,
        {
          at: new T.Vector3(x, top + height, z),
          turn: new T.Quaternion().setFromEuler(flat),
        },
      ];
    }),
  ) as Record<Comfort, { at: T.Vector3; turn: T.Quaternion }>;
  function putBack(name: Comfort) {
    scene.add(things[name]);
    things[name].position.copy(home[name].at);
    things[name].quaternion.copy(home[name].turn);
  }
  comforts.forEach(putBack);

  // --------------------------------------------------------- smoke and steam
  const puffShape = new T.PlaneGeometry();
  const puffs = Array.from({ length: 40 }, () => {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { fade: { value: 0 }, hollow: { value: 0 } },
      vertexShader: `varying vec2 v;void main(){v=uv-.5;
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        c.xy+=position.xy*length(modelMatrix[0].xyz);c.z+=.1;
        gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec2 v;uniform float fade,hollow;
        void main(){
          float d=length(v)*2.;
          float soft=pow(max(0.,1.-d),1.4);
          float ringed=exp(-pow((d-.68)/.15,2.))*1.35;
          gl_FragColor=vec4(vec3(.66,.67,.73),mix(soft,ringed,hollow)*fade);
        }`,
    });
    const puff = mesh(scene, puffShape, material, 0, 0, 0);
    puff.castShadow = puff.receiveShadow = false;
    puff.visible = false;
    puff.frustumCulled = false;
    puff.renderOrder = 8;
    return {
      puff,
      material,
      age: 9,
      life: 1,
      from: 0.05,
      to: 0.2,
      strength: 0.4,
      drift: new T.Vector3(),
    };
  });
  let next = 0;
  function breathe(
    at: T.Vector3,
    drift: [number, number, number],
    life: number,
    from: number,
    to: number,
    strength: number,
    hollow = false,
  ) {
    const p = puffs[next++ % puffs.length];
    p.puff.position.copy(at);
    p.drift.set(...drift);
    Object.assign(p, { age: 0, life, from, to, strength });
    p.material.uniforms.hollow.value = hollow ? 1 : 0;
  }

  // -------------------------------------------------------- using the things
  const swap = 0.75;
  let held: Comfort | null = null,
    want: Comfort | null = null,
    clock = 0,
    spill = 0,
    blown = false,
    carrying = false;
  const right = new T.Vector3(),
    left = new T.Vector3(),
    spot = new T.Vector3(),
    aim = new T.Vector3(),
    at = new T.Vector3(),
    turn = new T.Quaternion(),
    twist = new T.Quaternion(),
    euler = new T.Euler();
  // Fixed points in body space.
  const lips = new T.Vector3(-0.02, 1.285, 0.262),
    stem = new T.Vector3(0, 0.062, -0.27),
    draw = new T.Vector3(-0.115, 1.19, 0.485),
    level = new T.Quaternion().setFromUnitVectors(
      stem.clone().normalize(),
      lips.clone().sub(draw).normalize(),
    );
  const beyond = draw.clone().sub(lips).normalize();
  type Use = { hands: [T.Vector3?, T.Vector3?]; gaze: number; tip: number };
  const use: Use = { hands: [], gaze: 0, tip: 0 };

  function update(
    dt: number,
    t: number,
    night: boolean,
    sit: number,
    still: boolean,
  ): Use {
    // Logs burn down one at a time, and the last becomes embers.
    if (lit) {
      fuel = Math.max(0, fuel - dt / burn);
      if (!fuel) lit = false;
    }
    warmth = damp(warmth, lit ? 1 : 0, lit ? 1.5 : 0.11, dt);
    // Flames shrink with the wood, then gutter and flare over the last of it.
    const dying = lit ? 1 - smoothstep(fuel, 0.15, 0.95) : 0;
    const gutter = still
      ? 1
      : 1 - dying * (0.24 + 0.3 * Math.sin(t * 2.3) * Math.sin(t * 5.1 + 1));
    const strength = lit
      ? (0.2 + 0.8 * (1 - Math.exp(-fuel * 1.05))) * gutter
      : 0;
    heat = damp(heat, strength, strength > heat ? 2.4 : 1.5, dt);
    const flicker = still
      ? 1
      : 0.9 + 0.07 * Math.sin(t * 11) + 0.06 * Math.sin(t * 17.3 + 1);
    // Embers breathe slowly as they cool.
    const breath = still ? 1 : 0.82 + 0.18 * Math.sin(t * 1.7);
    const embers = warmth * breath;
    logs.forEach(({ log, skins, y }, i) => {
      const left = clamp(fuel - i, 0, 1),
        spent = 1 - left;
      log.visible = left > 0;
      // The last of a log crumbles into the coals.
      const crumble = smoothstep(left, 0, 0.14);
      const girth = (0.5 + 0.5 * left) * (0.25 + 0.75 * crumble);
      log.scale.set(1.25 * (0.6 + 0.4 * crumble), girth, girth);
      log.position.y = y * (0.45 + 0.55 * crumble);
      const glowing = smoothstep(spent, 0.2, 0.75) * embers;
      for (const { m, fresh } of skins) {
        m.color.copy(fresh).lerp(char, smoothstep(spent, 0, 0.55) * 0.94);
        m.emissive.setRGB(0.55 * glowing, 0.11 * glowing, 0.012 * glowing);
      }
    });
    for (const stub of stubs) stub.visible = fuel < 2.6;
    glow.intensity = (heat * flicker + 0.13 * embers) * (night ? 13 : 6.5);
    glow.position.x =
      spots.fireplace.x + (still ? 0 : 0.03 * Math.sin(t * 7.1));
    for (const { uniforms } of flames) {
      uniforms.t.value = t;
      uniforms.heat.value = heat;
    }
    // From white-hot, through dull red, to grey ash.
    const hot = Math.max(heat * flicker, 0.5 * embers),
      ash = 1 - smoothstep(warmth, 0.05, 0.6);
    coals.color.setRGB(
      0.05 + 1.7 * hot + 0.13 * ash,
      0.02 + 0.36 * hot * hot + 0.14 * ash,
      0.012 + 0.03 * heat + 0.14 * ash,
    );
    if (!still && dt > 0) {
      pop -= dt;
      if (pop < 0 && heat > 0.15) {
        pop = 0.7 + Math.random() * 2.4;
        crackle(1 + Math.floor(Math.random() * 3), 0.9);
      }
      // Smoke curls off a failing fire until the coals are cold.
      wisp -= dt;
      const smoulder = lit ? dying * 0.55 : smoothstep(warmth, 0.12, 0.5);
      if (wisp < 0 && smoulder > 0.05) {
        wisp = 0.42;
        at.set((Math.random() - 0.5) * 0.3, 0.24, 0.2);
        hearth.localToWorld(at);
        breathe(at, [0.03, 0.27, 0.07], 3, 0.09, 0.46, 0.62 * smoulder);
      }
    }
    for (const s of sparks) {
      s.age += dt;
      s.spark.visible = s.age < s.life;
      if (!s.spark.visible) continue;
      s.v.y -= dt * 0.9;
      s.spark.position.addScaledVector(s.v, dt);
      s.spark.scale.setScalar(s.size * (1 - s.age / s.life));
    }

    use.hands = [];
    use.gaze = use.tip = 0;
    clock += dt;
    spill -= dt;
    const seated = sit > 0.97;
    if (!seated && sit > 0.5 && !held) {
      // Take the armrests on the way in and out.
      use.hands = [right.set(-0.43, 0.63, 0.14), left.set(0.43, 0.63, 0.14)];
    }
    if (carrying) {
      use.hands = [right.set(-0.17, 0.78, 0.33), left.set(0.17, 0.78, 0.33)];
      palm(0, at).add(palm(1, aim)).multiplyScalar(0.5);
      armful.position.copy(at).y += 0.05;
    }
    armful.visible = carrying;
    if (seated) {
      use.hands = [right.set(-0.45, 0.63, 0.11), left.set(0.45, 0.63, 0.11)];
      const moving = held !== want ? (held ?? want) : null;
      if (moving) {
        // Reach across to the table, then trade what is in the hand.
        body.worldToLocal(spot.copy(home[moving].at));
        const u = smoothstep(clock, 0, swap);
        use.hands[0] = right.copy(spot).setY(spot.y + 0.08 + 0.1 * (1 - u));
        use.tip = 0.3 * Math.min(1, u * 1.4);
        use.gaze = 0.1;
        if (held === moving && moving !== "book") carry(moving, 1);
        if (clock > swap) {
          if (held) {
            putBack(held);
            held = null;
          } else {
            held = want;
            body.attach(things[held!]);
          }
          clock = 0;
          blown = false;
        }
      } else if (held === "pipe") {
        const beat = still ? 3 : clock % 7.5;
        const up = smoothstep(beat, 0.2, 1.2) * (1 - smoothstep(beat, 3, 3.9));
        use.hands[0] = right.set(-0.27, 0.95, 0.4).lerp(aim.copy(draw), up);
        const pull =
          smoothstep(beat, 1.3, 1.8) * (1 - smoothstep(beat, 2.6, 3.1));
        ember.color.setRGB(0.12 + 2.2 * pull, 0.05 + 0.5 * pull, 0.03);
        carry("pipe", 1 - Math.exp(-dt * 12));
        if (beat < 4) blown = false;
        // He leans back and blows a ring, then lets the rest drift out.
        use.gaze = beat > 4 && beat < 6 ? -0.14 : 0;
        if (!still && beat > 4.3 && beat < 5.6) {
          body.localToWorld(at.copy(lips));
          body.getWorldQuaternion(turn);
          aim.set(0, 0, 1).applyQuaternion(turn);
          if (!blown) {
            blown = true;
            breathe(
              at,
              [aim.x * 0.32, 0.17, aim.z * 0.32],
              3.6,
              0.1,
              0.5,
              0.95,
              true,
            );
            spill = 0.45;
          } else if (spill < 0) {
            spill = 0.17;
            breathe(at, [aim.x * 0.2, 0.2, aim.z * 0.2], 2.6, 0.08, 0.42, 0.62);
          }
        } else if (!still && spill < 0) {
          spill = 0.5;
          pipe.localToWorld(at.set(0, 0.06, 0.05));
          breathe(at, [0.015, 0.17, 0], 2.2, 0.04, 0.17, 0.5);
        }
      } else if (held === "coffee") {
        const beat = still ? 0 : clock % 6.5;
        const up =
          smoothstep(beat, 0.8, 1.9) * (1 - smoothstep(beat, 3.4, 4.4));
        use.hands[0] = right
          .set(-0.24, 0.93, 0.38)
          .lerp(aim.set(-0.085, 1.205, 0.36), up);
        use.gaze = -0.06 * up;
        carry("coffee", 1 - Math.exp(-dt * 14), up);
        if (!still && spill < 0) {
          spill = 0.42;
          mug.localToWorld(at.set(0, 0.1, 0));
          breathe(at, [0.01, 0.16, 0], 1.7, 0.05, 0.16, 0.28);
        }
      } else if (held === "book") {
        use.hands = [
          right.set(-0.17, 0.955, 0.345),
          left.set(0.17, 0.955, 0.345),
        ];
        use.gaze = 0.3;
        carry("book", 1 - Math.exp(-dt * 8));
        const leaf = still ? 0 : smoothstep(clock % 5.5, 4.4, 5.3);
        page.visible = leaf > 0 && leaf < 1;
        page.rotation.z = 0.16 + leaf * (pi - 0.32);
      }
    }
    spread.visible = held === "book";
    closed.visible = !spread.visible;

    for (const p of puffs) {
      p.age += dt;
      const u = p.age / p.life;
      p.puff.visible = u < 1;
      if (u >= 1) continue;
      p.puff.position.addScaledVector(p.drift, dt * (1 - u * 0.45));
      p.puff.scale.setScalar(p.from + (p.to - p.from) * Math.sqrt(u));
      p.material.uniforms.fade.value =
        p.strength * smoothstep(u, 0, 0.12) * (1 - u) ** 1.2;
    }
    return use;
  }
  /** Keep the held thing in the hand, turned the way it is used. */
  function carry(name: Comfort, rate: number, up = 0) {
    palm(0, at);
    if (name === "pipe") {
      // Fingers hold the stem, just behind the bowl.
      at.addScaledVector(beyond, 0.08);
      at.y += 0.02;
      turn.copy(level);
    } else if (name === "coffee") {
      at.x += 0.075;
      at.y += 0.015;
      turn.setFromEuler(euler.set(0.28 - 0.75 * up, 0, 0));
    } else {
      at.add(palm(1, aim)).multiplyScalar(0.5);
      at.y += 0.03;
      at.z += 0.02;
      turn
        .setFromEuler(euler.set(-0.82, 0, 0))
        .multiply(twist.setFromEuler(euler.set(0, pi, 0)));
    }
    things[name].position.lerp(at, rate);
    things[name].quaternion.slerp(turn, rate);
  }
  return {
    update,
    get lit() {
      return lit;
    },
    get logs() {
      return Math.ceil(fuel);
    },
    get held() {
      return held;
    },
    get want() {
      return want;
    },
    get carrying() {
      return carrying;
    },
    /** Little wood is left, or none. */
    get low() {
      return fuel < 0.5;
    },
    light(on: boolean) {
      lit = on && fuel > 0;
    },
    addLog() {
      // New wood lands on the pile, and always brings the fire back.
      fuel = Math.min(most, fuel + 1);
      lit = true;
      carrying = false;
      crackle(20, 1.25);
    },
    carry(on: boolean) {
      carrying = on;
    },
    /** Pick something up, or put it back down when it is already in hand. */
    pick(name: Comfort | null) {
      const wish = name === want ? null : name;
      if (wish === want) return;
      // Carry on with a reach that is already under way.
      if (held === want) clock = 0;
      want = wish;
    },
    drop() {
      if (held) putBack(held);
      held = want = null;
      carrying = false;
    },
  };
}

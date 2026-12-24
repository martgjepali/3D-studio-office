import { display } from "./workspace";
import { studioLight } from "./lighting";
import * as T from "three";
import { workshop, pi } from "./kit";
import { buildRoom } from "./room";
import { developer, kitten } from "./actors";
import { type Comfort, fireside, most } from "./fireside";
import { atmosphere } from "./weather";
import { byChair, open as isOpen, plan, route, settle, spots } from "./plan";

import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Sizes on disk in KB. Compressed responses don't say how long they will be.
const files = {
  "/studio.glb": 131,
  "/avatar.glb": 435,
  "/interior.glb": 479,
  "/sneaker.glb": 67,
  "/chair.glb": 190,
};

export async function loadModels(progress: (done: number) => void) {
  const draco = new DRACOLoader().setDecoderPath("/draco/");
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const parts = new Map<string, number>();
  const total = Object.values(files).reduce((a, b) => a + b);
  const [{ scene }, ...extras] = await Promise.all(
    Object.entries(files).map(async ([url, size]) => {
      const update = (part: number) => {
        parts.set(url, Math.min(1, part) * size);
        progress([...parts.values()].reduce((a, b) => a + b) / total);
      };
      // The last tenth is unpacking it.
      const model = await loader.loadAsync(url, ({ loaded }) =>
        update(Math.min(0.9, loaded / 1000 / size)),
      );
      update(1);
      return model;
    }),
  );
  for (const extra of extras) scene.add(...extra.scene.children);
  draco.dispose();
  scene.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = o.receiveShadow = true;
      if (/Maple|Foliage/.test(o.material.name)) o.material.side = T.DoubleSide;
    }
  });
  return scene;
}

export type DeskState = "off" | "enter" | "active" | "exit";
export type Fireside = {
  seated: boolean;
  lit: boolean;
  /** Logs are left to light. */
  wood: boolean;
  /** The fire is dying or has burnt out. */
  low: boolean;
  using: Comfort | null;
};
type Events = {
  fireside: (state: Fireside) => void;
  music: () => void;
  computer: (state: DeskState) => void;
  open: (s: string) => void;
  hint: (s: string) => void;
};
export function start(
  canvas: HTMLCanvasElement,
  models: T.Group,
  events: Events,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const maxRatio = Math.min(window.devicePixelRatio, 1.65);
  renderer.setPixelRatio(maxRatio);
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let frameCost = 0,
    frames = 0,
    lastShadow = -1;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-6, 6, 5, -5, 0.1, 90);
  // Soft studio reflections for leather, steel and glazed ceramics.
  const pmrem = new T.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  const pass = studioLight(renderer, camera);
  const k = workshop();
  const { lighting, stool, phones, placeHeadphones } = buildRoom(
    scene,
    k,
    models,
  );
  const mart = developer(scene, k, models),
    cat = kitten(scene, k, models),
    fire = fireside(scene, k, models, mart);
  const { actor, head, body, animate } = mart;
  // Only the Blender materials reflect. The painted finishes keep their own light.
  const glossy = new Set<T.MeshStandardMaterial>();
  models.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
      glossy.add(o.material);
  });
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial)
      glossy.add(o.material);
  });
  for (const m of glossy) m.envMap = reflections.texture;
  const particles = atmosphere(scene, k);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const player = actor.position;
  player.set(-0.53, 0, 0.446);
  actor.rotation.y = 0.27;
  const { clamp } = T.MathUtils;
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), -0.05);
  let az = 0.68,
    pitch = 0.435,
    zoom = 1,
    w = 1,
    h = 1;
  const target = new T.Vector3(),
    offset = new T.Vector3();
  let desk = 0,
    entering = false,
    ready = false;
  const host = canvas.parentElement!;
  const frame = host.querySelector<HTMLElement>(".gameFrame")!;
  function frameCamera() {
    const blend = desk * desk * (3 - 2 * desk);
    const yaw = T.MathUtils.lerp(az, pi / 2, blend);
    const elevation = pitch * (1 - blend);
    offset.set(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    );
    target.set(
      T.MathUtils.lerp(plan.x, -3.414, blend),
      1.83 + 0.099 * blend,
      T.MathUtils.lerp(plan.z, 0.49, blend),
    );
    camera.position.copy(target).addScaledVector(offset, 26);
    camera.lookAt(target);
    // Fit the actual open corner, rather than reserving space for two missing walls.
    camera.updateMatrixWorld();
    const bounds = new T.Box3();
    for (const x of [plan.left, plan.right])
      for (const z of [plan.back, plan.front]) {
        for (const y of [-0.44, x > 0 && z > 0 ? 0 : 4.94])
          bounds.expandByPoint(
            new T.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse),
          );
      }
    const center = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const frameHeight = Math.max(1, frame.clientHeight);
    const centerY = frame.offsetTop + frameHeight / 2;
    const roomUnit =
      Math.max(size.x / (w * 0.965), size.y / (frameHeight * 0.966)) / zoom;
    const deskUnit = Math.max(3.06 / w, 1.15 / frameHeight);
    const unit = T.MathUtils.lerp(roomUnit, deskUnit, blend);
    center.multiplyScalar(1 - blend);
    // At eye level, clip the chair and any foreground geometry.
    camera.near = 0.1 + 24.75 * blend;
    if (desk === 1) {
      const style = host.style;
      style.setProperty("--glass-w", display.width / deskUnit + "px");
      style.setProperty("--glass-h", display.height / deskUnit + "px");
      style.setProperty("--glass-offset", display.halfGap / deskUnit + "px");
      style.setProperty("--glass-y", centerY + "px");
    }
    camera.left = center.x - w * 0.5 * unit;
    camera.right = center.x + w * 0.5 * unit;
    camera.top = center.y + centerY * unit;
    camera.bottom = camera.top - h * unit;
    camera.updateProjectionMatrix();
  }
  const resize = new ResizeObserver(() => {
    w = Math.max(1, canvas.clientWidth);
    h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    frameCamera();
    if (ready) pass.render(scene);
  });
  resize.observe(canvas);
  resize.observe(frame);
  frameCamera();
  const heartPath = new T.Shape();
  heartPath.moveTo(0, 0);
  heartPath.bezierCurveTo(-0.38, 0.24, -0.107, 0.37, 0, 0.235);
  heartPath.bezierCurveTo(0.107, 0.37, 0.38, 0.24, 0, 0);
  const heart = k.mesh(
    scene,
    new T.ExtrudeGeometry(heartPath, {
      depth: 0.04,
      bevelThickness: 0.013,
      bevelSize: 0.017,
      bevelSegments: 2,
    }),
    new T.MeshBasicMaterial({ color: "#ff5d66" }),
    2.6,
    1.12,
    1.95,
  );
  const cursor = k.ring(
    scene,
    new T.MeshBasicMaterial({ color: "#fff7bd" }),
    0,
    0.078,
    0,
    0.19,
    0.018,
  );
  cursor.rotation.x = pi / 2;
  cursor.visible = false;
  let time = 2,
    weather = 0,
    season = 2,
    elapsed = 0,
    last = 0,
    petTime = -1,
    lookUntil = 0,
    noticeUntil = 0,
    crouch = 0,
    sit = 0,
    lastMove = 0;
  let paused = false,
    typing = false,
    facing = 0.27,
    near = "",
    hover = "",
    previousHint = "";
  const keys = new Set<string>();
  const things: Record<string, string> = {
    pipe: "Smoke the pipe",
    book: "Read the book",
    coffee: "Drink the coffee",
  };
  const focus = new T.Vector3();
  let destination: T.Vector3 | null = null;
  // Turns still ahead once the current destination is reached.
  let path: T.Vector3[] = [];
  function go(to: T.Vector3) {
    path = route(player, to);
    destination = path.shift() ?? null;
  }
  // A job is a walk to a place, then an action halfway through a pose.
  type Job = {
    to: T.Vector3;
    yaw: number;
    time: number;
    crouch?: boolean;
    at?: T.Vector3;
    act: () => void;
  };
  let jobs: Job[] = [],
    jobTime = -1,
    seated = false;
  function begin(list: Job[]) {
    cancel();
    jobs = list;
    go(jobs[0].to);
  }
  function cancel() {
    jobs = [];
    jobTime = petTime = -1;
    path = [];
    destination = null;
    seated = false;
    fire.pick(null);
    fire.carry(false);
  }
  const seat = byChair(0, 0.1),
    // The leg rest is ahead, so he sits down from the open corner beside it.
    front = byChair(0.75, 0.75),
    enter = spots.chair.yaw - 0.86;
  const hearthSide = new T.Vector3(spots.fireplace.x + 0.12, 0, -1.72),
    rackSide = new T.Vector3(2.3, 0, -1.55);
  const flame = new T.Vector3(spots.fireplace.x, 0.42, -2.36),
    stack = new T.Vector3(spots.rack.x, 0.5, -2.12);
  const fetch = (): Job[] => [
    {
      to: rackSide,
      yaw: pi,
      time: 1.3,
      crouch: true,
      at: stack,
      act: () => fire.carry(true),
    },
    {
      to: hearthSide,
      yaw: pi,
      time: 1.4,
      crouch: true,
      act: () => fire.addLog(),
    },
  ];
  function tendFire() {
    const wasLit = fire.lit;
    const strike: Job = {
      to: hearthSide,
      yaw: pi,
      time: 1.7,
      crouch: true,
      at: flame,
      act: () => fire.light(!wasLit),
    };
    // A fresh log catches by itself.
    begin(fire.logs ? [strike] : fetch());
  }
  const catHead = new T.Vector3(),
    lead = new T.Vector3(),
    reachFrom = new T.Vector3(),
    handTarget = new T.Vector3();
  let shown: Fireside = {
    seated: false,
    lit: true,
    wood: true,
    low: false,
    using: null,
  };
  function approachCat() {
    const p = cat.cat.position;
    cat.head.getWorldPosition(catHead);
    // Prefer a spot beside the head where the viewer can see the reaching arm.
    let best = Infinity;
    const spot = new T.Vector3();
    for (let i = 0; i < 32; i++) {
      const angle = (i * pi) / 16;
      const x = catHead.x + 0.6 * Math.sin(angle),
        z = catHead.z + 0.6 * Math.cos(angle);
      if (!isOpen(x, z) || Math.hypot(x - p.x, z - p.z) < 0.52) continue;
      const score =
        0.55 * Math.hypot(x - player.x, z - player.z) +
        1.6 * Math.sin(angle - az) +
        0.38 * Math.cos(angle - az);
      if (score < best) {
        best = score;
        spot.set(x, 0, z);
      }
    }
    if (!Number.isFinite(best)) return;
    keys.clear();
    cancel();
    go(spot);
    petTime = 0;
  }
  const petPoint = {
    name: "Pet cat",
    markerY: 0.8,
    x: 2.09,
    z: 1.72,
    box: [3.9, 0.3, 3.5, 0.8, 0.66, 0.7],
  };
  const points = [
    {
      name: "Headphones",
      x: -1.46,
      z: 2.75,
      box: [-3.62, 2.3, 2.75, 0.58, 0.87, 0.91],
      markerY: 2.91,
    },
    {
      name: "Work",
      markerY: 2.39,
      x: -1.92,
      z: 0.49,
      box: [-3.18, 1.32, 0.49, 1.47, 2.55, 3.53],
    },
    {
      name: "Education",
      markerY: 3.03,
      x: -1.4,
      z: -0.5,
      box: [-2.27, 2.07, -2.858, 2.5, 4.15, 0.88],
    },
    petPoint,
    {
      name: "Armchair",
      markerY: 1.62,
      ...front,
      box: [spots.chair.x, 0.6, spots.chair.z, 1.05, 1.2, 1.05],
    },
    {
      name: "Fireplace",
      markerY: 0.62,
      x: hearthSide.x,
      z: hearthSide.z,
      box: [spots.fireplace.x, 0.5, -2.55, 2.06, 1, 0.62],
    },
    {
      name: "Firewood",
      markerY: 0.84,
      x: rackSide.x,
      z: rackSide.z,
      box: [spots.rack.x, 0.34, spots.rack.z, 0.6, 0.68, 0.36],
    },
  ];
  // Things on the fireside table, clickable once he can reach them.
  const tabletop: [Comfort, number, number][] = [
    ["pipe", 0.73, 0.28],
    ["coffee", 0.7, 0.03],
    ["book", 0.99, 0.1],
  ];
  // Touch screens have no E key to press.
  const touch = matchMedia("(hover: none)");
  const deeds: Record<string, () => string> = {
    Armchair: () => (seated ? "Stand up" : "Sit by the fire"),
    Fireplace: () =>
      fire.lit
        ? "Put out the fire"
        : fire.logs
          ? "Light the fire"
          : "Bring wood for the fire",
    Firewood: () =>
      fire.logs < most ? "Add a log" : "The fire has plenty of wood",
  };
  const markers = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".spot"),
  ).map((button) => ({
    button,
    name: button.dataset.point!,
    pos: new T.Vector3(),
  }));
  // Furniture keeps its marker. Those that move make way.
  const roams = (name: string) => Number(/About|Pet cat|Toss ball/.test(name));
  markers.sort((a, b) => roams(a.name) - roams(b.name));
  // Nearest first, for markers that would cover each other.
  const nudges = [0, 1, 2, 3, 4, 5, 6].flatMap((ring) =>
    Array.from({ length: ring ? 12 : 1 }, (_, i) => {
      const a = (i * pi) / 6 - pi / 2;
      return [ring * 9 * Math.cos(a), ring * 9 * Math.sin(a)];
    }),
  );
  function placeMarkers() {
    // Small screens pack the room tighter.
    const room = w < 700 || h < 500 ? 31 : 42;
    const placed: T.Vector3[] = [];
    for (const { button, name, pos } of markers) {
      if (name === "About") head.getWorldPosition(pos).y += 0.8;
      else if (name === "Headphones" && typing) {
        phones.getWorldPosition(pos);
      } else if (name === "Toss ball") {
        if (time === 3) {
          button.hidden = true;
          continue;
        }
        pos.copy(cat.toy.position);
      } else {
        const {
          box: [x, , z],
          markerY,
        } = points.find((point) => point.name === name)!;
        pos.set(x, markerY, z);
      }
      pos.project(camera);
      let x = ((pos.x + 1) * w) / 2;
      if (name === "Headphones" && typing)
        x += Math.max(40, (0.86 * w) / (camera.right - camera.left));
      let y = ((1 - pos.y) * h) / 2;
      if (name === "Toss ball")
        y += Math.max(25, (0.26 * h) / (camera.top - camera.bottom));
      // Separate hit targets when the character passes a fixed marker.
      const free = nudges.find(([dx, dy]) =>
        placed.every((p) => Math.hypot(x + dx - p.x, y + dy - p.y) >= room),
      );
      if (free) {
        x += free[0];
        y += free[1];
      }
      pos.set(x, y, 0);
      button.hidden =
        x < 12 ||
        x > w - 12 ||
        y < 12 ||
        y > h - 12 ||
        (name === "Pet cat" && heart.visible) ||
        (seated && /Armchair|About/.test(name));
      if (!button.hidden) placed.push(pos);
      button.style.transform =
        "translate(" +
        Math.round(x) +
        "px," +
        Math.round(y) +
        "px) translate(-50%,-50%)";
    }
  }
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - b.left) * 2) / b.width - 1,
        1 - ((e.clientY - b.top) * 2) / b.height,
      ),
      camera,
    );
    let nearest = Infinity,
      name = "";
    function test(label: string, [x, y, z, w, h, d]: number[]) {
      const p = ray.ray.intersectBox(
        new T.Box3(
          new T.Vector3(x - w / 2, y - h / 2, z - d / 2),
          new T.Vector3(x + w / 2, y + h / 2, z + d / 2),
        ),
        new T.Vector3(),
      );
      if (p && p.distanceTo(ray.ray.origin) < nearest) {
        nearest = p.distanceTo(ray.ray.origin);
        name = label;
      }
    }
    if (typing && ray.intersectObject(phones).length) return "Headphones";
    for (const point of points) {
      if (typing && point.name === "Headphones") continue;
      test(point.name, point.box);
    }
    if (time !== 3) {
      const { x, y, z } = cat.toy.position;
      test("Toss ball", [x, y, z, 0.36, 0.36, 0.36]);
    }
    if (!seated) test("About", [player.x, 1.18, player.z, 0.88, 2.4, 0.8]);
    for (const [name, right, ahead] of tabletop) {
      const { x, z } = byChair(right, ahead);
      test(name, [x, 0.86, z, 0.22, 0.24, 0.22]);
    }
    return name;
  }
  function focusDesk(show: boolean) {
    if (show === entering) return;
    entering = show;
    if (show) {
      cancel();
      fire.drop();
      sit = crouch = 0;
      typing = true;
      velocity.setScalar(0);
      player.set(-2.3, 0, 0.49);
      actor.rotation.y = facing = -pi / 2;
    }
    ready = false;
    destination = null;
    drag = null;
    hover = "";
    keys.clear();
    canvas.style.cursor = "default";
    events.computer(show ? "enter" : "exit");
    if (!show) canvas.focus({ preventScroll: true });
  }
  function sitDown() {
    if (sit) {
      seated = true;
      return;
    }
    begin([
      {
        to: new T.Vector3(front.x, 0, front.z),
        yaw: enter,
        time: 0.35,
        act: () => (seated = true),
      },
    ]);
  }
  function interact(name: string) {
    if (!name) return;
    if (name === "Headphones") {
      events.music();
      return;
    }
    if (name === "Toss ball") {
      if (time !== 3) {
        cancel();
        cat.toss(player);
      }
      return;
    }
    if (name === "Pet cat") approachCat();
    else if (name === "Fireplace") tendFire();
    else if (name === "Firewood") {
      if (fire.logs < most) begin(fetch());
    } else if (name === "Armchair") {
      if (seated) cancel();
      else sitDown();
    } else if (name === "pipe" || name === "book" || name === "coffee") {
      if (!seated) sitDown();
      fire.pick(name);
    } else {
      cancel();
      if (name === "Work") {
        focusDesk(true);
        return;
      }
      keys.clear();
      events.open(name);
    }
  }
  function walkToFloor() {
    if (
      !ray.ray.intersectPlane(ground, focus) ||
      focus.x < plan.left ||
      focus.x > plan.right ||
      focus.z < plan.back ||
      focus.z > plan.front
    )
      return;
    cancel();
    const goal = new T.Vector3(focus.x, 0, focus.z);
    settle(goal);
    go(goal);
  }
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  let drag: {
    x: number;
    y: number;
    az: number;
    pitch: number;
    moved: boolean;
  } | null = null;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, az, pitch, moved: false };
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (drag) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 4) drag.moved = true;
        if (drag.moved) {
          az = clamp(drag.az - dx * 0.006, 0.055, 1.507);
          pitch = clamp(drag.pitch + dy * 0.005, 0.24, 1.09);
          frameCamera();
          hover = "";
          canvas.style.cursor = "grabbing";
        }
      } else {
        hover = hit(e);
        canvas.style.cursor = hover ? "pointer" : "grab";
      }
    },
    opts,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (drag && !drag.moved) {
        const object = hit(e);
        if (object) interact(object);
        else walkToFloor();
      }
      drag = null;
      hover = "";
      canvas.style.cursor = "grab";
    },
    opts,
  );
  canvas.addEventListener("pointercancel", () => (drag = null), opts);
  canvas.addEventListener("pointerleave", () => (hover = ""), opts);
  function zoomBy(factor: number) {
    zoom = clamp(zoom * factor, 0.76, 2.4);
    frameCamera();
  }
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.001));
    },
    { ...opts, passive: false },
  );
  function reset() {
    az = 0.68;
    pitch = 0.435;
    zoom = 1;
    frameCamera();
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (entering || desk > 0) {
        if (e.key === "Escape" && !e.defaultPrevented) focusDesk(false);
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        paused ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      const key = e.key.toLowerCase();
      if (
        [
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
          "w",
          "a",
          "s",
          "d",
        ].includes(key)
      ) {
        e.preventDefault();
        keys.add(key);
        cancel();
        hover = "";
      }
      if (key === "e" && !e.repeat) interact(near);
      if (key === "r") reset();
    },
    opts,
  );
  window.addEventListener(
    "keyup",
    (e) => keys.delete(e.key.toLowerCase()),
    opts,
  );
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      drag = null;
    },
    opts,
  );
  const motion = new T.Vector3(),
    velocity = new T.Vector3(),
    before = new T.Vector3();
  let travel = 0;
  const axis = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  function move(dt: number) {
    const x = axis("d", "arrowright") - axis("a", "arrowleft"),
      z = axis("s", "arrowdown") - axis("w", "arrowup");
    motion.set(
      x * Math.cos(az) + z * Math.sin(az),
      0,
      z * Math.cos(az) - x * Math.sin(az),
    );
    if (destination) {
      motion.subVectors(destination, player);
      if (motion.length() < (path.length ? 0.16 : 0.03)) {
        destination = path.shift() ?? null;
        if (destination) motion.subVectors(destination, player);
        else motion.setScalar(0);
      }
    }
    // Ease into a walk, and slow down over the last step before a destination.
    const top = 2.15;
    const pull = destination
      ? Math.min(top, path.length ? top : 0.25 + motion.length() * 3.4)
      : motion.lengthSq() > 0.001
        ? top
        : 0;
    motion.setLength(pull || 0);
    if (!motion.lengthSq()) motion.setScalar(0);
    velocity.lerp(motion, 1 - Math.exp(-dt * (pull ? 9 : 13)));
    if (destination && velocity.length() * dt > destination.distanceTo(player))
      velocity.setLength(destination.distanceTo(player) / dt);
    if (!pull && velocity.lengthSq() < 0.002) velocity.setScalar(0);
    const walking = velocity.lengthSq() > 0;
    if (walking) {
      lastMove = elapsed;
      typing = false;
      if (velocity.lengthSq() > 0.04)
        facing = Math.atan2(velocity.x, velocity.z);
      before.copy(player);
      player.addScaledVector(velocity, dt);
      const solid = settle(player);
      // Slide around furniture that stands between Mart and his destination.
      if (solid && destination && destination.distanceTo(player) > 0.14) {
        const sep = focus
          .set(player.x - solid.x, 0, player.z - solid.z)
          .normalize();
        const side = motion.x * sep.z - motion.z * sep.x >= 0 ? 1 : -1;
        player.x += side * sep.z * dt * 2;
        player.z -= side * sep.x * dt * 2;
      }
      travel += before.distanceTo(player);
    }
    if (!walking && !destination && jobs.length) facing = jobs[0].yaw;
    if (!walking && petTime >= 0)
      facing = Math.atan2(catHead.x - player.x, catHead.z - player.z) + 0.44;
    actor.rotation.y +=
      Math.atan2(
        Math.sin(facing - actor.rotation.y),
        Math.cos(facing - actor.rotation.y),
      ) *
      (1 - Math.exp(-dt * 10));
    const goal = path.at(-1) ?? destination;
    cursor.visible = !!goal;
    if (goal) cursor.position.set(goal.x, 0.08, goal.z);
    near = "";
    let gap = 1.15;
    for (const p of points) {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d >= gap || (typing && p.name === "Headphones")) continue;
      gap = d;
      near = p.name;
    }
    return walking;
  }
  function tick(now: number) {
    const dt = last ? Math.min((now - last) / 1000, 0.35) : 0.016;
    last = now;
    if (document.hidden) return;
    elapsed += dt;
    let walking = false;
    travel = 0;
    if (ready && entering) return;
    if (entering || desk > 0) {
      const delta = reduced.matches ? 1 : Math.min(dt, 0.14) / 0.92;
      desk = clamp(desk + (entering ? delta : -delta), 0, 1);
      actor.visible = desk < 0.46;
      stool.visible = desk < 0.58;
      scene.children.forEach((o) => {
        if (o instanceof T.InstancedMesh) o.visible = desk < 0.45;
      });
      cursor.visible = false;
      frameCamera();
      if (entering && desk === 1) {
        ready = true;
        events.computer("active");
      }
      if (!entering && desk === 0) {
        events.computer("off");
        canvas.style.cursor = "grab";
      }
    }
    if (!paused && !entering && !desk) {
      // Put things back on the table before getting up.
      const settling = seated || (sit > 0 && !!fire.held);
      if (settling || sit) {
        sit = clamp(sit + (settling ? dt : -dt) / 1.8, 0, 1);
        const u = T.MathUtils.smootherstep(sit, 0, 0.62);
        player.set(
          T.MathUtils.lerp(front.x, seat.x, u),
          0,
          T.MathUtils.lerp(front.z, seat.z, u),
        );
        // Once down, he swings round to face the fire.
        actor.rotation.y = facing = T.MathUtils.lerp(
          enter,
          spots.chair.yaw,
          T.MathUtils.smootherstep(sit, 0.4, 0.8),
        );
        velocity.setScalar(0);
        lastMove = elapsed;
        near = seated ? "Armchair" : "";
        cursor.visible = false;
      } else {
        const steps = Math.ceil(dt * 30);
        for (let i = 0; i < steps; i++) walking = move(dt / steps);
      }
      if (jobs.length && !destination && !walking && !sit) {
        const job = jobs[0];
        if (jobTime < 0) jobTime = 0;
        const before = jobTime < job.time * 0.55;
        jobTime += dt;
        lastMove = elapsed;
        if (before && jobTime >= job.time * 0.55) job.act();
        if (seated) {
          // The chair takes over from here.
          jobs = [];
          jobTime = -1;
        } else if (jobTime >= job.time) {
          jobTime = -1;
          jobs.shift();
          if (jobs.length) go(jobs[0].to);
        }
      }
    }
    // Keep the walk speed stable on software WebGL and high-DPI displays.
    frameCost += dt;
    if (++frames === 18) {
      const ratio = renderer.getPixelRatio();
      if (frameCost > 1.1 && ratio > 0.71)
        renderer.setPixelRatio(Math.max(0.7, ratio * 0.72));
      else if (frameCost < 0.34 && ratio < maxRatio)
        renderer.setPixelRatio(Math.min(maxRatio, ratio + 0.075));
      frames = frameCost = 0;
    }
    if (petTime >= 0 && !destination && !paused && !desk) {
      petTime += dt;
      if (petTime >= 3.6) petTime = -1;
    }
    const pet =
      T.MathUtils.smoothstep(petTime, 0.15, 0.63) *
      (1 - T.MathUtils.smoothstep(petTime, 3.08, 3.6));
    const contact = pet > 0.94;
    const working = jobTime >= 0 && !!jobs[0]?.crouch;
    crouch = Math.max(
      pet,
      T.MathUtils.damp(
        crouch,
        working && jobTime < jobs[0].time * 0.72 ? 1 : 0,
        7,
        dt,
      ),
    );
    const moving = cat.animate(
      paused || desk ? 0 : dt,
      time === 3,
      pet,
      player,
      reduced.matches,
      petTime >= 0 && sit === 0,
    );
    if (petTime >= 0) {
      const phase = ((petTime - 0.63) * Math.PI * 2) / 0.82;
      const along = reduced.matches ? 0 : 0.128 * Math.cos(phase);
      // Trace the crown between the ears, lifting slightly on each return.
      const height =
        0.346 -
        along * along * 1.8 +
        (reduced.matches ? 0 : 0.055 * Math.max(0, -Math.sin(phase)));
      cat.head.localToWorld(handTarget.set(0, height, along));
      lastMove = elapsed;
    }
    const kitty = cat.cat.position;
    petPoint.x = kitty.x;
    petPoint.z = kitty.z;
    petPoint.markerY = kitty.y + 0.78;
    petPoint.box[0] = kitty.x;
    petPoint.box[1] = kitty.y + 0.26;
    petPoint.box[2] = kitty.z;
    if (
      elapsed - lastShadow >
      (walking || moving || petTime >= 0 || jobTime >= 0 || (sit > 0 && sit < 1)
        ? 0.08
        : seated
          ? 0.25
          : 0.75)
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = elapsed;
    }
    const rest = elapsed - lastMove;
    const drinking =
      !walking && !typing && !sit && rest % 13 > 10 && !reduced.matches;
    const use = fire.update(
      paused || desk ? 0 : dt,
      reduced.matches ? 0 : elapsed,
      time === 3,
      sit,
      reduced.matches,
    );
    const { hands } = use;
    if (pet > 0.02 || working) {
      // Reach out from his side as he goes down.
      lead.copy(pet > 0.02 ? handTarget : (jobs[0].at ?? flame));
      body.worldToLocal(lead);
      reachFrom.set(-0.3, 0.52, 0.08);
      if (!fire.carrying) hands[0] = lead.lerpVectors(reachFrom, lead, crouch);
    }
    animate({
      t: reduced.matches && !walking ? 0 : elapsed,
      dt,
      travel,
      desk: typing,
      sit: T.MathUtils.smootherstep(sit, 0, 0.66),
      rest: T.MathUtils.smootherstep(sit, 0.6, 1),
      crouch,
      drink: drinking,
      look: elapsed < lookUntil && !walking && petTime < 0 && !sit,
      hands,
      gaze: use.gaze + crouch * 0.12,
      tip: use.tip,
    });
    const state: Fireside = {
      seated,
      lit: fire.lit,
      wood: fire.logs > 0,
      low: fire.low,
      using: fire.want,
    };
    if (
      (Object.keys(state) as (keyof Fireside)[]).some(
        (key) => state[key] !== shown[key],
      )
    ) {
      // Say so when the fire starts to fail, and again when it has burnt out.
      if (state.low && (!shown.low || state.wood !== shown.wood))
        noticeUntil = elapsed + 14;
      shown = state;
      events.fireside(shown);
    }
    placeHeadphones(typing ? head : undefined);
    stool.position.x = typing ? -2.3 : -2.27;
    stool.rotation.y = typing ? 0 : -0.34;
    heart.visible = contact;
    heart.rotation.y = az;
    heart.position.set(
      catHead.x + 0.42 * Math.cos(az),
      kitty.y + 0.86 + (reduced.matches ? 0 : 0.07 * Math.sin(elapsed * 4)),
      catHead.z - 0.42 * Math.sin(az),
    );
    const notice =
      fire.low && elapsed < noticeUntil && !jobs.length
        ? fire.lit
          ? "The fire is dying. Add a log"
          : "The fire has burnt out. Add a log"
        : "";
    const hint = heart.visible
      ? "Happy cat!"
      : hover === "Work"
        ? "Open computer"
        : hover
          ? (deeds[hover]?.() ?? things[hover] ?? hover)
          : notice ||
            (near && !jobs.length && !touch.matches
              ? "E · " + (deeds[near]?.() ?? near)
              : "");
    if (previousHint !== hint) {
      previousHint = hint;
      events.hint(hint);
    }
    lighting(dt, time, weather, season);
    for (const m of glossy)
      m.envMapIntensity = T.MathUtils.damp(
        m.envMapIntensity,
        (time === 3 ? 0.12 : 0.3) * (m.metalness > 0.4 ? 2 : 1),
        2.2,
        dt,
      );
    if (!desk) placeMarkers();
    if (desk < 0.45)
      particles(dt, reduced.matches ? 0 : elapsed, weather, season);
    pass.render(scene);
  }
  renderer.setAnimationLoop(tick);
  return {
    set(values: number[], modal: boolean) {
      if (values[0] !== time || values[1] !== weather || values[2] !== season)
        lookUntil = elapsed + 2.6;
      [time, weather, season] = values;
      paused = modal;
      if (modal) {
        keys.clear();
        hover = "";
      }
    },
    reset,
    focusDesk,
    zoomBy,
    interact,
    dispose() {
      renderer.setAnimationLoop(null);
      abort.abort();
      resize.disconnect();
      const materials = new Set<T.Material>(),
        geometries = new Set<T.BufferGeometry>();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          geometries.add(obj.geometry);
          materials.add(obj.material);
          if (obj instanceof T.InstancedMesh) obj.dispose();
        }
      });
      materials.forEach((m) => {
        if (m instanceof T.MeshBasicMaterial) m.map?.dispose();
        m.dispose();
      });
      geometries.forEach((g) => g.dispose());
      pass.dispose();
      reflections.dispose();
      renderer.dispose();
    },
  };
}

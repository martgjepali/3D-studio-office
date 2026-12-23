import { display } from "./workspace";
import { studioLight } from "./lighting";
import * as T from "three";
import { workshop, pi } from "./kit";
import { buildRoom } from "./room";
import { developer, kitten } from "./actors";
import { atmosphere } from "./weather";

import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export async function loadModels() {
  const { scene } = await new GLTFLoader().loadAsync("/studio.glb");
  scene.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = o.receiveShadow = true;
      if (/Maple|Foliage/.test(o.material.name)) o.material.side = T.DoubleSide;
    }
  });
  return scene;
}

export type DeskState = "off" | "enter" | "active" | "exit";
type Events = {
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
  const pass = studioLight(renderer, camera);
  const k = workshop();
  const { lighting, stool, phones, placeHeadphones } = buildRoom(
    scene,
    k,
    models,
  );
  const { actor, head, animate } = developer(scene, k, models),
    cat = kitten(scene, k);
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
    target.set(-3.414 * blend, 1.83 + 0.099 * blend, 0.49 * blend);
    camera.position.copy(target).addScaledVector(offset, 26);
    camera.lookAt(target);
    // Fit the actual open corner, rather than reserving space for two missing walls.
    camera.updateMatrixWorld();
    const bounds = new T.Box3();
    for (const x of [-4.28, 4.28])
      for (const z of [-3.52, 3.52]) {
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
    lastMove = 0;
  let paused = false,
    typing = false,
    facing = 0.27,
    near = "",
    hover = "",
    previousHint = "";
  const keys = new Set<string>();
  const focus = new T.Vector3();
  let destination: T.Vector3 | null = null;
  const catHead = new T.Vector3(),
    handTarget = new T.Vector3();
  function approachCat() {
    const p = cat.cat.position;
    cat.head.getWorldPosition(catHead);
    // Prefer a spot beside the head where the viewer can see the reaching arm.
    let best = Infinity;
    const spot = new T.Vector3();
    for (let i = 0; i < 32; i++) {
      const angle = (i * pi) / 16;
      const x = catHead.x + 0.71 * Math.sin(angle),
        z = catHead.z + 0.71 * Math.cos(angle);
      if (
        x < -1.46 ||
        x > 3.68 ||
        z < -2.07 ||
        z > 3.05 ||
        (x > 2.22 && z < -0.7)
      )
        continue;
      if (
        Math.hypot(x - 2.84, z - 1.87) < 0.87 ||
        Math.hypot(x - p.x, z - p.z) < 0.74
      )
        continue;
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
    destination = spot;
    petTime = 0;
  }
  const petPoint = {
    name: "Pet cat",
    markerY: 1.08,
    x: 2.09,
    z: 1.72,
    box: [2.84, 0.47, 1.87, 1.2, 1, 0.96],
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
      x: -1.78,
      z: -1.94,
      box: [-2.27, 2.07, -2.858, 2.5, 4.15, 0.88],
    },
    petPoint,
  ];
  const markers = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".spot"),
  ).map((button) => ({
    button,
    name: button.dataset.point!,
    pos: new T.Vector3(),
  }));
  function placeMarkers() {
    const placed: T.Vector3[] = [];
    for (const { button, name, pos } of markers) {
      if (name === "About") pos.copy(player).y += 2.42;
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
        y += Math.max(25, (0.36 * h) / (camera.top - camera.bottom));
      // Separate hit targets when the character passes a fixed marker.
      while (
        placed.some((p) => Math.abs(x - p.x) < 42 && Math.abs(y - p.y) < 42)
      )
        y += name === "Toss ball" ? 42 : -42;
      pos.set(x, y, 0);
      button.hidden =
        x < 12 ||
        x > w - 12 ||
        y < 12 ||
        y > h - 12 ||
        (name === "Pet cat" && heart.visible);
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
      test("Toss ball", [x, y, z, 0.49, 0.5, 0.49]);
    }
    test("About", [player.x, 1, player.z, 0.88, 2.13, 0.8]);
    return name;
  }
  function focusDesk(show: boolean) {
    if (show === entering) return;
    entering = show;
    if (show) {
      petTime = -1;
      typing = true;
      player.set(-2.125, 0, 0.49);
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
  function interact(name: string) {
    if (!name) return;
    if (name === "Headphones") {
      events.music();
      return;
    }
    if (name === "Toss ball") {
      if (time !== 3) {
        petTime = -1;
        destination = null;
        cat.toss(player);
      }
      return;
    }
    if (name === "Pet cat") {
      approachCat();
    } else {
      petTime = -1;
      destination = null;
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
      Math.abs(focus.x) > 4.2 ||
      Math.abs(focus.z) > 3.5
    )
      return;
    petTime = -1;
    destination = new T.Vector3(
      clamp(focus.x, -1.46, 3.68),
      0,
      clamp(focus.z, -2.07, 3.05),
    );
    if (destination.x > 2.22 && destination.z < -0.7) destination.z = -0.7;
    if (destination.distanceTo(cat.bed.position) < 0.82)
      destination.set(2.09, 0, 1.72);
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
    zoom = clamp(zoom * factor, 0.76, 1.65);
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
        petTime = -1;
        destination = null;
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
  const motion = new T.Vector3();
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
      if (motion.length() < 0.111) {
        if (petTime === 0) player.copy(destination);
        destination = null;
        motion.setScalar(0);
      }
    }
    const walking = motion.lengthSq() > 0.001;
    if (walking) {
      lastMove = elapsed;
      typing = false;
      facing = Math.atan2(motion.x, motion.z);
      player.addScaledVector(motion.normalize(), dt * 2.64);
      if (player.x > 2.22 && player.z < -0.7) {
        if (destination && destination.z < -0.7) player.z = -0.7;
        else if (Math.abs(motion.x) > Math.abs(motion.z)) player.x = 2.22;
        else player.z = -0.7;
      }
      const sep = focus.set(player.x - 2.84, 0, player.z - 1.87);
      if (sep.length() < 0.83) {
        const nearCat = sep.normalize().multiplyScalar(0.83);
        player.x = 2.84 + nearCat.x;
        player.z = 1.87 + nearCat.z;
        if (destination && destination.distanceTo(player) > 0.14) {
          const side = motion.x * sep.z - motion.z * sep.x >= 0 ? 1 : -1;
          player.x += side * sep.z * dt * 2;
          player.z -= side * sep.x * dt * 2;
        }
      }
      player.x = clamp(player.x, -1.46, 3.68);
      player.z = clamp(player.z, -2.07, 3.05);
    }
    if (!walking && petTime >= 0)
      facing = Math.atan2(catHead.x - player.x, catHead.z - player.z) + 0.44;
    actor.rotation.y +=
      Math.atan2(
        Math.sin(facing - actor.rotation.y),
        Math.cos(facing - actor.rotation.y),
      ) *
      (1 - Math.exp(-dt * 15));
    cursor.visible = !!destination;
    if (destination) cursor.position.set(destination.x, 0.08, destination.z);
    near =
      points.find(
        (p) =>
          !(typing && p.name === "Headphones") &&
          Math.hypot(p.x - player.x, p.z - player.z) < 1.15,
      )?.name ?? "";
    return walking;
  }
  function tick(now: number) {
    const dt = last ? Math.min((now - last) / 1000, 0.35) : 0.016;
    last = now;
    if (document.hidden) return;
    elapsed += dt;
    let walking = false;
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
      const steps = Math.ceil(dt * 30);
      for (let i = 0; i < steps; i++) walking = move(dt / steps);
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
    const moving = cat.animate(
      paused || desk ? 0 : dt,
      time === 3,
      pet,
      player,
      reduced.matches,
      petTime >= 0,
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
    petPoint.markerY = kitty.y + 1.05;
    petPoint.box[0] = kitty.x;
    petPoint.box[1] = kitty.y + 0.42;
    petPoint.box[2] = kitty.z;
    if (
      elapsed - lastShadow >
      (walking || moving || petTime >= 0 ? 0.08 : 0.75)
    ) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = elapsed;
    }
    const rest = elapsed - lastMove;
    const drinking = !walking && !typing && rest % 13 > 10 && !reduced.matches;
    animate(
      reduced.matches && !walking ? 0 : elapsed,
      dt,
      walking,
      typing,
      drinking,
      elapsed < lookUntil && !walking && petTime < 0,
      handTarget,
      pet,
    );
    placeHeadphones(typing ? head : undefined);
    stool.position.x = typing ? -2.125 : -2.27;
    stool.rotation.y = typing ? 0 : -0.34;
    heart.visible = contact;
    heart.rotation.y = az;
    heart.position.set(
      catHead.x + 0.56 * Math.cos(az),
      kitty.y + 1.08 + (reduced.matches ? 0 : 0.07 * Math.sin(elapsed * 4)),
      catHead.z - 0.56 * Math.sin(az),
    );
    const hint = heart.visible
      ? "Happy cat!"
      : hover === "Work"
        ? "Open computer"
        : hover || (near ? "E · " + near : "");
    if (previousHint !== hint) {
      previousHint = hint;
      events.hint(hint);
    }
    lighting(dt, time, weather, season);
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
      renderer.dispose();
    },
  };
}

import { finishMaterial } from "./materials";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Paint = string | T.Material;
export const brass = "#d49543",
  walnut = "#795337",
  oak = "#bd9569",
  ink = "#292130",
  pine = "#225355",
  cream = "#ffe4ae";
export const pi = Math.PI;

export function workshop() {
  const sunlight = { value: 0.83 };
  const shelfGlow = { value: 0.45 };
  const materials = new Map<string, T.MeshPhongMaterial>();
  const sphere = new T.SphereGeometry(1, 24, 16);
  const cube = new T.BoxGeometry();
  const round = new Map<string, T.BufferGeometry>();
  const tube = new T.CylinderGeometry(1, 1, 1, 24);
  const disc = new T.CircleGeometry(1, 48);
  const leaf = new T.IcosahedronGeometry(1, 1);
  let seed = 762;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  function finish(color: string) {
    if (!materials.has(color))
      materials.set(
        color,
        finishMaterial(color, color === brass, sunlight, shelfGlow),
      );
    return materials.get(color)!;
  }
  function mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    paint: Paint,
    x: number,
    y: number,
    z: number,
  ) {
    const m = new T.Mesh(
      geometry,
      typeof paint === "string" ? finish(paint) : paint,
    );
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    if (r) {
      const k = [w, h, d, r].join("/");
      if (!round.has(k)) round.set(k, new RoundedBoxGeometry(w, h, d, 2, r));
      return mesh(p, round.get(k)!, c, x, y, z);
    }
    const m = mesh(p, cube, c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function ball(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    facets = false,
  ) {
    const m = mesh(p, facets ? leaf : sphere, c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function cyl(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    b = r,
  ) {
    const m = mesh(
      p,
      r === b ? tube : new T.CylinderGeometry(r, b, h, 32),
      c,
      x,
      y,
      z,
    );
    if (r === b) m.scale.set(r, h, r);
    return m;
  }
  function ring(
    p: T.Object3D,
    c: Paint,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
  ) {
    return mesh(p, new T.TorusGeometry(r, t, 10, 64), c, x, y, z);
  }
  // Skin smooth oval cross-sections into one surface, for clothing and limbs.
  function loft(
    p: T.Object3D,
    c: Paint,
    rows: [number, number, number, number?][],
  ) {
    const around = 40,
      up = (rows.length - 1) * 4;
    // Shape each row as a point so all four measures share one smooth curve.
    const at = (t: number, n: number) => {
      const i = Math.min(rows.length - 2, Math.floor(t)),
        f = t - i;
      const v = (j: number) =>
        rows[T.MathUtils.clamp(j, 0, rows.length - 1)][n] ?? 0;
      const a = (v(i + 1) - v(i - 1)) / 2,
        b = (v(i + 2) - v(i)) / 2;
      return T.MathUtils.lerp(v(i), v(i + 1), f * f * (3 - 2 * f)) +
        f * (1 - f) * (a * (1 - f) - b * f);
    };
    const points: number[] = [],
      uvs: number[] = [],
      faces: number[] = [];
    for (let j = 0; j <= up; j++) {
      const t = j / 4;
      for (let i = 0; i <= around; i++) {
        const angle = (i / around) * pi * 2,
          sx = Math.sin(angle),
          cz = Math.cos(angle);
        // Slightly squarer than an ellipse, like a chest.
        const square = (Math.abs(sx) ** 2.4 + Math.abs(cz) ** 2.4) ** (-1 / 2.4);
        points.push(
          sx * square * at(t, 1),
          at(t, 0),
          cz * square * at(t, 2) + at(t, 3),
        );
        uvs.push(i / around, j / up);
        if (i === around || j === up) continue;
        const k = j * (around + 1) + i;
        faces.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    // Match normals where the surface closes on itself.
    const normal = geometry.getAttribute("normal");
    const sum = new T.Vector3(),
      other = new T.Vector3();
    for (let j = 0; j <= up; j++) {
      const a = j * (around + 1),
        b = a + around;
      sum.fromBufferAttribute(normal, a);
      sum.add(other.fromBufferAttribute(normal, b)).normalize();
      normal.setXYZ(a, sum.x, sum.y, sum.z);
      normal.setXYZ(b, sum.x, sum.y, sum.z);
    }
    return mesh(p, geometry, c, 0, 0, 0);
  }
  function rod(p: T.Object3D, c: Paint, a: number[], b: number[], r: number) {
    const start = new T.Vector3().fromArray(a),
      end = new T.Vector3().fromArray(b),
      mid = start.clone().lerp(end, 0.5);
    const m = cyl(p, c, mid.x, mid.y, mid.z, r, start.distanceTo(end));
    m.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
    return m;
  }
  // A radial contact shadow stays attached to moving models.
  const shadow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v; void main(){gl_FragColor=vec4(.09,.025,.015,.56*pow(max(0.,1.-length(v-.5)*2.),1.5));}",
  });
  function shade(
    p: T.Object3D,
    x: number,
    z: number,
    w: number,
    d: number,
    y = 0.055,
  ) {
    const m = mesh(p, disc, shadow, x, y, z);
    m.rotation.x = -pi / 2;
    m.scale.set(w, d, 1);
    m.castShadow = m.receiveShadow = false;
    return m;
  }
  // Collapse repeated static primitives into shared GPU draws, leaving joints separate.
  function batch(root: T.Group) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const sets = new Map<string, T.Mesh[]>();
    root.traverse((m) => {
      if (
        !(m instanceof T.Mesh) ||
        m instanceof T.InstancedMesh ||
        m.material instanceof T.ShaderMaterial
      )
        return;
      const key = m.geometry.uuid + ":" + m.material.uuid;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key)!.push(m);
    });
    for (const list of sets.values()) {
      if (list.length < 2) continue;
      const first = list[0],
        inst = new T.InstancedMesh(first.geometry, first.material, list.length);
      inst.castShadow = first.castShadow;
      inst.receiveShadow = first.receiveShadow;
      list.forEach((m, i) => {
        inst.setMatrixAt(
          i,
          new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld),
        );
        m.removeFromParent();
      });
      root.add(inst);
    }
  }
  return {
    sunlight,
    shelfGlow,
    group,
    finish,
    mesh,
    box,
    ball,
    cyl,
    ring,
    loft,
    rod,
    shade,
    batch,
    rand,
  };
}
export type Kit = ReturnType<typeof workshop>;

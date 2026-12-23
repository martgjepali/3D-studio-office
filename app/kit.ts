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
  function mesh(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    paint: Paint,
    x: number,
    y: number,
    z: number,
  ) {
    if (typeof paint === "string") {
      if (!materials.has(paint))
        materials.set(
          paint,
          finishMaterial(paint, paint === brass, sunlight, shelfGlow),
        );
      paint = materials.get(paint)!;
    }
    const m = new T.Mesh(geometry, paint);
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
    mesh,
    box,
    ball,
    cyl,
    ring,
    rod,
    shade,
    batch,
    rand,
  };
}
export type Kit = ReturnType<typeof workshop>;

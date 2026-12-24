import * as T from "three";
import type { Kit } from "./kit";
import { plan } from "./plan";

export function atmosphere(scene: T.Scene, k: Kit) {
  const obj = new T.Object3D();
  const mat = new T.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
  });
  const flakes = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat, 600);
  flakes.frustumCulled = false;
  scene.add(flakes);
  const seeds = Array.from({ length: 600 }, () => [
    k.rand() * 18 - 9 + plan.x,
    k.rand() * 10,
    k.rand() * 17 - 8.5 + plan.z,
    k.rand(),
  ]);
  let old = 0,
    fade = 0;
  return (dt: number, t: number, weather: number, season: number) => {
    if (old !== weather) {
      fade = Math.max(0, fade - dt * 3);
      if (!fade) old = weather;
    } else fade = Math.min(1, fade + dt * 2);
    const rain = old === 2,
      snow = old === 3;
    flakes.count = rain ? 600 : snow ? 380 : season === 3 ? 18 : 46;
    mat.color.set(
      rain
        ? "#b5d9fc"
        : snow
          ? "#ffffff"
          : ["#ffbadc", "#fff6aa", "#ffa339", "#cdeafe"][season],
    );
    mat.opacity = fade * (rain ? 0.63 : 0.89);
    for (let i = 0; i < flakes.count; i++) {
      const [x, y, z, r] = seeds[i];
      const fall =
        (t * (0.7 + r * 0.6) * (rain ? 8 : snow ? 1.5 : 0.62) + y) % 10;
      const px = x + (rain ? -0.16 * fall : Math.sin(i + t) * 0.56);
      obj.position.set(px, 8.8 - fall, z);
      const size =
        px > plan.left && px < plan.right && z > plan.back && z < plan.front
          ? 0 : 0.015 + r * 0.022;
      obj.scale.setScalar(size);
      if (rain) obj.scale.multiply(new T.Vector3(0.26, 4, 0.26));
      else if (!snow) obj.scale.y *= 1.8;
      obj.rotation.set(0, t + i, rain ? -0.16 : t + i);
      obj.updateMatrix();
      flakes.setMatrixAt(i, obj.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
  };
}

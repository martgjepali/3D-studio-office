import * as T from "three";

// Board grain, reflected shelf light and sunlight through the muntins are
// evaluated in room coordinates so orbiting never shifts them on the wood.
export function finishMaterial(
  color: string,
  brass: boolean,
  sun: { value: number },
  shelfGlow: { value: number },
) {
  const wood = [
    "#795337",
    "#bd9569",
    "#934f2a",
    "#d0aa80",
    "#dec8b1",
    "#ebdac7",
    "#e9d3bc",
    "#e6ceb5",
    "#e1cbb5",
    "#e3bd91",
  ].includes(color);
  const cloth = [
    "#e4d6c6",
    "#b59980",
    "#117776",
    "#105155",
    "#343551",
  ].includes(color);
  const plaster = [
    "#fff6ef",
    "#a7634c",
    "#b9775f",
    "#a86c56",
    "#935947",
    "#ba7a61",
  ].includes(color);
  const surface = new T.MeshPhongMaterial({
    color,
    shininess: brass ? 54 : cloth ? 6 : wood ? 22 : 16,
    specular: brass
      ? "#ffdc92"
      : cloth
        ? "#17131a"
        : wood
          ? "#493321"
          : "#29201e",
  });
  surface.customProgramCacheKey = () =>
    wood ? "timber" : cloth ? "textile" : plaster ? "plaster" : "satin";
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.sunlight = sun;
    shader.uniforms.shelfGlow = shelfGlow;
    shader.vertexShader =
      "varying vec3 studioPos;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
  vec4 place=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    place=instanceMatrix*place;
  #endif
  studioPos=(modelMatrix*place).xyz;
  #include <project_vertex>
 `,
      );
    shader.fragmentShader =
      "varying vec3 studioPos; uniform float sunlight, shelfGlow;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
   #include <color_fragment>
   vec3 p=studioPos;
   ${
     wood
       ? `
   float along=p.x< -2.4 && p.y>.06 ? p.z : p.x;
   float crosscut=p.x< -2.4 && p.y>.06 ? p.x : p.z;
   float stripe=72.*crosscut+sin(along*3.+crosscut*8.)*1.65+8.*sin(along*.7)+88.*p.y;
   float grain=sin(stripe)*.048+sin(stripe*.31)*.04+sin(stripe*2.23)*.029;
   diffuseColor.rgb*=.97+grain*.54;
   `
       : cloth
         ? `
   float fibre=sin(364.*(p.x+p.y))*cos(342.*(p.z+p.y));
   diffuseColor.rgb*=.96+.072*fibre;
   `
         : plaster
           ? `diffuseColor.rgb*=.97+.036*fract(sin(dot(p,vec3(419.,355.,57.)))*3448.73);`
           : ""
   }
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
   vec2 projected=vec2(p.x-.93+(p.z+3.21)*.43,p.y-2.82+(p.z+3.21)*.61);
   float sunlit=1.-smoothstep(1.31,1.61,length(projected));
   float panes=smoothstep(.008,.099,abs(abs(projected.x)-.64))*smoothstep(.014,.10,abs(projected.y-.24));
   vec2 low=vec2(max(0.,abs(p.z-.84)-1.04),p.y-2.83);
   vec2 high=vec2(max(0.,abs(p.z+.63)-.86),p.y-3.53);
   float wash=exp(-length(low)*4.)*smoothstep(-.04,.12,-low.y)+exp(-length(high)*4.)*smoothstep(-.04,.12,-high.y);
   float bay=mod(3.75-p.y,.731);
   float bookcase=(1.-smoothstep(1.,1.21,abs(p.x+2.305)))*smoothstep(2.45,2.87,-p.z)*step(.18,p.y)*step(p.y,3.75);
   float bounce=wash*(1.-smoothstep(.26,.8,abs(p.x+3.93)))+bookcase*exp(-bay*5.);
   outgoingLight+=diffuseColor.rgb*vec3(1.,.54,.21)*bounce*shelfGlow;
   outgoingLight+=diffuseColor.rgb*vec3(1.,.64,.34)*(sunlit*panes*sunlight*smoothstep(-.008,.005,p.y)*(1.-smoothstep(.08,.43,p.y)));
   #include <opaque_fragment>
 `,
        );
  };
  return surface;
}

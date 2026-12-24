import * as T from "three";

// Nearby depth samples in opposite directions cancel on a flat surface.
// Concavities stay shaded as the camera moves around the model.
export function studioLight(
  renderer: T.WebGLRenderer,
  camera: T.OrthographicCamera,
) {
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: renderer.capabilities.maxSamples >= 4 ? 4 : 0,
  });
  const view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const screen = new T.Scene(),
    size = new T.Vector2(),
    px = new T.Vector2();
  const material = new T.ShaderMaterial({
    uniforms: {
      beauty: { value: target.texture },
      depth: { value: target.depthTexture },
      px: { value: px },
      range: { value: camera.far - camera.near },
      amount: { value: 1 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
  uniform sampler2D beauty,depth;
  uniform vec2 px;
  uniform float range,amount;
  varying vec2 coord;
  float blocker(vec2 delta,float z,float radius){
    float rise=(z-texture2D(depth,coord+delta).r)*range;
    return clamp(rise/radius,-1.,1.)*(1.-smoothstep(.05,.64,abs(rise)));
  }
  void main(){
    vec4 src=texture2D(beauty,coord);
    if(src.a<.001){gl_FragColor=vec4(0.);return;}
    float z=texture2D(depth,coord).r;
    vec3 c=src.rgb/max(.05,src.a);
    if(z<.999){
      float occ=0.;
      vec3 spill=vec3(0.);
      vec2 texels=vec2(textureSize(depth,0));
      vec2 v=vec2(.92388,.38268);
      for(int i=0;i<12;i++){
        float t=(float(i)+.5)/12.;
        float r=.012+.203*t*t;
        // Whole-texel offsets let opposite samples cancel exactly on flat walls.
        vec2 shift=floor(v*px*r*texels+.5)/texels;
        float f=blocker(shift,z,r)+blocker(-shift,z,r);
        occ+=clamp(f-.054,0.,1.);
        vec3 bright=texture2D(beauty,coord+shift*1.4).rgb;
        spill+=max(bright-.87,0.);
        v=mat2(-.73737,.67549,-.67549,-.73737)*v;
      }
      c*=exp(-occ*.127*amount*vec3(.91,1.,1.08));
      c+=min(spill/12.,vec3(.6))*.24;
    }
    // Preserve shadow saturation while rolling off highlights from the lamps.
    c=max(c,vec3(.0));
    vec3 over=max(vec3(0.),c-.64);
    c=min(c,vec3(.64))+.36*(1.-exp(-over/.36));
    gl_FragColor=vec4(c,src.a);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=src.a;
  }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  screen.add(quad);
  return {
    render(scene: T.Scene) {
      renderer.getDrawingBufferSize(size);
      if (size.x !== target.width || size.y !== target.height)
        target.setSize(size.x, size.y);
      px.set(
        1 / (camera.right - camera.left),
        1 / (camera.top - camera.bottom),
      );
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, view);
    },
    dispose() {
      target.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}

import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Screen-space contact shading. Compare opposing horizons so flat surfaces
// keep their brightness, even at grazing angles along the pavement.
export function createFinish(renderer, camera) {
  const size = new T.Vector2();
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  const uniforms = {
    colorTex: { value: target.texture },
    depthTex: { value: target.depthTexture },
    zRange: { value: new T.Vector2(camera.near, camera.far) },
    pixel: { value: new T.Vector2() },
    focal: { value: 0 },
    effects: { value: true },
  };
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
     varying vec2 st;
     void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
   `,
      fragmentShader: `
   varying vec2 st;
   uniform sampler2D colorTex,depthTex;
   uniform vec2 pixel,zRange;
   uniform float focal;
   uniform bool effects;
   float depthAt(vec2 p){
     float z=texture2D(depthTex,p).r;
     return zRange.x*zRange.y/(zRange.y-z*(zRange.y-zRange.x));
   }
   float horizon(float delta,float radial){
     return (delta*inversesqrt(delta*delta+radial*radial))*(1.-smoothstep(.26,1.24,abs(delta)));
   }
   void main(){
     vec3 color=texture2D(colorTex,st).rgb;
     if(!effects){
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
       return;
     }
     float z=depthAt(st);
     if(z < 70.){
       float ao=0.;
       float angle=fract(dot(floor(gl_FragCoord.xy),vec2(.75487767,.56984029)))*3.14159;
       vec2 dir=vec2(cos(angle),sin(angle));
       float meters=z/focal;
       for(int i=0;i<6;i++){
         float radius=clamp((.064+.084*float(i))/meters,1.4,6.+float(i)*5.);
         vec2 offset=dir*pixel*radius;
         float a=z-depthAt(st+offset),b=z-depthAt(st-offset);
         float r=radius*meters;
         ao+=max(0.,horizon(a,r)+horizon(b,r)-.067);
         dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
       }
       color*=1.-min(ao*.137,.56)*(1.-smoothstep(40.,70.,z));
     }
     // Soft shoulder for sunlit masonry and slightly cooler shadow tint.
     color=max(vec3(.0),(color-.13)*1.075+.13);
     color+=vec3(.002,.004,.008)*(1.-smoothstep(.02,.28,color.g));
     color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.14);
     vec2 v=st-.5;
     color*=1.03-.41*dot(v,v);
     gl_FragColor=vec4(color,1.);
     #include <colorspace_fragment>
   }`,
    }),
  );
  // The canvas has no multisampled backbuffer of its own. Every mode renders
  // through this target, so the GPU keeps only one set of colour and depth
  // buffers. Without effects, the pass is a plain copy with 4x MSAA, which
  // matches the antialiased canvas used before.
  function draw(scene, enabled, mode) {
    renderer.getDrawingBufferSize(size);
    // Supersampled pixels provide their own edge coverage when downscaled.
    const samples =
      (mode === 3 && renderer.getPixelRatio() >= 1.5) ||
      size.x * size.y > 5200000
        ? 0
        : Math.min(
            mode === 0 ? 2 : 4,
            renderer.capabilities.maxSamples,
          );
    uniforms.effects.value = enabled;
    if (target.samples !== samples) {
      target.dispose();
      target.samples = samples;
    }
    target.setSize(size.x, size.y);
    uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    uniforms.focal.value = camera.projectionMatrix.elements[5] * size.y * 0.5;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  }
  // Compile shaders for the render target in parallel before the first
  // frame, so Chromium does not stall the main thread on one large frame.
  draw.compile = (scene) => {
    renderer.setRenderTarget(target);
    const done = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    return done;
  };
  return draw;
}

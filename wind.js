// One clock for everything that moves in the breeze.
export const wind = { value: 0 };

// Sway instanced foliage by its height above the instance origin. Works on
// any material that already uses the standard vertex stages.
export function sway(material, strength) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = function (shader, renderer) {
    compile?.call(this, shader, renderer);
    shader.uniforms.windClock = wind;
    shader.vertexShader =
      "uniform float windClock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 rooted=instanceMatrix[3].xyz;
          float gust=sin(windClock*1.1+rooted.x*.21+rooted.z*.17)+.5*sin(windClock*2.7+rooted.x*.9+position.x*3.);
          transformed.xy+=vec2(.7,.5)*gust*${strength.toFixed(3)}*(position.y+.5);
        #endif
      `,
      );
  };
  const key = material.customProgramCacheKey?.() ?? "";
  material.customProgramCacheKey = () => key + "sway" + strength;
  return material;
}

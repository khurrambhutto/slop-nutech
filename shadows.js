import * as T from "three";

// Only people need to cast a new shadow every frame. Reuse their skinned
// geometry in a small depth pass and leave the building shadow map cached.
export function characterShadows(renderer) {
  const radius = 14;
  const camera = new T.OrthographicCamera(
    -radius,
    radius,
    radius,
    -radius,
    0.1,
    54,
  );
  const scene = new T.Scene();
  const depth = new T.DepthTexture(1024, 1024);
  depth.compareFunction = T.LessEqualCompare;
  depth.minFilter = depth.magFilter = T.LinearFilter;
  const buffer = new T.WebGLRenderTarget(1024, 1024, {
    format: T.RedFormat,
    depthTexture: depth,
  });
  const material = new T.MeshDepthMaterial({
    colorWrite: false,
    side: T.DoubleSide,
  });
  const matrix = { value: new T.Matrix4() },
    strength = { value: 0 };
  const models = new Map();
  const offset = new T.Vector3(-53, 64, 47).setLength(27);
  function add(root) {
    const meshes = [];
    const sources = root.userData.shadowMeshes || [];
    if (!sources.length)
      root.traverse((source) => {
        if (source.isMesh && source.visible) sources.push(source);
      });
    for (const source of sources) {
      const copy = source.isSkinnedMesh
        ? new T.SkinnedMesh(source.geometry, material)
        : new T.Mesh(source.geometry, material);
      if (source.isSkinnedMesh) copy.bind(source.skeleton, source.bindMatrix);
      copy.matrixAutoUpdate = false;
      copy.frustumCulled = false;
      scene.add(copy);
      meshes.push({ source, copy });
    }
    models.set(root, meshes);
  }
  function render(player, people, enabled) {
    strength.value = enabled ? 1 : 0;
    if (!enabled) return;
    const pos = player.root.position;
    if (!models.has(player.root)) add(player.root);
    for (const { root, role } of people) {
      if (
        (role === "walker" || role === "friend") &&
        root.visible &&
        !models.has(root) &&
        root.position.distanceToSquared(pos) < 18 * 18
      )
        add(root);
    }
    for (const [root, meshes] of models) {
      const active =
        root === player.root ||
        (root.visible && root.position.distanceToSquared(pos) < 18 * 18);
      if (active) root.updateMatrixWorld(true);
      for (const { source, copy } of meshes) {
        copy.visible = active;
        if (active) copy.matrix.copy(source.matrixWorld);
      }
    }
    camera.position.copy(pos).add(offset);
    camera.lookAt(pos);
    camera.updateMatrixWorld();
    matrix.value.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    renderer.setRenderTarget(buffer);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }
  function receive(mat) {
    const compile = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.actorProjection = matrix;
      shader.uniforms.actorDepth = { value: depth };
      shader.uniforms.actorStrength = strength;
      shader.vertexShader =
        "uniform mat4 actorProjection; varying vec3 actorUV;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
          #include <project_vertex>
          vec4 actorPos=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            actorPos=instanceMatrix*actorPos;
          #endif
          actorUV=(actorProjection*modelMatrix*actorPos).xyz*.5+.5;
        `,
        );
      shader.fragmentShader =
        "uniform highp sampler2DShadow actorDepth; uniform float actorStrength; varying vec3 actorUV;\n" +
        shader.fragmentShader.replace(
          "#include <lights_fragment_end>",
          `
          #include <lights_fragment_end>
          #ifdef USE_SHADOWMAP
          vec2 edgeDistance=abs(actorUV.xy-.5);
          float fade=actorStrength*(1.-smoothstep(.39,.495,max(edgeDistance.x,edgeDistance.y)));
          if(fade>0. && actorUV.z>0. && actorUV.z<1.){
            vec3 test=actorUV-vec3(0.,0.,.00018);
            vec2 texel=vec2(.00064,0.);
            float lit=.25*(texture(actorDepth,test+texel.xyy)+texture(actorDepth,test-texel.xyy)
                           +texture(actorDepth,test+texel.yxy)+texture(actorDepth,test-texel.yxy));
            reflectedLight.directDiffuse*=1.-fade*(1.-lit);
            reflectedLight.indirectDiffuse*=1.-.12*fade*(1.-lit);
          }
          #endif
        `,
        );
    };
  }
  return { receive, render };
}

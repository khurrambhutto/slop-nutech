import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const outdoor = new T.MeshLambertMaterial({ vertexColors: true });
const indoor = new T.MeshBasicMaterial({ vertexColors: true });
indoor.onBeforeCompile = (s) => {
  s.vertexShader =
    "varying vec3 P,N;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      `
    #include <begin_vertex>
    P = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz;
    N = normalize(mat3(modelMatrix * instanceMatrix)*normal);
  `,
    );
  s.fragmentShader =
    "varying vec3 P,N;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `
    #include <color_fragment>
    vec3 n = normalize(N);
    vec3 eye = normalize(cameraPosition - P);
    float windowLight = exp(-.13 * abs(P.z+128.));
    float lamp = dot(n, normalize(vec3(.38,.78,.50)));
    vec3 light = vec3(1.,.951,.90) * (.88+.24*n.y+.16*lamp);
    light += vec3(.52,.64,.76)*windowLight*(.55+.45*n.z);
    float edge = 1.-abs(dot(n,eye));
    float spec = pow(max(dot(n,normalize(eye+vec3(-.36,.85,.48))),0.),30.);
    vec3 base = diffuseColor.rgb;
    float grey = 1.-smoothstep(.035,.12,max(max(base.r,base.g),base.b)-min(min(base.r,base.g),base.b));
    diffuseColor.rgb = base*light + (.08+.23*grey)*spec + (.018+.045*grey)*pow(edge,4.);
  `,
    );
};
const leaves = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
leaves.onBeforeCompile = indoor.onBeforeCompile;

let library;
function prototypes() {
  if (!library) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    library = loader.loadAsync("/art/campus/models.glb").then(({ scene }) => {
      scene.updateMatrixWorld(true);
      const meshes = new Map();
      scene.traverse((part) => {
        if (part.isMesh) meshes.set(part.name, part);
      });
      return meshes;
    });
  }
  return library;
}

// Keep the mesh's quantization transform and share its vertex buffers across
// placements. A batch never spans different rooms or distant exterior cells.
export function modelBatch(parent, inside = false) {
  const groups = new Map();
  const temp = new T.Object3D();
  function place(name, x, y, z, turn = 0, scale = 1, tint = 0xffffff) {
    temp.position.set(x, y, z);
    temp.rotation.y = turn;
    if (Array.isArray(scale)) temp.scale.fromArray(scale);
    else temp.scale.setScalar(scale);
    temp.updateMatrix();
    const key = inside
      ? name
      : [name, Math.floor(x / 40), Math.floor(z / 40)].join("/");
    if (!groups.has(key)) groups.set(key, { name, items: [] });
    groups.get(key).items.push([temp.matrix.clone(), new T.Color(tint)]);
  }
  function build() {
    return prototypes().then((models) => {
      for (const { name, items } of groups.values()) {
        const source = models.get(name);
        if (!source) throw new Error("Missing campus model " + name);
        const mat = inside ? (name === "Areca" ? leaves : indoor) : outdoor;
        const batch = new T.InstancedMesh(source.geometry, mat, items.length);
        batch.name = name;
        items.forEach(([matrix, tint], index) => {
          batch.setMatrixAt(index, matrix.multiply(source.matrixWorld));
          batch.setColorAt(index, tint);
        });
        batch.castShadow = batch.receiveShadow = !inside;
        batch.updateMatrix();
        batch.matrixAutoUpdate = false;
        parent.add(batch);
      }
      groups.clear();
    });
  }
  return { place, build };
}

// The Blender garment is kept in the same rest pose as the rig. Only this
// one animated mesh needs CPU-side unpacking of its quantized coordinates.
export async function fitInvigilator(actor) {
  const model = (await prototypes()).get("Invigilator");
  const body = actor.getObjectByName("Body");
  const skeleton = body.skeleton;
  const names = Object.fromEntries(
    skeleton.bones.map((bone, index) => [
      bone.name.replace("mixamorig", ""),
      index,
    ]),
  );
  const geo = model.geometry.clone();
  const source = geo.attributes.position;
  const positions = new T.BufferAttribute(
    new Float32Array(3 * source.count),
    3,
  );
  const normals = new T.BufferAttribute(new Float32Array(3 * source.count), 3);
  const index = new T.BufferAttribute(new Uint16Array(4 * source.count), 4);
  const weight = new T.BufferAttribute(new Float32Array(4 * source.count), 4);
  const point = new T.Vector3();
  const matrix = new T.Matrix3().getNormalMatrix(model.matrixWorld);
  const levels = [
    [0.83, "Hips"],
    [1.045, "Spine"],
    [1.168, "Spine1"],
    [1.319, "Spine2"],
    [1.438, "Neck"],
    [1.514, "Head"],
  ];
  for (let i = 0; i < source.count; i++) {
    point.fromBufferAttribute(source, i).applyMatrix4(model.matrixWorld);
    const { x, y, z } = point;
    positions.setXYZ(i, x, y, z);
    point
      .fromBufferAttribute(geo.attributes.normal, i)
      .applyNormalMatrix(matrix);
    normals.setXYZ(i, point.x, point.y, point.z);
    if (y < 0.83) {
      const a = T.MathUtils.smoothstep(x, -0.246, 0.246);
      const blend = T.MathUtils.smoothstep(y, 0.195, 0.74) * 0.71;
      const hips = T.MathUtils.smoothstep(y, 0.26, 0.86);
      index.setXYZW(i, names.Hips, names.LeftUpLeg, names.RightUpLeg, 0);
      const leg = (1 - hips) * (0.69 + blend * 0.21);
      weight.setXYZW(i, 1 - leg, a * leg, (1 - a) * leg, 0);
    } else {
      const high = levels.findIndex(([h]) => h > y);
      const [low, part] = levels[high < 0 ? levels.length - 1 : high - 1];
      const [top, other] = levels[high < 0 ? levels.length - 1 : high];
      const t = high < 0 ? 0 : (y - low) / (top - low);
      index.setXYZW(i, names[part], names[other], 0, 0);
      weight.setXYZW(i, 1 - t, t, 0, 0);
    }
  }
  geo.setAttribute("position", positions);
  geo.setAttribute("normal", normals);
  geo.setAttribute("skinIndex", index);
  geo.setAttribute("skinWeight", weight);
  geo.computeBoundingSphere();
  const garment = new T.SkinnedMesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  garment.name = "Hijab and abaya";
  garment.frustumCulled = false;
  garment.bind(skeleton, body.bindMatrix);
  body.parent.add(garment);
  // Under the loose skirt only the shoes and lower hems need rendering.
  const suit = actor.getObjectByName("Outfit_original");
  const outfit = (suit.geometry = suit.geometry.clone());
  const indices = outfit.index.array,
    points = outfit.attributes.position,
    keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    const y = (points.getY(a) + points.getY(b) + points.getY(c)) / 3;
    if (
      y < 0.365 ||
      (y > 1.04 && Math.abs(points.getX(a)) > 0.167) ||
      Math.abs(points.getX(a)) > 0.281
    )
      keep.push(a, b, c);
  }
  outfit.setIndex(keep);
  const head = (body.geometry = body.geometry.clone());
  const face = head.attributes.position;
  const visible = [];
  // Only the face and jaw show through the scarf opening.
  for (let i = 0; i < head.index.count; i += 3) {
    const a = head.index.getX(i),
      b = head.index.getX(i + 1),
      c = head.index.getX(i + 2);
    const y = (face.getY(a) + face.getY(b) + face.getY(c)) / 3;
    const z = (face.getZ(a) + face.getZ(b) + face.getZ(c)) / 3;
    if (y > 1.49 && y < 1.67 && z > -0.069) visible.push(a, b, c);
  }
  head.setIndex(visible);
  // Extend the teacher's brow-to-hairline distance inside the raised arch.
  // Its UVs stay on the skin portion of the face texture.
  for (let i = 0; i < face.count; i++) {
    const y = face.getY(i);
    if (y <= 1.629) continue;
    const lift = Math.min(0.057, (y - 1.629) * 1.65);
    face.setY(i, Math.min(1.695, y + lift));
    face.setX(i, face.getX(i) * (1 + lift * 0.88));
  }
  face.needsUpdate = true;
  head.computeVertexNormals();
}

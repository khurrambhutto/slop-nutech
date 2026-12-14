"""Blender 4.3 model library. Run through npm run assets, or in Blender's Python."""
import math
from math import cos, pi, sin
from pathlib import Path
from functools import lru_cache

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
material = bpy.data.materials.new("Baked albedo and contact light")
material.use_nodes = True
nodes = material.node_tree.nodes
attribute = nodes.new("ShaderNodeVertexColor")
attribute.layer_name = "Finish"
attribute.location = (-500, 250)
material.node_tree.links.new(attribute.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])


@lru_cache(maxsize=None)
def linear(hex_color):
    def channel(x):
        x /= 255
        return x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4
    return tuple(channel(int(hex_color[i:i+2], 16)) for i in (0, 2, 4))


# Work in the same Y-up metric coordinates as the C++ generator and Three.
def xyz(p):
    return Vector((p[0], -p[2], p[1]))


def rotation(rx=0, ry=0, rz=0):
    return Matrix.Rotation(ry, 3, 'Z') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(-rz, 3, 'Y')


def light_bake(mesh, colors):
    """One cosine-weighted hemisphere per unique corner, baked in linear space."""
    occluders = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                                     [list(f.vertices) for f in mesh.polygons])
    count = 18
    rays = []
    for j in range(count):
        a = j * 2.39996323
        r = math.sqrt((j+.5)/count)
        rays.append(Vector((r*cos(a), r*sin(a), math.sqrt(1-r*r))))
    ao = {}
    attrib = mesh.color_attributes.new(name="Finish", type="BYTE_COLOR", domain="CORNER")
    # Use the face centre to inset the sample slightly from coincident edges.
    normals = mesh.corner_normals
    out = []
    for f in mesh.polygons:
        pigment = linear(colors[f.material_index])
        for loop_index in f.loop_indices:
            vertex = mesh.loops[loop_index].vertex_index
            normal = normals[loop_index].vector
            key = (vertex, normal.to_tuple(2))
            if key not in ao:
                point = mesh.vertices[vertex].co.lerp(f.center, .035) + normal*.003
                basis = normal.to_track_quat('Z', 'Y')
                ambient = 0
                for ray in rays:
                    distance = occluders.ray_cast(point, basis @ ray, .56)[3]
                    if distance is not None:
                        ambient += (1-distance/.56)**1.5
                ao[key] = max(.22, 1.-.94*ambient/count)
            out.extend(c*ao[key] for c in pigment)
            out.append(1.)
    attrib.data.foreach_set("color", out)
    mesh.color_attributes.active_color = attrib
    mesh.materials.append(material)
    mesh.polygons.foreach_set("material_index", [0]*len(mesh.polygons))


class Part:
    """Build a single instancing prototype from disconnected editable solids."""
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.palette = {}
        self.bevels = {}

    def add(self, vertices, faces, color, radius=0, smooth=False):
        vs = [self.bm.verts.new(v) for v in vertices]
        slot = self.palette.setdefault(color, len(self.palette))
        for face in faces:
            f = self.bm.faces.new([vs[i] for i in face])
            f.material_index = slot
            f.smooth = smooth
        if radius:
            self.bevels.setdefault((radius, slot), []).extend(vs)

    def box(self, x,y,z, w,h,d, color, r=0, rx=0, ry=0, rz=0):
        origin, turn = xyz((x,y,z)), rotation(rx,ry,rz)
        vs = [origin+turn@xyz((a*w/2,b*h/2,c*d/2)) for b in (-1,1)
              for a,c in ((-1,1),(1,1),(1,-1),(-1,-1))]
        faces = [(3,2,1,0), (4,5,6,7)] + [(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
        self.add(vs, faces, color, min(r,.47*min(w,h,d)))

    def lathe(self, x,y,z, profile, color, n=16, rx=0, ry=0, rz=0, stretch=1):
        origin, turn = xyz((x,y,z)), rotation(rx,ry,rz)
        vs = [origin+turn@xyz((r*cos(2*pi*j/n),height,-stretch*r*sin(2*pi*j/n)))
              for r,height in profile for j in range(n)]
        top = len(vs)-n
        faces = [tuple(reversed(range(n))), tuple(range(top,top+n))]
        for k in range(0,top,n):
            for j in range(n):
                a,b = k+j,k+(j+1)%n
                faces.append((a,b,b+n,a+n))
        self.add(vs,faces,color,smooth=True)

    def rod(self, a,b,r, color, n=8):
        p,q = xyz(a),xyz(b)
        direction = (q-p).normalized()
        u = direction.orthogonal().normalized()*r
        v = direction.cross(u)
        vs = [base+u*cos(2*pi*i/n)+v*sin(2*pi*i/n) for base in (p,q) for i in range(n)]
        faces = [tuple(reversed(range(n))),tuple(range(n,n*2))]
        faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        self.add(vs,faces,color,smooth=True)

    def ball(self, x,y,z, w,h,d, color, rx=0, ry=0, rz=0, n=10):
        angles = [i*pi/6 for i in range(7)]
        self.lathe(x,y,z,[(max(.0004,w*sin(a)/2),-h*cos(a)/2) for a in angles],
                   color,n,rx,ry,rz,d/w)

    def finish(self, category):
        bm = self.bm
        for (radius, slot), verts in self.bevels.items():
            edges = {edge for v in verts for edge in v.link_edges}
            result = bmesh.ops.bevel(bm,geom=verts+list(edges),offset=radius,material=slot,
                                     segments=3 if radius>.032 else 2,profile=.5,
                                     affect='EDGES', clamp_overlap=True)
            for face in result["faces"]:
                face.smooth = True
        bm.normal_update()
        for edge in bm.edges:
            if edge.is_manifold and edge.calc_face_angle() > .94:
                edge.smooth = False
        mesh = bpy.data.meshes.new(self.name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        light_bake(mesh,list(self.palette))
        obj = bpy.data.objects.new(self.name,mesh)
        if category not in bpy.data.collections:
            scene.collection.children.link(bpy.data.collections.new(category))
        bpy.data.collections[category].objects.link(obj)
        print(self.name, len(mesh.loop_triangles), "triangles", flush=True)


def procedural(name, category):
    part = Part(name)
    vertices = []
    # The OBJ material codes are palette keys. Each n-gon keeps its original colour.
    with (BUILD/(name+".obj")).open() as src:
        bm = part.bm
        for line in src:
            token,*fields = line.split()
            if token == 'v':
                vertices.append(bm.verts.new(xyz(tuple(map(float,fields)))))
            elif token == 'usemtl':
                index = part.palette.setdefault(fields[0],len(part.palette))
            else:
                face = bm.faces.new([vertices[int(i)-1] for i in fields])
                face.material_index = index
    part.finish(category)


def save():
    # Arrange an editable showroom in the source .blend. Game meshes export at
    # the origin, so a node can be reused at any campus position.
    x,y,row = 0,0,0
    for obj in list(scene.objects):
        low,high = map(Vector,(obj.bound_box[0], obj.bound_box[6]))
        if x > 17:
            x,y,row=0,y+row+1.4,0
        obj.location=(x-low.x,y-low.y,0)
        x += high.x-low.x+1.4
        row=max(row,high.y-low.y)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='VERTEX'
            space.shading.light='STUDIO'
            space.overlay.show_floor=False
            space.region_3d.view_location=(10,8,2)
            space.region_3d.view_distance=36
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"Campus.blend"),compress=True)
    for obj in scene.objects:
        obj.location=(0,0,0)
    bpy.ops.export_scene.gltf(filepath=str(BUILD/"campus.glb"),export_format="GLB",
                              export_yup=True,export_normals=True,export_texcoords=False,
                              export_vertex_color="ACTIVE",export_materials='NONE',
                              export_active_vertex_color_when_no_material=True,
                              export_animations=False,export_cameras=False,export_lights=False)

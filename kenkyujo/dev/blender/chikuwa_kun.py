"""ちくわ君（敵）のモデルを Web 用に軽くする（β0.14.0。2026-12-25 に作り方を変えた）。
開発者が Meshy で作った GLB（約 25MB・41 万三角形・画像 3 枚）から、三角形を減らした体を作り、もとの細かい見た目を新しい画像に焼く。
使い方：/tmp/bl/bvenv/bin/python dev/blender/chikuwa_kun.py <元の GLB> <出力フォルダ> [三角形の目標=36000] [色の画像の大きさ=2048]
出力：<出力フォルダ>/chikuwa_kun.glb（このあと chikuwa_rig.py で骨を入れて chikuwa_kun_rig.glb にする）
前の版は、同じ位置の点が UV のつなぎ目ごとに分かれたまま減らしたので、つなぎ目が口のまわりと体じゅうで開いて細い割れ目になっていた。
 1. 同じ位置の点を 1 つにする（溶接）→ 開いたふちが 0 になる
 2. 口（歯）のまわりを細かく残して減らす → 割れない
 3. もとの UV は細切れで、減らすと絵がずれるので、UV を作り直し、もとの形から色・法線を焼きうつす（歯の絵もくっきりする）"""
import bpy, bmesh, sys, math, os, time
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SRC, OUT = a[0], a[1]; TARGET = int(a[2]) if len(a) > 2 else 36000; RES = int(a[3]) if len(a) > 3 else 2048
os.makedirs(OUT, exist_ok=True); T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
hi = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
bpy.context.view_layer.objects.active = hi; hi.select_set(True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
zmin = min(v.co.z for v in hi.data.vertices)           # 足もとを原点に（Blender の Z が上、正面は -Y）
for v in hi.data.vertices: v.co.z -= zmin
def openings(me):
    bm = bmesh.new(); bm.from_mesh(me); n = sum(e.is_boundary for e in bm.edges); bm.free(); return n
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = 'chikuwa_kun'; bpy.context.scene.collection.objects.link(lo)
bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(lo.data); bm.free()
tris = sum(len(p.vertices) - 2 for p in lo.data.polygons)
# 口のまわりは細かく残す（重みの大きい所ほど減らす）
g = lo.vertex_groups.new(name='dec'); co = np.array([v.co[:] for v in lo.data.vertices])
d = np.sqrt((co[:, 0] / .36) ** 2 + ((co[:, 2] - 1.33) / .44) ** 2); w = np.where(co[:, 1] < 0, np.clip((d - .75) / .5, .0, 1), 1.) * .75 + .25
for q in np.unique(np.round(w, 2)): g.add(np.where(np.round(w, 2) == q)[0].tolist(), float(q), 'REPLACE')
md = lo.modifiers.new('dec', 'DECIMATE'); md.ratio = min(1, TARGET / tris); md.vertex_group = 'dec'; md.vertex_group_factor = 1.0; md.use_collapse_triangulate = True
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo
bpy.ops.object.modifier_apply(modifier='dec'); lo.vertex_groups.clear()
me_ = lo.data; print('mouth verts', sum(1 for v in me_.vertices if v.co.y < 0 and (v.co.x/.3)**2+((v.co.z-1.33)/.36)**2 < 1), 'of', len(me_.vertices))
print('open edges: src', openings(hi.data), '-> new', openings(lo.data), 'tris', tris, '->', sum(len(p.vertices) - 2 for p in lo.data.polygons), round(time.time() - T0), 's')
# UV を作り直す
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='UVMap')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.002, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.shade_smooth()
# 焼きうつし（選んだもの＝もとの形 → いまのもの＝減らした形）
m = bpy.data.materials.new('Material_0'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links
lo.data.materials.clear(); lo.data.materials.append(m)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; sc.cycles.device = 'CPU'
bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = False; bk.use_selected_to_active = True; bk.cage_extrusion = .012; bk.max_ray_distance = .03; bk.margin = 6
# もとの材質の金属を 0 にして、色がそのまま焼けるようにする
hm = hi.data.materials[0]; hb = [n for n in hm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
for l in list(hb.inputs['Metallic'].links): hm.node_tree.links.remove(l)
hb.inputs['Metallic'].default_value = 0
hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
imgs = {}
for kind, res in (('DIFFUSE', RES), ('NORMAL', RES // 2)):
    im = bpy.data.images.new(f'ck_{kind}', res, res)
    if kind == 'NORMAL': im.colorspace_settings.name = 'Non-Color'
    t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t
    bpy.ops.object.bake(type=kind); imgs[kind] = im; print('baked', kind, round(time.time() - T0), 's')
b = N['Principled BSDF']; N.clear() if False else None
for n in [n for n in N if n.type == 'TEX_IMAGE']: N.remove(n)
t1 = N.new('ShaderNodeTexImage'); t1.image = imgs['DIFFUSE']; L.new(t1.outputs['Color'], b.inputs['Base Color'])
t2 = N.new('ShaderNodeTexImage'); t2.image = imgs['NORMAL']; nm = N.new('ShaderNodeNormalMap'); L.new(t2.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs[0], b.inputs['Normal'])
b.inputs['Roughness'].default_value = .55; b.inputs['Metallic'].default_value = 0
bpy.data.objects.remove(hi)
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/chikuwa_kun.glb', export_format='GLB', use_selection=True, export_apply=True,
                          export_yup=True, export_image_format='JPEG', export_jpeg_quality=80)
print('size', os.path.getsize(f'{OUT}/chikuwa_kun.glb'), 'dim', tuple(round(x, 3) for x in lo.dimensions))

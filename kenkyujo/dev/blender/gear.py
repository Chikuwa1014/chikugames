"""サイレント夜：拾う装備・電池・バケツ（2026-12-25。前はただの箱・板・円柱だった）。
使い方: /tmp/bl/bvenv/bin/python gear.py <出力フォルダ>（ONLY=gear_run などで 1 つだけ）
単位 m・床 Z=0・原点は足元の中心・正面（つま先・えり）は Blender の -Y。どれも、床か机に置いてある姿。
 gear_run     : ランニングシューズ 1 足（はき口・ひも・三本でない波の線・厚い底）
 gear_boots   : 長靴 1 足（ゴム。はき口の中が見える・ふちの帯・溝のある底）
 gear_coat    : たたんだ白衣（えり・前立てとボタン・胸ポケットとペン・名札）
 gear_lamp    : ヘッドランプ（布のバンド・本体・反射する皿とレンズ）
 gear_omamori : お守り（赤い布の袋・金の文字の札・白いひもの結び）
 gear_bat     : 単一電池 2 本（金色の頭・黒と赤の胴・端子）
 bucket       : 監禁部屋のブリキのバケツ（中が空・ふちの巻き・胴の輪・針金の取っ手）
"""
import sys, os, math, random
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from props import *
from furniture import tube, wire, lump, joinw
import numpy as np

def lin(h): return hexc(h)

def surf(name, rows, m, closed=True, caps=(False, False), ang=50, uv=False):
    """rows（同じ点の数の輪の列）をつないだ面"""
    n = len(rows[0]); vs = [tuple(p) for r in rows for p in r]; fs = []
    for i in range(len(rows) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n; fs.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if caps[0]: fs.append(tuple(range(n)))
    if caps[1]: fs.append(tuple(reversed(range((len(rows) - 1) * n, len(rows) * n))))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if uv:
        l = me.uv_layers.new()
        for p in me.polygons:
            js = [me.loops[li].vertex_index % n for li in p.loop_indices]; wrap = closed and max(js) - min(js) > 1
            for li in p.loop_indices:
                v = me.loops[li].vertex_index; j = v % n
                l.data[li].uv = ((j if not (wrap and j == 0) else n) / (n if closed else n - 1), v // n / (len(rows) - 1))
    bpy.context.view_layer.objects.active = ob
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(ang)); return ob

def img_mat(name, im, rough=.6, metal=0.):
    p = f'/tmp/{name}.png'; im.save(p); bi = bpy.data.images.load(p, check_existing=False); bi.pack()
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bi; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m

def spline(keys, t):
    """keys＝[(t, 値…)] をなめらかに補間"""
    ts = [k[0] for k in keys]; i = max(0, min(len(ts) - 2, next((q for q in range(len(ts) - 1) if t <= ts[q + 1]), len(ts) - 2)))
    u = (t - ts[i]) / (ts[i + 1] - ts[i]); u = max(0, min(1, u)); out = []
    for c in range(1, len(keys[0])):
        p1, p2 = keys[i][c], keys[i + 1][c]; p0 = keys[max(i - 1, 0)][c]; p3 = keys[min(i + 2, len(keys) - 1)][c]
        out.append(.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    return out

def move(objs, loc, rz=0., rx=0., ry=0.):
    from mathutils import Matrix
    M4 = Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    for o in objs: o.matrix_world = M4 @ o.matrix_world

# 足の形：t＝0 かかと 〜 1 つま先。y は -Y へ。（半分の幅・中心の横ずれ）
FOOT = [(0, .012, 0), (.04, .026, 0), (.15, .034, 0), (.35, .033, .002), (.55, .038, .003), (.75, .045, .0), (.9, .037, -.006), (.97, .022, -.009), (1, .008, -.010)]
def foot_ring(z, L, grow, side, n=36):
    """高さ z の、足の形の輪（かかと→外→つま先→内）"""
    pts = []
    for j in range(n):
        a = 2 * math.pi * j / n; t = (1 - math.cos(a)) / 2; w, cx = spline(FOOT, t)
        w = max(w, .004) + grow; s = 1 if a <= math.pi else -1
        pts.append((side * (cx + s * w * min(1, (abs(math.sin(a)) * 1.6) ** .5 if abs(math.sin(a)) < .6 else 1)), (.5 - t) * L * (1 + grow * 6), z))
    return pts

def shoe(side):
    L = .27; obs = []
    white = bpy.data.materials['g_sole']; blue = bpy.data.materials['g_blue']; dk = bpy.data.materials['g_dark']; lace = bpy.data.materials['g_lace']; acc = bpy.data.materials['g_acc']
    obs.append(surf('outsole', [foot_ring(0, L, .002, side), foot_ring(.007, L, .003, side)], dk, caps=(True, True), ang=30))
    r = [foot_ring(.007, L, .0035, side), foot_ring(.016, L, .0065, side), foot_ring(.026, L, .004, side), foot_ring(.03, L, .000, side)]
    for row in r[2:]:                      # 中敷きの底：かかと側を厚く
        for j, p in enumerate(row): row[j] = (p[0], p[1], p[2] + .008 * max(0, (p[1] + .02) / (L / 2)))
    obs.append(surf('midsole', r, white, caps=(False, True)))
    # 甲：断面を かかと→つま先 に並べる（下は底のふち、上は甲の高さ。はき口は切りぬく）
    HT = [(0, .086), (.08, .094), (.2, .09), (.34, .086), (.45, .086), (.6, .07), (.75, .053), (.88, .043), (.96, .034), (1, .026)]
    rows = []; nt, na = 44, 24; openT = .47; rimL, rimR = [], []
    for i in range(nt + 1):
        t = i / nt; w, cx = spline(FOOT, .015 + t * .975); h, = spline(HT, t); w = max(w, .008) + .001; row = []
        y = (.5 - (.015 + t * .975)) * L
        base = .026 + .008 * max(0, (y + .02) / (L / 2))
        o = max(0, math.sin(math.pi * min(1, t / openT))) ** .55 if t < openT else 0; lim = math.pi / 2 - .66 * o      # はき口：左右の面をここで止める
        for k in range(na):
            a = math.pi * k / (na - 1); a = min(a, lim) if k < na // 2 else max(a, math.pi - lim); c, s = math.cos(a), math.sin(a)
            x = w * math.copysign(abs(c) ** .62, c); z = base + (h - base) * s ** .72
            if t < openT + .02: x *= 1 - .25 * max(0, s - .3) * (1 - t)     # 足首へすぼめる
            row.append((side * (cx + x), y, z))
        rows.append(row)
        if t <= openT + .5 / nt: rimL.append(Vector(row[na // 2 - 1])); rimR.append(Vector(row[na // 2]))
    ob = surf('upper', rows, blue, closed=False)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if {v.index % na for v in f.verts} == {na // 2 - 1, na // 2} and min(v.index // na for v in f.verts) < openT * nt - .5 and f.calc_area() > 1e-7]
    bmesh.ops.delete(bm, geom=kill, context='FACES'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); obs.append(ob)
    rim = rimL + list(reversed(rimR)); rim = [p for q, p in enumerate(rim) if q == 0 or (p - rim[q - 1]).length > .0015]
    cr = wire('collar', rim + [rim[0]], .0042, lin('#1b2230')); obs.append(cr)
    md = ob.modifiers.new('s', 'SOLIDIFY'); md.thickness = .003; md.offset = -1; md.use_rim = True
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='s')
    ins = [[(p[0] * .9, p[1] * .72 + .03, z) for p in foot_ring(z, L, -.002, side)] for z in (.034, .0365)]
    obs.append(surf('insole', ins, dk, caps=(False, True)))
    def top(t, u=0.):                       # 甲の上の点（u＝横 -1〜1）
        w, cx = spline(FOOT, .015 + t * .975); h, = spline(HT, t); y = (.5 - (.015 + t * .975)) * L; base = .026
        a = math.pi / 2 - u * 1.0; c, s = math.cos(a), math.sin(a)
        return Vector((side * (cx + (w + .001) * math.copysign(abs(c) ** .62, c)), y, base + (h - base) * s ** .72 + .0028))
    obs.append(surf('tongue', [[top(t, u) + Vector((0, 0, .001 + (.013 if t < .47 else 0))) for u in (-.32, -.16, 0, .16, .32)] for t in (.43, .47, .52, .6, .68)], dk, closed=False))
    for i in range(5):                      # ひも
        t = .505 + i * .043; a, b = top(t, -.42), top(t + (.02 if i % 2 else 0), .42); c = top(t + .008, 0) + Vector((0, 0, .003))
        obs += [tube('lc', a, c, .0026, lace, 6), tube('lc', c, b, .0026, lace, 6)]
    kn = top(.485, 0) + Vector((0, 0, .008))
    for s in (-1, 1):                        # ちょう結び
        lp = [kn, kn + Vector((s * .02, .006, .008)), kn + Vector((s * .034, .0, .0)), kn + Vector((s * .024, -.008, -.004)), kn]
        for p, q in zip(lp, lp[1:]): obs.append(tube('bow', p, q, .0022, lace, 5))
        obs.append(tube('tail', kn, kn + Vector((s * .02, -.028, -.012)), .0022, lace, 5))
    for s in (-1, 1):                        # 横の波の線・かかとの当て
        pts = []
        for i in range(9):
            t = .2 + i * .052; w, cx = spline(FOOT, .015 + t * .975); y = (.5 - (.015 + t * .975)) * L; z = .05 + .009 * math.sin(i / 8 * 5.5); h, = spline(HT, t)
            sn = min(1, ((z - .026) / (h - .026))) ** (1 / .72); c = math.cos(math.asin(sn)); k = 1 - .25 * max(0, sn - .3) * (1 - t) if t < .49 else 1
            pts.append(Vector((side * (cx + s * k * ((w + .001) * c ** .62)) + s * side * .0012, y, z)))
        obs.append(surf('wave', [[p + Vector((0, 0, -.005 * (1 - abs(i - 4) / 6))), p + Vector((0, 0, .005 * (1 - abs(i - 4) / 6)))] for i, p in enumerate(pts)], acc, closed=False))
    return obs

def gear_run():
    reset(); mat('g_sole', lin('#dcdad2'), .7); mat('g_blue', lin('#2f5c9e'), .8); mat('g_dark', lin('#1b2230'), .85); mat('g_lace', lin('#e8e6de'), .8); mat('g_acc', lin('#e8eef6'), .5)
    move(shoe(-1), (-.062, .01, 0), math.radians(-5)); move(shoe(1), (.066, -.025, 0), math.radians(11))
    export('gear_run'); preview('gear_run', .8, (0, 0, .05), -40, 32)

def boot(side):
    L = .285; rub = bpy.data.materials['g_rub']; band = bpy.data.materials['g_band']; dk = bpy.data.materials['g_dark']; obs = []
    obs.append(surf('sole', [foot_ring(0, L, .004, side), foot_ring(.016, L, .006, side)], dk, caps=(True, True), ang=30))
    for i in range(9): obs.append(cube('tread', (.1 if 2 < i < 8 else .075, .008, .016), (0, .115 - i * .029, .0085), dk, 0))
    n = 36; rows = [foot_ring(.016, L, .003, side), foot_ring(.028, L, .004, side)]
    # 甲：高さごとに、つま先側をちぢめて足首へ → 筒
    for z, front, wk in ((.05, .985, 1.0), (.066, .93, .98), (.08, .84, .95), (.094, .74, .93), (.11, .64, .93), (.13, .565, .95), (.16, .53, 1.0)):
        r = foot_ring(z, L, .003, side)
        out = []
        for x, y, zz in r:
            t = .5 - y / L; t2 = t * front / 1.0 if t > 0 else t; out.append((x * wk, (.5 - t2) * L, zz + (.0)))
        rows.append(out)
    cyc = (.5 - .27) * L
    for z, rx, ry in ((.2, .048, .064), (.25, .054, .068), (.3, .057, .071), (.335, .058, .072), (.34, .0605, .0745), (.352, .0605, .0745), (.354, .057, .071)):
        rows.append([(side * math.sin(2 * math.pi * j / n) * rx * 1.0, cyc + math.cos(2 * math.pi * j / n) * ry, z + .008 * math.cos(2 * math.pi * j / n) * (z > .3)) for j in range(n)])
    k = len(rows) - 4; obs.append(surf('boot', rows[:k + 1], rub)); obs.append(surf('rim', rows[k:], band))
    inn = [[(p[0] * .95, cyc + (p[1] - cyc) * .95, p[2] - .001) for p in rows[-1]]] + [[(side * math.sin(2 * math.pi * j / n) * .05, cyc + math.cos(2 * math.pi * j / n) * .063, z) for j in range(n)] for z in (.3, .215)]
    obs.append(surf('inner', inn, dk, caps=(False, True)))
    obs.append(surf('toecap', [[(p[0] * 1.03, p[1] * 1.012 - .0005, p[2]) for p in r[9:28]] for r in rows[1:5]], band, closed=False))
    return obs

def gear_boots():
    reset(); mat('g_rub', lin('#33503c'), .32); mat('g_band', lin('#c9a63a'), .4); mat('g_dark', lin('#141614'), .8)
    move(boot(-1), (-.075, 0, 0), math.radians(-4)); move(boot(1), (.082, -.02, 0), math.radians(9))
    export('gear_boots'); preview('gear_boots', 1.35, (0, 0, .17), -40, 24)

def gear_coat():
    reset(); random.seed(3); cl = mat('g_cloth', lin('#e3e5e2'), .9); cl2 = mat('g_cloth2', lin('#cfd3d1'), .95); dk = mat('g_dark', lin('#1d2126'), .5); bt = mat('g_btn', lin('#f4f3ee'), .35); blue = mat('g_tagblue', lin('#2a6fc0'), .45); wh = mat('g_tagw', lin('#f3f4f2'), .5); st = mat('g_clip', lin('#a9afb3'), .35, .8)
    def layer(name, w, d, z0, h, sd, m, seg=26, dome=.012, off=(0, 0)):
        """たたんだ布の 1 枚：角が丸く、ふちがふくらみ、うすいしわのある板"""
        rows = []; prof = [(-.0, 0), (.35, -.004), (.7, -.004), (1, 0)]
        def edge(a, k):
            c, s = math.cos(a), math.sin(a); e = .16
            x = w / 2 * math.copysign(abs(c) ** e, c); y = d / 2 * math.copysign(abs(s) ** e, s)
            wob = 1 + .010 * math.sin(3 * a + sd) + .007 * math.sin(7 * a + sd * 2); return x * k * wob + off[0], y * k * wob + off[1]
        nA = 72
        for u, k in ((0, .97), (.25, 1.0), (.6, 1.005), (.9, .985)):
            rows.append([(*edge(2 * math.pi * j / nA, k), z0 + h * u) for j in range(nA)])
        for q in range(1, 9):
            k = .985 * (1 - q / 8) + .0001 * q
            row = []
            for j in range(nA):
                x, y = edge(2 * math.pi * j / nA, k); rr = 1 - k
                row.append((x, y, z0 + h + dome * min(1, rr * 2.2) + .0035 * math.sin(x * 23 + y * 9 + sd) * min(1, rr * 4) + .0025 * math.sin(y * 41 - x * 13 + sd * 3) * min(1, rr * 4)))
            rows.append(row)
        return surf(name, rows, m, caps=(True, False), ang=70)
    layer('l0', .36, .44, .0, .016, 1.1, cl2); layer('l1', .352, .432, .019, .016, 2.7, cl, off=(.004, -.003)); top = layer('l2', .345, .425, .038, .016, 4.2, cl, off=(-.003, 0))
    Z = .066
    def patch(name, pts, m, th=.004, z=Z):
        vs = [(x, y, z + zz) for x, y, zz in pts]; n = len(vs); vs2 = [(x, y, z + zz - th) for x, y, zz in pts]
        me = bpy.data.meshes.new(name); me.from_pydata(vs + vs2, [], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]); me.update()
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        bpy.context.view_layer.objects.active = ob; return finish(ob, m, .0015)
    # えり（上＝+Y 側）：首のうしろの帯と、開いた下えり 2 枚
    patch('neck', [(-.05, .19, .004), (.05, .19, .004), (.035, .13, .001), (0, .06, 0), (-.035, .13, .001)], cl2, .003, Z - .001)
    for s in (-1, 1):
        patch('collar', [(s * .012, .207, .013), (s * .075, .2, .012), (s * .098, .15, .006), (s * .055, .128, .008), (s * .032, .165, .012)], cl, .006)
        patch('lapel', [(s * .055, .134, .006), (s * .092, .105, .004), (s * .07, .02, .003), (s * .004, -.02, .003), (s * .03, .10, .005)], cl, .005)
    cube('placket', (.026, .185, .004), (.004, -.115, Z + .0005), cl, .0015)
    for y in (-.045, -.105, -.165): cyl('btn', .0072, .004, (.004, y, Z + .004), bt, seg=14, bevel=.001)
    cube('pocket', (.082, .088, .005), (.098, -.04, Z), cl, .0015); cube('pkhem', (.082, .012, .0065), (.098, .0, Z), cl2, .001)
    tube('pen', (.118, -.035, Z + .006), (.118, .026, Z + .006), .0042, dk, 8); cube('penclip', (.003, .032, .002), (.118, .008, Z + .0105), st, 0)
    cube('tag', (.062, .04, .004), (-.095, -.03, Z + .002), wh, .001); cube('tagtop', (.062, .012, .0046), (-.095, -.0165, Z + .002), blue, .001)
    cube('photo', (.015, .019, .0047), (-.115, -.0365, Z + .002), mat('g_photo', lin('#8a7a6c'), .6), 0)
    for y in (-.032, -.039): cube('ln', (.03, .003, .0047), (-.087, y, Z + .002), dk, 0)
    cube('clip', (.016, .014, .005), (-.095, -.006, Z + .003), st, .001)
    export('gear_coat'); preview('gear_coat', 1.05, (0, 0, .03), -30, 48)

def gear_lamp():
    reset(); bd = mat('g_band', lin('#30343a'), .9); st = mat('g_stripe', lin('#c8862a'), .8); bk = mat('g_body', lin('#1a1c1f'), .45); sv = mat('g_refl', lin('#d8dde0'), .15, 1.); org = mat('g_org', lin('#d07a20'), .4)
    ls = mat('g_lens', lin('#dfeaf2'), .05); b = ls.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*lin('#8fa6b8'), 1); b.inputs['Emission Strength'].default_value = .35
    n = 56
    def ring(rx, ry, z, k=1.):
        return [(math.cos(2 * math.pi * j / n) * rx * k, math.sin(2 * math.pi * j / n) * ry * k + .004 * math.sin(6 * math.pi * j / n), z + .004 * math.sin(4 * math.pi * j / n + .6)) for j in range(n)]
    A, C = .088, .1
    surf('band', [ring(A, C, .003), ring(A, C, .031), ring(A, C, .031, .975), ring(A, C, .003, .975), ring(A, C, .003)], bd, ang=40)
    surf('stripe', [ring(A, C, .013, 1.006), ring(A, C, .021, 1.006)], st)
    cube('slider', (.008, .022, .034), (A + .002, .03, .018), bk, .002); cube('slider2', (.008, .022, .034), (-A - .002, .03, .018), bk, .002)
    y = -C - .004
    cube('plate', (.062, .012, .044), (0, y, .024), bk, .005); cube('body', (.054, .03, .038), (0, y - .02, .027), bk, .007)
    cyl('bezel', .0205, .016, (0, y - .04, .027), org, rot=(math.pi / 2, 0, 0), seg=28, bevel=.002)
    cyl('refl', .0165, .002, (0, y - .0485, .027), sv, rot=(math.pi / 2, 0, 0), seg=28, bevel=0); cyl('lens', .0085, .004, (0, y - .049, .027), ls, rot=(math.pi / 2, 0, 0), seg=20, bevel=.001)
    cyl('sw', .006, .004, (.014, y - .02, .0475), org, seg=12, bevel=.001); cube('batt', (.05, .022, .034), (0, C + .012, .02), bk, .006)
    export('gear_lamp'); preview('gear_lamp', .62, (0, -.02, .02), -35, 34)

def omamori_img():
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
    W, H = 256, 384; im = Image.new('RGB', (W, H), (166, 26, 34)); d = ImageDraw.Draw(im)
    for r in range(0, 13):                    # 金らん風：青海波
        for q in range(-1, 9):
            cx, cy = q * 32 + (r % 2) * 16, r * 32 + 16
            for R in (15, 10, 5): d.arc((cx - R, cy - R, cx + R, cy + R), 180, 360, fill=(204, 142, 52), width=1)
    d.rectangle((84, 92, 172, 330), fill=(238, 226, 196), outline=(196, 150, 60), width=5)
    f = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 66)
    for i, ch in enumerate('お守り'): d.text((128, 136 + i * 74), ch, font=f, fill=(120, 20, 24), anchor='mm', stroke_width=2, stroke_fill=(120, 20, 24))
    return im.filter(ImageFilter.GaussianBlur(.4))

def gear_omamori():
    reset(); cloth = img_mat('g_omamori', omamori_img(), .75); cord = mat('g_cord', lin('#efe9dc'), .8); gold = mat('g_gold', lin('#c8973a'), .35, .7); red = mat('g_red', lin('#8e161e'), .8)
    w, h, th = .052, .078, .011; na, nh = 25, 19
    def outline(v):                          # 上のかどを斜めに落とした袋の幅
        return w / 2 * (1 if v < .74 else 1 - (v - .74) / .26 * .5)
    obs = []
    for sgn, m in ((-1, cloth), (1, red)):
        rows = []
        for i in range(nh):
            v = i / (nh - 1); ww = outline(v)
            rows.append([(ww * (2 * j / (na - 1) - 1) * (1 + .012 * math.sin(v * 20)), sgn * th / 2 * (max(0, 1 - abs(2 * j / (na - 1) - 1) ** 3.2) ** .6) * (max(0, 1 - abs(2 * v - 1) ** 5) ** .6), (v - .5) * h) for j in range(na)])
        ob = surf('bag', rows, m, closed=False, ang=80); l = ob.data.uv_layers.new()
        for lp in ob.data.loops:
            co = ob.data.vertices[lp.vertex_index].co; l.data[lp.index].uv = (co.x / w + .5, co.z / h + .5)
        obs.append(ob)
    top = h / 2 - .008
    obs.append(torus('eye', .0032, .0011, (0, -.0052, top), gold, rot=(math.pi / 2, 0, 0)))
    def cordl(name, pts, r=.0014): obs.append(wire(name, pts, r, lin('#efe9dc')))
    y = -.0075                                # 二重叶（ふたえかのう）結びふうの 4 つの輪と、たれ・上の輪
    for a in (0, 90, 180, 270):
        ar = math.radians(a + 45); c, s = math.cos(ar), math.sin(ar)
        cordl('cord_lp', [(c * q * .013 - s * k * .0045 * math.sin(q * math.pi), y - .0008 * math.sin(q * 3), top - .006 + s * q * .013 + c * k * .0045 * math.sin(q * math.pi)) for k in (1, -1) for q in ([i / 6 for i in range(7)] if k == 1 else [1 - i / 6 for i in range(7)])])
    obs.append(lump('knot', (0, y, top - .006), .0036, 1, .6, 1, 2.2, .1, 2)); obs[-1].data.materials.append(cord)
    for s in (-1, 1): cordl('cord_tail', [(s * .001, y, top - .008), (s * .006, y - .001, top - .02), (s * .007, y - .0005, top - .034)])
    cordl('cord_top', [(math.sin(q / 14 * 2 * math.pi) * .011, .0 + .002 * math.sin(q / 14 * 6.28), top + .001 + .021 * (1 - math.cos(q / 14 * 2 * math.pi))) for q in range(15)], .0016)
    move(obs, (0, 0, .0075), math.radians(12), rx=math.radians(-90))      # 表を上にして寝かせる
    export('gear_omamori'); preview('gear_omamori', .3, (0, 0, .01), 0, 52)

def bat_img():
    from PIL import Image, ImageDraw, ImageFont
    W, H = 512, 256; im = Image.new('RGB', (W, H), (26, 27, 30)); d = ImageDraw.Draw(im)
    d.rectangle((0, 178, W, H), fill=(190, 128, 46)); d.rectangle((0, 172, W, 178), fill=(235, 225, 200)); d.rectangle((0, 0, W, 12), fill=(190, 128, 46))
    f = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 46); f2 = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', 22)
    im = im.transpose(Image.FLIP_TOP_BOTTOM); d = ImageDraw.Draw(im)
    for x in (0, 256):
        d.text((x + 128, 118), 'アルカリ', font=f, fill=(240, 236, 224), anchor='mm', stroke_width=1); d.text((x + 128, 164), '単1形  1.5V', font=f2, fill=(224, 176, 88), anchor='mm')
        d.text((x + 128, 210), '（−）', font=f2, fill=(200, 200, 196), anchor='mm'); d.text((x + 128, 46), '（＋）', font=f2, fill=(40, 26, 10), anchor='mm')
    return im

def gear_bat():
    reset(); lab = img_mat('g_batlabel', bat_img(), .35, .1); sv = mat('g_tin', lin('#c4c8ca'), .3, .9); dk = mat('g_ring', lin('#121314'), .5)
    def one():
        R, H, n = .0165, .061, 32; ring = lambda r, z: [(math.sin(2 * math.pi * j / n) * r, -math.cos(2 * math.pi * j / n) * r, z) for j in range(n)]
        o = [surf('lab', [ring(R, .0015), ring(R, H - .0015)], lab, uv=True), surf('bot', [ring(R, .0015), ring(R - .001, 0), ring(R * .72, 0), ring(R * .7, .0008)], sv, caps=(False, True)),
             surf('top', [ring(R, H - .0015), ring(R - .001, H), ring(R * .8, H), ring(R * .78, H - .001), ring(R * .36, H - .001), ring(R * .34, H + .003), ring(R * .28, H + .0036)], sv, caps=(False, True)),
             surf('seal', [ring(R * .55, H - .0004), ring(R * .4, H - .0004)], dk)]
        return o
    a = one(); move(a, (-.005, .026, .0165), math.radians(78), rx=math.radians(90)); 
    b = one(); move(b, (.03, -.045, .0165), math.radians(100), rx=math.radians(90))
    export('gear_bat'); preview('gear_bat', .3, (0, 0, .015), -20, 40)

def bucket():
    reset(); m = M(); n = 40; R0, R1, H = .125, .165, .3; tin = m['steel']
    ring = lambda r, z: [(math.cos(2 * math.pi * j / n) * r, math.sin(2 * math.pi * j / n) * r, z) for j in range(n)]
    rr = lambda z: R0 + (R1 - R0) * z / H
    prof = [(R0 + .003, 0), (R0 + .003, .012), (rr(.012), .014)]
    for zc in (.09, .2): prof += [(rr(zc - .008), zc - .008), (rr(zc) + .0035, zc - .003), (rr(zc) + .0035, zc + .003), (rr(zc + .008), zc + .008)]
    prof += [(R1, H - .008), (R1 + .005, H - .004), (R1 + .005, H + .002), (R1, H + .004), (R1 - .003, H)]
    prof += [(rr(z) - .003, z) for z in (.2, .1, .015)]
    p = [surf('body', [ring(r, z) for r, z in prof], tin, caps=(True, True), ang=40)]
    for s in (-1, 1): p.append(cube('ear', (.006, .034, .04), (s * (R1 + .003), 0, H - .03), tin, .002)); p.append(cyl('rivet', .005, .01, (s * (R1 + .006), 0, H - .03), tin, rot=(0, math.pi / 2, 0), seg=10, bevel=0))
    joinw(p, 'mat_bucket', hexc('#878d8f'), 512, k=2.4, hmax=.4, less=.12, grime=('#1c1812', '#5a4a34'), streak=.7)
    pts = [Vector((math.cos(a) * (R1 + .008), -math.sin(a) * .155, H - .03 + math.sin(a) * .035)) for a in [math.pi * i / 16 for i in range(17)]]      # 取っ手：手前にたおれてふちにかかる
    for a, b in zip(pts, pts[1:]): tube('bail', a, b, .0032, m['steel'], 6)
    a, b = pts[7] + Vector((-.012, 0, 0)), pts[9] + Vector((.012, 0, 0)); tube('grip', (-.045, pts[8].y, pts[8].z), (.045, pts[8].y, pts[8].z), .0085, mat('g_wood', hexc('#7a5636'), .8), 10)
    cyl('water', rr(.05) - .004, .004, (0, 0, .05), mat('g_water', hexc('#171b18'), .06), seg=32, bevel=0)
    export('bucket'); preview('bucket', 1.15, (0, 0, .15), -35, 30)

if __name__ == '__main__':
    for f in (gear_run, gear_boots, gear_coat, gear_lamp, gear_omamori, gear_bat, bucket):
        if not os.environ.get('ONLY') or f.__name__ in os.environ['ONLY'].split(','): f()

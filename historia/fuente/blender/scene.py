"""Salón de escuela para la página de Palmada. Todo modelado por código; luz HDR de Poly Haven (CC0)."""
import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import bpy, math, random, sys
from mathutils import Vector
W, L, H = 7.0, 8.0, 3.0
HD = RAIZ+'hdr/'
random.seed(4)
S = bpy.context.scene

def srgb(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)

class M:
    """Small helper to write node materials."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.t = s.m.node_tree; s.p = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED')
        s.co = s.n('ShaderNodeTexCoord').outputs['Object']
    def n(s, kind, **kw):
        n = s.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def noise(s, scale, detail=6, rough=.6, vec=None, stretch=None):
        n = s.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        v = vec or s.co
        if stretch:
            mp = s.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; s.link(v, mp.inputs[0]); v = mp.outputs[0]
        s.link(v, n.inputs['Vector']); return n.outputs[0]
    def ramp(s, fac, a, b, ca=(0,0,0,1), cb=(1,1,1,1)):
        r = s.n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = a; r.color_ramp.elements[1].position = b
        r.color_ramp.elements[0].color = ca; r.color_ramp.elements[1].color = cb; s.link(fac, r.inputs[0]); return r.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        n = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        for sock, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(v, 'is_output'): s.link(v, sock)
            else: sock.default_value = v
        return n.outputs[2]
    def math(s, op, a, b=0.0):
        n = s.n('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)):
            if hasattr(v, 'is_output'): s.link(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    def set(s, **kw):
        for k, v in kw.items():
            i = s.p.inputs[k.replace('_', ' ')]
            if hasattr(v, 'is_output'): s.link(v, i)
            else: i.default_value = v
        return s
    def bump(s, h, strength=.3, dist=.01):
        b = s.n('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
        s.link(h, b.inputs['Height']); s.link(b.outputs[0], s.p.inputs['Normal'])

def materials():
    R = {}
    # Muro: pintura crema arriba, vino abajo, descarapelada y sucia cerca del piso
    m = M('wall'); g = m.n('ShaderNodeNewGeometry').outputs['Position']; sep = m.n('ShaderNodeSeparateXYZ'); m.link(g, sep.inputs[0]); z = sep.outputs[2]
    wob = m.math('MULTIPLY', m.noise(9, 3, .5, g), .012)
    band = m.math('LESS_THAN', m.math('ADD', z, wob), 1.166)
    cream = m.mix(m.ramp(m.noise(1.3, 8, .6, g), .35, .7), srgb('#e9dfcf'), srgb('#d9cbb6'))
    wine = m.mix(m.ramp(m.noise(2.2, 8, .65, g), .35, .7), srgb('#6e2236'), srgb('#5a1a2b'))
    col = m.mix(band, cream, wine)
    chips = m.ramp(m.noise(5.5, 12, .72, g), .665, .685)
    low = m.ramp(z, .12, 1.25, (1,1,1,1), (0,0,0,1))
    chipmask = m.math('MULTIPLY', chips, low)
    col = m.mix(chipmask, col, srgb('#b9ada0'))
    dirt = m.math('MULTIPLY', m.ramp(z, .0, .38, (1,1,1,1), (0,0,0,1)), m.ramp(m.noise(7, 8, .7, g), .3, .75))
    col = m.mix(m.math('MULTIPLY', dirt, .65), col, srgb('#3a2c27'))
    scuff = m.ramp(m.noise(14, 4, .5, g, (1,1,14)), .66, .72)
    col = m.mix(m.math('MULTIPLY', m.math('MULTIPLY', scuff, band), .35), col, srgb('#c9b8b0'))
    m.set(Base_Color=col, Roughness=m.ramp(m.noise(4, 6, .6, g), .2, .8, (.42,)*3+(1,), (.68,)*3+(1,)))
    m.bump(m.math('SUBTRACT', m.noise(45, 4, .6, g), m.math('MULTIPLY', chipmask, 1.6)), .35, .006); R['wall'] = m.m
    # Piso: mosaico de 33 cm con granito, juntas oscuras y brillo gastado
    m = M('floor'); b = m.n('ShaderNodeTexBrick'); m.link(m.co, b.inputs['Vector']); b.offset = 0; b.squash = 1
    for k, v in (('Scale', 1), ('Mortar Size', .0035), ('Mortar Smooth', .1), ('Brick Width', .333), ('Row Height', .333), ('Bias', 0)): b.inputs[k].default_value = v
    b.inputs['Color1'].default_value = srgb('#b5a48f'); b.inputs['Color2'].default_value = srgb('#a6947f'); b.inputs['Mortar'].default_value = srgb('#4b4038')
    v = m.n('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 95; m.link(m.co, v.inputs['Vector'])
    sp = m.n('ShaderNodeSeparateColor'); m.link(v.outputs['Color'], sp.inputs[0])
    chip = m.math('MULTIPLY', m.math('GREATER_THAN', sp.outputs[0], .62), m.math('LESS_THAN', v.outputs['Distance'], .42))
    grain = m.mix(m.math('GREATER_THAN', sp.outputs[1], .5), srgb('#6a4a40'), srgb('#e8dfd0'))
    col = m.mix(m.math('MULTIPLY', chip, .8), b.outputs['Color'], grain); col = m.mix(b.outputs['Fac'], col, srgb('#4b4038'))
    stain = m.ramp(m.noise(.9, 9, .65), .42, .75); col = m.mix(m.math('MULTIPLY', stain, .35), col, srgb('#5c4a3d'))
    m.set(Base_Color=col, Roughness=m.math('ADD', m.ramp(m.noise(1.6, 8, .7), .3, .75, (.17,)*3+(1,), (.42,)*3+(1,)), m.math('MULTIPLY', b.outputs['Fac'], .4)))
    m.bump(m.math('MULTIPLY', b.outputs['Fac'], -1), .5, .003); R['floor'] = m.m
    m = M('ceiling'); m.set(Base_Color=m.mix(m.ramp(m.noise(.8, 8, .6), .5, .75), srgb('#ece7dd'), srgb('#d8cdbd')), Roughness=.9); m.bump(m.noise(30, 5), .2, .006); R['ceiling'] = m.m
    # Madera barnizada con orillas gastadas
    m = M('wood'); ob = m.n('ShaderNodeObjectInfo').outputs['Random']; vec = m.n('ShaderNodeVectorMath', operation='ADD'); m.link(m.co, vec.inputs[0]); m.link(m.math('MULTIPLY', ob, 30), vec.inputs[1])
    g1 = m.noise(3.2, 8, .6, vec.outputs[0], (1, 11, 11)); g2 = m.noise(9, 10, .7, vec.outputs[0], (1, 30, 30))
    col = m.mix(m.ramp(g1, .3, .72), srgb('#c98a3c'), srgb('#95591f')); col = m.mix(m.math('MULTIPLY', m.ramp(g2, .45, .7), .5), col, srgb('#6b3b14'))
    worn = m.ramp(m.noise(6, 10, .75, vec.outputs[0]), .6, .68)
    col = m.mix(m.math('MULTIPLY', worn, .55), col, srgb('#d9b88a'))
    ink = m.ramp(m.noise(11, 3, .4, vec.outputs[0], (1, 6, 1)), .73, .75); col = m.mix(m.math('MULTIPLY', ink, .5), col, srgb('#2b2f4a'))
    m.set(Base_Color=col, Roughness=m.ramp(worn, 0, 1, (.28,)*3+(1,), (.62,)*3+(1,)), Coat_Weight=.25, Coat_Roughness=.2); m.bump(g2, .12, .003); R['wood'] = m.m
    m = M('steel'); w = m.ramp(m.noise(22, 8, .7), .6, .67); m.set(Base_Color=m.mix(w, srgb('#2f3136'), srgb('#8c6f5b')), Metallic=.6, Roughness=m.ramp(w, 0, 1, (.32,)*3+(1,), (.7,)*3+(1,))); R['steel'] = m.m
    m = M('frame'); m.set(Base_Color=m.mix(m.ramp(m.noise(18, 8, .7), .63, .68), srgb('#d9d6cf'), srgb('#7a5b45')), Metallic=.2, Roughness=.45); R['frame'] = m.m
    # Pizarrón con gis borrado
    m = M('board'); s1 = m.ramp(m.noise(1.5, 8, .7, None, (1, 1, 3)), .4, .8); s2 = m.ramp(m.noise(5, 5, .6, None, (.5, 1, 5)), .5, .75)
    m.set(Base_Color=m.mix(m.math('ADD', m.math('MULTIPLY', s1, .22), m.math('MULTIPLY', s2, .1)), srgb('#1f4a3d'), srgb('#b8c9bd')), Roughness=.72); R['board'] = m.m
    m = M('chalk'); m.set(Base_Color=srgb('#f4f1e8'), Roughness=.95); R['chalk'] = m.m
    m = M('chalkc'); m.set(Base_Color=srgb('#f0a488'), Roughness=.95); R['chalkc'] = m.m
    m = M('felt'); m.set(Base_Color=m.mix(m.ramp(m.noise(60, 4), .4, .7), srgb('#4a4650'), srgb('#d8d4cc')), Roughness=1); m.bump(m.noise(150, 3), .8, .003); R['felt'] = m.m
    for k, c in (('fabA', '#c9694c'), ('fabB', '#d9a441'), ('fabC', '#7a2a3e'), ('fabD', '#e3d5c0')):
        m = M(k); wv = m.n('ShaderNodeTexWave', bands_direction='X'); wv.inputs['Scale'].default_value = 90; m.link(m.co, wv.inputs['Vector']); w2 = m.n('ShaderNodeTexWave', bands_direction='Z'); w2.inputs['Scale'].default_value = 90; m.link(m.co, w2.inputs['Vector'])
        m.set(Base_Color=m.mix(m.ramp(m.noise(6, 8, .7), .3, .8), srgb(c), tuple(x*.78 for x in srgb(c)[:3])+(1,)), Roughness=.95, Sheen_Weight=.3); m.bump(m.math('ADD', wv.outputs[1], w2.outputs[1]), .35, .003); R[k] = m.m
    m = M('paper'); m.set(Base_Color=srgb('#f6f1e6'), Roughness=.75); m.bump(m.noise(12, 5), .1, .003); R['paper'] = m.m
    m = M('lines'); br = m.n('ShaderNodeTexWave', bands_direction='Y'); br.inputs['Scale'].default_value = 38; m.link(m.co, br.inputs['Vector']); m.set(Base_Color=m.mix(m.ramp(br.outputs[1], .9, .97), srgb('#fbf8f0'), srgb('#8fb0cf')), Roughness=.7); R['lines'] = m.m
    m = M('black'); m.set(Base_Color=(.012, .012, .014, 1), Roughness=.25, Metallic=.3); R['black'] = m.m
    m = M('rubber'); m.set(Base_Color=srgb('#26242a'), Roughness=.8); R['rubber'] = m.m
    m = M('tube'); m.set(Base_Color=(.9, .9, .88, 1), Emission_Color=(1, .97, .9, 1), Emission_Strength=0.6); R['tube'] = m.m
    m = M('screen'); im = m.n('ShaderNodeTexImage'); im.image = bpy.data.images.load(HD+'screen.png'); m.link(m.n('ShaderNodeTexCoord').outputs['UV'], im.inputs[0])
    m.set(Base_Color=(0,0,0,1), Emission_Color=im.outputs[0], Emission_Strength=1.5, Roughness=.08); R['screen'] = m.m
    m = M('glass'); t = m.t; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); tr = m.n('ShaderNodeBsdfTransparent'); gl = m.n('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03
    ms = m.n('ShaderNodeMixShader'); dirt = m.ramp(m.noise(3, 8, .7), .4, .8, (.03,)*3+(1,), (.13,)*3+(1,)); m.link(dirt, ms.inputs[0]); m.link(tr.outputs[0], ms.inputs[1]); m.link(gl.outputs[0], ms.inputs[2]); m.link(ms.outputs[0], out.inputs[0]); R['glass'] = m.m
    m = M('pencil'); m.set(Base_Color=srgb('#d8452b'), Roughness=.35, Coat_Weight=.5); R['pencil'] = m.m
    return R

COL = None
def add(o, mat=None):
    COL.objects.link(o)
    if mat: o.data.materials.append(mat)
    return o
def mesh(name, v, f, mat=None):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); return add(bpy.data.objects.new(name, me), mat)
def box(name, a, b, mat=None, bevel=0):
    (x, y, z), (X, Y, Z) = a, b; c = [(x+X)/2, (y+Y)/2, (z+Z)/2]
    v = [(p-c[0], q-c[1], r-c[2]) for p in (x, X) for q in (y, Y) for r in (z, Z)]
    o = mesh(name, v, [(0,1,3,2), (4,6,7,5), (0,4,5,1), (2,3,7,6), (0,2,6,4), (1,5,7,3)], mat); o.location = c
    if bevel:
        k = o.modifiers.new('b', 'BEVEL'); k.width = bevel; k.segments = 3
        for p in o.data.polygons: p.use_smooth = True
    return o
def tube(name, pts, r, mat, res=3):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts)-1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    return add(bpy.data.objects.new(name, cu), mat)
def bent(pts, r=.05, n=5):
    """Round the corners of a polyline."""
    out = [Vector(pts[0])]
    for a, b, c in zip(pts, pts[1:], pts[2:]):
        a, b, c = Vector(a), Vector(b), Vector(c); p = b+(a-b).normalized()*r; q = b+(c-b).normalized()*r
        out += [p.lerp(b, t).lerp(b.lerp(q, t), t) for t in [i/n for i in range(n+1)]]
    return [tuple(p) for p in out+[Vector(pts[-1])]]
def slab(name, outline, z, t, mat, bevel=.006, curve=None):
    n = len(outline); v = [(x, y, z) for x, y in outline]+[(x, y, z+t) for x, y in outline]
    o = mesh(name, v, [tuple(range(n))[::-1], tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)], mat)
    k = o.modifiers.new('b', 'BEVEL'); k.width = bevel; k.segments = 3; k.limit_method = 'ANGLE'
    return o
def roundrect(x0, y0, x1, y1, r, n=6):
    p = []
    for cx, cy, a in ((x1-r, y1-r, 0), (x0+r, y1-r, 90), (x0+r, y0+r, 180), (x1-r, y0+r, 270)):
        p += [(cx+r*math.cos(math.radians(a+90*i/n)), cy+r*math.sin(math.radians(a+90*i/n))) for i in range(n+1)]
    return p
def join(objs, name):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    mats, V, F, I, SM = [], [], [], [], []
    for o in objs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); base = len(V); V += [tuple(o.matrix_world @ v.co) for v in me.vertices]
        slot = []
        for m in me.materials:
            if m not in mats: mats.append(m)
            slot.append(mats.index(m))
        for p in me.polygons: F.append([base+i for i in p.vertices]); I.append(slot[p.material_index] if slot else 0); SM.append(p.use_smooth or o.type == 'CURVE')
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    for m in mats: me.materials.append(m)
    for p, i, s in zip(me.polygons, I, SM): p.material_index = i; p.use_smooth = s
    me.update()
    for o in objs: bpy.data.objects.remove(o)
    return me

def desk_mesh(R):
    """Mesabanco de paleta. Faces -y (towards the board)."""
    o = [slab('seat', roundrect(-.2, -.2, .2, .2, .06), .44, .014, R['wood']),
         slab('pal', [(-.27, -.52), (.30, -.52), (.33, -.49), (.33, .08), (.30, .12), (.22, .12), (.19, .08), (.17, -.12), (.10, -.18), (-.25, -.18), (-.29, -.22), (-.30, -.49)], .72, .016, R['wood'])]
    b = slab('back', roundrect(-.2, 0, .2, .2, .05), 0, .012, R['wood']); b.rotation_euler = (math.radians(100), 0, 0); b.location = (0, .235, .66); o.append(b)
    for s in (-1, 1):
        x = .17*s
        o.append(tube('leg', bent([(x*1.12, -.2, .012), (x, -.16, .432), (x, .2, .432), (x, .275, .9)], .06), .0125, R['steel']))
        o.append(tube('leg2', bent([(x*1.12, .27, .012), (x, .17, .425)], .05), .0125, R['steel']))
        o.append(tube('bar', [(x*1.09, -.187, .14), (x*1.08, .245, .14)], .008, R['steel']))
    o += [tube('arm', bent([(.17, .16, .43), (.25, .12, .55), (.25, .02, .712), (.25, -.4, .712)], .05), .0125, R['steel']),
          tube('arm2', bent([(-.17, -.14, .43), (-.2, -.3, .712), (.2, -.3, .712)], .04), .0115, R['steel'])]
    for y in (-.1, -.03, .04, .11): o.append(tube('rack', [(-.183, y, .14), (.183, y, .14)], .004, R['steel'], 1))
    for x, y in ((-.19, -.2), (.19, -.2), (-.19, .27), (.19, .27)): o.append(tube('foot', [(x, y, 0), (x, y, .03)], .017, R['rubber']))
    bpy.context.view_layer.update()
    return join(o, 'desk')

def phone(R, loc, rot):
    root = bpy.data.objects.new('phone', None); COL.objects.link(root)
    b = slab('pbody', roundrect(-.038, -.08, .038, .08, .011), 0, .008, R['black'], .0025)
    pts = roundrect(-.0355, -.0775, .0355, .0775, .009); s = mesh('pscreen', [(x, y, .00815) for x, y in pts], [tuple(range(len(pts)))], R['screen'])
    uv = s.data.uv_layers.new()
    for l in s.data.loops: x, y = pts[l.vertex_index]; uv.data[l.index].uv = ((x+.0355)/.071, (y+.0775)/.155)
    for o in (b, s): o.parent = root
    root.location = loc; root.rotation_euler = rot; return [root, b, s]

def plane_obj(R, name='plane'):
    """Avión de papel, nose towards +x."""
    v = [(.15, 0, 0), (-.13, .10, .022), (-.13, .012, .012), (-.13, 0, -.045), (-.13, -.012, .012), (-.13, -.10, .022), (.02, 0, -.03)]
    o = mesh(name, v, [(0, 1, 2), (0, 2, 3, 6), (0, 6, 3, 4), (0, 4, 5)], R['lines']); k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = .0012
    return o

def cols_rows():
    cols, rows = 5, 4
    return [((c+.5)/cols*(W-.8)+.4, 2.2+r*(L-3)/(rows-1), r, c) for r in range(rows) for c in range(cols)]

def build(treated=False, sun=(-58, 9), sunpow=14, warm=(1, .84, .64), hdr='park', env=5):
    global COL
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global S; S = bpy.context.scene; COL = S.collection
    R = materials(); G = {}
    G['floor'] = [box('floor', (-.15, -.15, -.1), (W+.15, L+.15, 0), R['floor'])]
    G['ceiling'] = [box('ceiling', (-.15, -.15, H), (W+.15, L+.15, H+.15), R['ceiling'])]
    G['front'] = [box('front', (-.15, -.15, 0), (W+.15, 0, H), R['wall'])]; G['back'] = [box('back', (-.15, L, 0), (W+.15, L+.15, H), R['wall'])]
    # Muro izquierdo con ventanales y herrería
    left = [box('sill', (-.15, 0, 0), (0, L, 1.05), R['wall']), box('lintel', (-.15, 0, 2.6), (0, L, H), R['wall'])]
    wins = [(.7, 2.9), (3.2, 5.4), (5.7, 7.6)]; edges = [0]+[e for w in wins for e in w]+[L]
    for a, b in zip(edges[::2], edges[1::2]): left.append(box('pier', (-.15, a, 1.05), (0, b, 2.6), R['wall']))
    for a, b in wins:
        n = 4
        for i in range(n+1): y = a+(b-a)*i/n; left.append(box('mull', (-.10, y-.018, 1.05), (-.05, y+.018, 2.6), R['frame'], .004))
        for z in (1.07, 2.02, 2.58): left.append(box('rail', (-.10, a, z-.018), (-.05, b, z+.018), R['frame'], .004))
        left.append(box('ledge', (-.17, a-.04, 1.03), (.07, b+.04, 1.06), R['frame'], .006))
        g = mesh('glass', [(-.075, a, 1.05), (-.075, b, 1.05), (-.075, b, 2.6), (-.075, a, 2.6)], [(0, 1, 2, 3)], R['glass']); left.append(g)
        k = 12
        for i in range(1, k): y = a+(b-a)*i/k; left.append(tube('iron', [(-.19, y, 1.02), (-.19, y, 2.62)], .007, R['steel'], 2))
        for z in (1.35, 1.8, 2.3): left.append(tube('iron', [(-.19, a, z), (-.19, b, z)], .007, R['steel'], 2))
    G['left'] = left
    right = [box('right', (W, 0, 0), (W+.15, L, H), R['wall'])]
    right += [box('door', (W-.03, .35, 0), (W+.001, 1.3, 2.1), R['wood'], .01), box('dframe', (W-.035, .29, 0), (W, .35, 2.16), R['frame'], .004), box('dframe', (W-.035, 1.3, 0), (W, 1.36, 2.16), R['frame'], .004), box('dframe', (W-.035, .29, 2.1), (W, 1.36, 2.16), R['frame'], .004)]
    G['right'] = right
    # Pizarrón
    bd = [box('board', (1.5, 0.0, .95), (5.5, .03, 2.2), R['board'])]
    for a, b in (((1.45, 0, .91), (5.55, .045, .96)), ((1.45, 0, 2.19), (5.55, .045, 2.24)), ((1.45, 0, .91), (1.5, .045, 2.24)), ((5.5, 0, .91), (5.55, .045, 2.24)), ((1.5, 0, .88), (5.5, .11, .91))): bd.append(box('bframe', a, b, R['wood'], .005))
    font = bpy.data.fonts.load(HD+'chalk.ttf')
    for txt, x, z, size, mt in (('¿Se oye hasta atrás?', 1.95, 1.66, .40, 'chalk'), ('eco = 1.88 s', 1.95, 1.24, .24, 'chalkc'), ('meta: 0.6 s', 3.75, 1.24, .24, 'chalk')):
        c = bpy.data.curves.new('t', 'FONT'); c.body = txt; c.font = font; c.size = size; c.extrude = .0004; o = add(bpy.data.objects.new('text', c), R[mt]); o.rotation_euler = (math.radians(90), 0, math.radians(180)); o.location = (W-x, .0315, z); bd.append(o)
    for i, x in enumerate((2.2, 2.32, 2.5, 4.4)): bd.append(tube('gis', [(x, .06+.01*i, .921), (x+.07, .066, .921)], .0055, R['chalkc' if i == 2 else 'chalk']))
    bd.append(box('eraser', (3.6, .035, .912), (3.74, .085, .945), R['felt'], .004)); G['boardg'] = bd
    # Lámparas
    lamps = []
    for y in (2.6, 5.6):
        for x in (2.1, 4.9):
            lamps.append(box('lamp', (x-.6, y-.09, H-.09), (x+.6, y+.09, H-.05), R['frame'], .006))
            for d in (-.045, .045): lamps.append(tube('tube', [(x-.57, y+d, H-.105), (x+.57, y+d, H-.105)], .013, R['tube']))
    G['lamps'] = lamps
    # Mesabancos
    dm = desk_mesh(R); dk = []
    for x, y, r, c in cols_rows():
        o = bpy.data.objects.new(f'desk_{r}_{c}', dm); COL.objects.link(o); o.location = (x+random.uniform(-.05, .05), y+random.uniform(-.06, .06), 0); o.rotation_euler = (0, 0, random.uniform(-.09, .09)); dk.append(o)
    G['desks'] = dk
    # Escritorio
    t = [box('top', (5.0, .75, .73), (6.3, 1.35, .76), R['wood'], .006), box('panel', (5.06, 1.27, .2), (6.24, 1.29, .73), R['wood'], .003)]
    for x in (5.05, 6.25):
        for y in (.8, 1.3): t.append(tube('tl', [(x, y, 0), (x, y, .73)], .017, R['steel']))
    t += [box('book', (5.3, .9, .76), (5.52, 1.2, .785), R['fabC'], .004), box('book', (5.31, .91, .785), (5.51, 1.18, .805), R['fabB'], .004), box('nb', (5.7, .88, .76), (5.92, 1.17, .772), R['paper'], .002)]
    G['table'] = t
    # Cuadernos sobre algunas paletas
    ex = []
    for i in (1, 7, 11, 16):
        d = dk[i]; b = box('nb', (-.1, -.13, 0), (.1, .13, .009), R['lines'], .002); b.location = d.location+Vector((-.03, -.35, .742)); b.rotation_euler = (0, 0, random.uniform(-.3, .3)); ex.append(b)
        p = tube('pen', [(0, 0, 0), (.15, 0, 0)], .0035, R['pencil']); p.location = d.location+Vector((.1, -.42, .741)); p.rotation_euler = (0, 0, 1.2); ex.append(p)
    G['extras'] = ex
    if treated:
        pn = []; F = ['fabA', 'fabB', 'fabC', 'fabD']
        def pan(a, b): pn.append(box('panel', a, b, R[random.choice(F)], .012))
        w, h, g, d = 1.2, .6, .02, .05
        for r in range(4):
            z = .32+r*(h+g)
            for c in range(5):
                x = .46+c*(w+g); pan((x, L-d, z), (x+w, L, z+h)); y = 1.6+c*(w+g); pan((W-d, y, z), (W, y+w, z+h))
            pan((.12, 0, z), (1.32, d, z+h)); pan((5.68, 0, z), (6.88, d, z+h))
        for c in range(6): y = .3+c*(w+g); pan((0, y, .22), (d, y+w, .82))
        G['panels'] = pn; print('panels', len(pn), len(pn)*.72, 'm2')
    # Luz
    wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(HD+hdr+'.exr')
    mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], e.inputs[0]); mp.inputs['Rotation'].default_value = (0, 0, math.radians(200)); cl = nt.nodes.new('ShaderNodeVectorMath'); cl.operation = 'MINIMUM'; cl.inputs[1].default_value = (3, 3, 3); nt.links.new(e.outputs[0], cl.inputs[0]); tn = nt.nodes.new('ShaderNodeVectorMath'); tn.operation = 'MULTIPLY'; tn.inputs[1].default_value = (1.06, .93, .93); nt.links.new(cl.outputs[0], tn.inputs[0]); nt.links.new(tn.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = env
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = sunpow; sl.color = warm; sl.angle = math.radians(.9); so = bpy.data.objects.new('sun', sl); COL.objects.link(so); so.rotation_euler = (0, math.radians(sun[0]), math.radians(sun[1]))
    return R, G

def camera(loc, target, lens=28, ortho=None, focus=None, fstop=2.8, shift=(0, 0)):
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); COL.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; c.shift_x, c.shift_y = shift; c.clip_start = .01
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    if focus is not None: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = fstop
    S.camera = o; return o

def render(path, w, h, spp=48, transparent=False, exposure=0.0):
    r = S.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100; r.film_transparent = transparent; r.threads_mode = 'AUTO'; r.use_persistent_data = True
    c = S.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.sample_clamp_indirect = 6; c.transparent_max_bounces = 40; c.caustics_reflective = c.caustics_refractive = False
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = exposure
    r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; r.filepath = path; bpy.ops.render.render(write_still=True)
def hide_from_camera(objs):
    for o in objs: o.visible_camera = False

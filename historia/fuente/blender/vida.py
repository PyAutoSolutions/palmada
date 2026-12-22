"""Le pone vida al salón: alumnos de papel, papel picado, mochilas y carteles."""
import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import json, random, math
import scene as K
from scene import *
PA = RAIZ+'papel/'
META = json.load(open(PA+'meta.json'))
CACHE = {}
def papel(f, luz=.0):
    if f in CACHE: return CACHE[f]
    m = M('pp_'+f); im = m.n('ShaderNodeTexImage'); im.image = bpy.data.images.load(PA+f+'.png'); im.extension = 'CLIP'; m.link(m.n('ShaderNodeTexCoord').outputs['UV'], im.inputs[0])
    fibra = m.ramp(m.noise(70, 6, .7), .3, .75, (.86,)*3+(1,), (1.04,)*3+(1,)); col = m.mix(1.0, im.outputs[0], fibra, 'MULTIPLY')
    m.set(Base_Color=col, Roughness=.88); m.bump(m.noise(160, 5, .7), .28, .002)
    out = next(n for n in m.t.nodes if n.type == 'OUTPUT_MATERIAL'); tr = m.n('ShaderNodeBsdfTransparent'); mx = m.n('ShaderNodeMixShader'); base = m.p.outputs[0]
    if luz:
        tl = m.n('ShaderNodeBsdfTranslucent'); m.link(col, tl.inputs[0]); a = m.n('ShaderNodeMixShader'); a.inputs[0].default_value = luz; m.link(base, a.inputs[1]); m.link(tl.outputs[0], a.inputs[2]); base = a.outputs[0]
    m.link(im.outputs[1], mx.inputs[0]); m.link(tr.outputs[0], mx.inputs[1]); m.link(base, mx.inputs[2]); m.link(mx.outputs[0], out.inputs[0]); CACHE[f] = m.m; return m.m
def hoja(f, w, h, mat, comba=0, n=1):
    """Hoja vertical en x-z, mirando a -y, con una comba suave."""
    v, F, uv = [], [], []
    for i in range(n+1):
        for j in range(n+1):
            a, b = i/n, j/n; v.append(((a-.5)*w, comba*math.sin(a*math.pi)*(1-b*.6), b*h)); uv.append((a, b))
    for i in range(n):
        for j in range(n): F.append((i*(n+1)+j, (i+1)*(n+1)+j, (i+1)*(n+1)+j+1, i*(n+1)+j+1))
    o = mesh(f, v, F, mat); u = o.data.uv_layers.new()
    for l in o.data.loops: u.data[l.index].uv = uv[l.vertex_index]
    for p in o.data.polygons: p.use_smooth = True
    return o
def alumno(nombre, loc, giro=0, alto=.62, R=None):
    root = bpy.data.objects.new('al_'+nombre, None); K.COL.objects.link(root); out = [root]; w = alto*600/840
    for i in range(META[nombre]):
        o = hoja(nombre, w, alto, papel(f'{nombre}_{i}'), .012, 6); o.location = (0, -.0035*i, 0); o.parent = root; out.append(o)
    if R: s = tube('palo', [(0, .034, -.12), (0, .034, alto*.7)], .007, R['wood']); s.parent = root; out.append(s)
    root.location = loc; root.rotation_euler = (math.radians(-4), 0, giro); return out
def tira(a, b, n, w=.36, comba=.16, seed=1):
    rnd = random.Random(seed); a, b = Vector(a), Vector(b); d = b-a; out = []; ang = math.atan2(d.y, d.x); pts = []
    for i in range(41): t = i/40; p = a+d*t; pts.append((p.x, p.y, p.z-comba*4*t*(1-t)))
    m = bpy.data.materials.get('hilo') or bpy.data.materials.new('hilo'); out.append(tube('hilo', pts, .0018, m, 1))
    for i in range(n):
        t = (i+.5)/n; p = a+d*t; k = (i*5+seed) % 6; o = hoja('pic', w, w*330/400, papel(f'picado_{k}', .45), .02*rnd.uniform(-1, 1.4), 5)
        o.location = (p.x, p.y, p.z-comba*4*t*(1-t)); o.rotation_euler = (rnd.uniform(-.16, .16), rnd.uniform(-.05, .05)+math.atan(comba*4*(1-2*t)/d.length), ang)
        for v in o.data.vertices: v.co.z -= w*330/400
        out.append(o)
    return out
def mochila(R, loc, giro, color):
    m = bpy.data.materials.get('mo'+color)
    if not m:
        q = M('mo'+color); wv = q.n('ShaderNodeTexWave', bands_direction='DIAGONAL'); wv.inputs['Scale'].default_value = 60; q.link(q.co, wv.inputs['Vector'])
        q.set(Base_Color=q.mix(q.ramp(q.noise(5, 7, .7), .3, .8), srgb(color), tuple(x*.62 for x in srgb(color)[:3])+(1,)), Roughness=.82, Sheen_Weight=.25); q.bump(wv.outputs[1], .3, .003); m = q.m
    root = bpy.data.objects.new('mochila', None); K.COL.objects.link(root); out = [root]
    def bulto(a, b, bevel):
        o = box('mo', a, b, m, bevel); o.modifiers['b'].segments = 6; o.parent = root; out.append(o); return o
    bulto((-.15, 0, 0), (.15, .13, .4), .055); bulto((-.115, .10, .03), (.115, .175, .21), .035)
    zp = tube('cierre', bent([(-.13, .134, .27), (-.10, .137, .335), (.10, .137, .335), (.13, .134, .27)], .04), .004, R['frame'], 2); z2 = tube('cierre', [(-.095, .178, .185), (.095, .178, .185)], .0035, R['frame'], 2)
    asa = tube('asa', bent([(-.04, .03, .39), (-.035, .01, .45), (.035, .01, .45), (.04, .03, .39)], .03), .009, m)
    for o in (zp, z2, asa): o.parent = root; out.append(o)
    root.location = loc; root.rotation_euler = (math.radians(7), 0, giro); return out
def adorna(R, G, alumnos=True, tiras='frente', carteles=True, mochilas=(1, 3, 8, 10, 14, 17)):
    X = []; cols = ['#d9583a', '#2f7d8f', '#e0a23f', '#3f7d57', '#8c2440', '#d98aa0']
    for k, i in enumerate(mochilas):
        d = G['desks'][i]; c, s = math.cos(d.rotation_euler.z), math.sin(d.rotation_euler.z); X.append(mochila(R, (d.location.x-s*.285, d.location.y+c*.285, .40), d.rotation_euler.z, cols[k % 6]))
    G['mochilas'] = [o for m in X for o in m]
    if carteles:
        g = []
        for f, x, z, w, h in (('cartel_0', 6.3, 1.32, .62, .794), ('cartel_1', .74, 1.36, .62, .794)):
            o = hoja(f, w, h, papel(f), .004, 3); o.location = (x, .012, z); o.rotation_euler = (0, math.radians(random.uniform(-1.5, 1.5)), math.pi); g.append(o)
        o = hoja('cartel_2', 1.15, .827, papel('cartel_2'), .004, 3); o.location = (W-.012, 2.6, 1.35); o.rotation_euler = (0, 0, -math.pi/2); g.append(o); G['carteles'] = g
    if tiras == 'frente': G['picado'] = tira((.05, 1.0, 2.93), (6.95, 1.0, 2.93), 17, .37, .2, 1)+tira((.05, 3.0, 2.95), (6.95, 3.0, 2.95), 17, .37, .24, 3)
    if tiras == 'fondo': G['picado'] = tira((.05, 6.4, 2.95), (6.95, 6.4, 2.95), 17, .37, .2, 1)+tira((.05, 4.2, 2.96), (6.95, 4.2, 2.96), 17, .37, .22, 4)
    if alumnos:
        A = []; quien = ['lupita', 'beto', 'ana', 'memo', 'sofi']
        for i, n in ((0, 'sofi'), (2, 'lupita'), (4, 'memo'), (6, 'beto'), (8, 'ana'), (11, 'memo'), (13, 'sofi'), (15, 'ana'), (17, 'lupita'), (19, 'beto')):
            d = G['desks'][i]; A += alumno(n, (d.location.x, d.location.y+.06, .462), d.rotation_euler.z+random.uniform(-.12, .12), .62, None)
        G['alumnos'] = A

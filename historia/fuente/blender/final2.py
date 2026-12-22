import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import sys; from vida import *; import vida
k = sys.argv[1]; O = RAIZ+'out/'; N = 30; EX = 1.3
def shots(name, cams, spp=N, alpha=False):
    for t, (a, b), (w, h) in (('l', cams[0], (1440, 900)), ('p', cams[1], (840, 1300))): camera(*a, **b); render(O+f'{name}-{t}.png', w, h, spp, alpha, EX)
if k == 'hero':
    R, G = build(); adorna(R, G, alumnos=False); near = [o for o in G['desks'] if o.name.startswith(('desk_2', 'desk_3'))]+[G['extras'][i] for i in (4, 5, 6, 7)]+[o for o in G['mochilas'] if o.name.startswith('mochila') is False and (o.parent.location.y > 5)]
    cams = [(((4.3, 7.78, 1.5), (3.45, 0, 1.3)), dict(lens=22)), (((3.75, 7.85, 1.5), (3.5, 0, 1.32)), dict(lens=25))]
    for o in near: o.visible_camera = False
    shots('hero', cams)
    for o in bpy.context.scene.objects: o.visible_camera = False
    for o in near: o.visible_camera = True
    shots('front', cams, 22, True)
if k in ('after', 'before'):
    R, G = build(treated=k == 'after'); random.seed(9); adorna(R, G, tiras='fondo', carteles=False, mochilas=(1, 8, 14))
    shots(k, [(((2.3, .5, 1.65), (4.1, 8, 1.2)), dict(lens=20)), (((2.7, .35, 1.6), (4.3, 8, 1.3)), dict(lens=23))])
if k == 'cut':
    R, G = build(); adorna(R, G, alumnos=False, tiras=None); hide_from_camera(G['right']+G['back']+G['ceiling']+G['lamps']+[G['carteles'][2]])
    for o in G['left']:
        if o.name.startswith('iron'): o.visible_camera = False
    camera((13.6, 14.6, 9.9), (3.35, 3.85, .55), 50); render(O+'cut.png', 1500, 1200, N, True, EX)
if k == 'gente':
    for n in ('lupita', 'beto', 'ana', 'memo', 'sofi', 'profe'):
        vida.CACHE.clear(); R, G = build(sun=(-42, 40), sunpow=4.2, env=1)
        for g in G.values():
            for o in g: bpy.data.objects.remove(o)
        nt = bpy.context.scene.world.node_tree; next(x for x in nt.nodes if x.type == 'BACKGROUND').inputs[1].default_value = .8
        alumno(n, (0, 0, 50), .10, .62, R); camera((0, -4, 50.27), (0, 0, 50.27), 50, ortho=.80); render(O+f'g-{n}.png', 520, 720, 40, True, .85)
if k == 'picado':
    R, G = build(sun=(-42, 40), sunpow=4, env=1)
    for g in G.values():
        for o in g: bpy.data.objects.remove(o)
    nt = bpy.context.scene.world.node_tree; next(x for x in nt.nodes if x.type == 'BACKGROUND').inputs[1].default_value = .9
    tira((-2.1, 0, 50.42), (2.1, 0, 50.42), 11, .34, .07, 2); camera((0, -4, 50.23), (0, 0, 50.23), 50, ortho=4.0); render(O+'picado.png', 1800, 220, 40, True, .8)

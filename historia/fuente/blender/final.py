import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import sys, json, time; from scene import *
from bpy_extras.object_utils import world_to_camera_view as wcv
k = sys.argv[1]; O = RAIZ+'out/'; N = 28; EX = 1.25
def shots(name, cam, spp=N, alpha=False, only='LP'):
    if 'L' in only: camera(*cam[0][0], **cam[0][1]); render(O+name+'-l.png', 1440, 900, spp, alpha, EX)
    if 'P' in only: camera(*cam[1][0], **cam[1][1]); render(O+name+'-p.png', 840, 1300, spp, alpha, EX)
if k == 'hero':
    R, G = build(); near = [o for o in G['desks'] if o.name.startswith(('desk_2', 'desk_3'))]; ex = [G['extras'][i] for i in (4, 5, 6, 7)]
    cams = [(((4.3, 7.78, 1.5), (3.45, 0, 1.3)), dict(lens=22)), (((3.75, 7.85, 1.5), (3.5, 0, 1.32)), dict(lens=25))]
    for o in near+ex: o.visible_camera = False
    shots('hero', cams)
    for g in G.values():
        for o in g: o.visible_camera = False
    for o in near+ex: o.visible_camera = True
    shots('front', cams, 20, True)
if k == 'cut':
    R, G = build(); hide_from_camera(G['right']+G['back']+G['ceiling']+G['lamps'])
    for o in G['left']:
        if o.name.startswith('iron'): o.visible_camera = False
    c = camera((13.6, 14.6, 9.9), (3.35, 3.85, .55), 50); render(O+'cut.png', 1500, 1200, N, True, EX)
    bpy.context.view_layer.update()
    SC = bpy.context.scene; f = lambda p: [round(q, 5) for q in wcv(SC, c, Vector(p))]
    import numpy as np
    cam = c; dg = bpy.context.evaluated_depsgraph_get(); P = cam.calc_matrix_camera(dg, x=1500, y=1200) @ cam.matrix_world.inverted()
    json.dump({'P': [list(r) for r in P], 'desks': [f((x, y-.3, .8)) for x, y, r, cc in cols_rows()], 'teacher': f((3.5, .8, 1.5))}, open(O+'cut.json', 'w'))
if k == 'side':
    R, G = build(sun=(-50, 14)); hide_from_camera(G['right']+G['ceiling']+G['lamps'])
    l = bpy.data.lights.new('fill', 'AREA'); l.energy = 260; l.size = 7; l.color = (1, .9, .78); o = bpy.data.objects.new('fill', l); bpy.context.scene.collection.objects.link(o); o.location = (6.9, 4, 2.7); o.rotation_euler = (0, math.radians(62), 0); o.visible_camera = False
    camera((15, 4, 3.75), (0, 4, 1.42-.22), 50, ortho=8.0); render(O+'side.png', 2900, 1190, 24, False, .95)
if k == 'after':
    build(treated=True); shots('after', [(((2.3, .5, 1.65), (4.1, 8, 1.2)), dict(lens=20)), (((2.7, .35, 1.6), (4.3, 8, 1.3)), dict(lens=23))])
if k == 'end':
    R, G = build(sun=(-68, 12), sunpow=17, warm=(1, .66, .36), env=3)
    d = next(o for o in G['desks'] if o.name == 'desk_2_2'); d.rotation_euler = (0, 0, 0); q = d.location+Vector((.02, -.33, .7365))
    phone(R, q, (0, 0, math.radians(192)))
    shots('end', [((q+Vector((.24, .52, .33)), q+Vector((-.13, -.25, .10))), dict(lens=30, focus=.62, fstop=4)), ((q+Vector((.12, .50, .36)), q+Vector((-.01, -.22, .12))), dict(lens=30, focus=.6, fstop=4))])
if k == 'props':
    for name in ('plane', 'chalk', 'eraser', 'phone', 'pencil'):
        R, G = build(sun=(-40, 60), sunpow=4, env=1.1)
        for g in G.values():
            for o in g: bpy.data.objects.remove(o)
        bpy.context.scene.world.node_tree.nodes[[n.name for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND'][0]].inputs[1].default_value = .9
        z = 50; w = .34; h = 640
        if name == 'plane': o = plane_obj(R); o.location = (0, 0, z); o.rotation_euler = (math.radians(-14), math.radians(-6), 0)
        if name == 'chalk':
            for i, (m, a, p) in enumerate((('chalk', .5, (0, 0)), ('chalkc', -.35, (.02, -.045)))): o = tube('g', [(-.05, 0, 0), (.05, 0, 0)], .007, R[m], 8); o.location = (p[0], p[1], z+i*.01); o.rotation_euler = (0, .1, a)
            w = .15
        if name == 'eraser': o = box('e', (-.07, -.026, 0), (.07, .026, .012), R['felt'], .003); o.location.z = z; b = box('e', (-.07, -.026, .012), (.07, .026, .034), R['wood'], .004); b.location.z += z; o.rotation_euler = b.rotation_euler = (0, 0, .5); w = .19
        if name == 'phone': phone(R, (0, 0, z), (0, 0, math.radians(-14))); w = .2
        if name == 'pencil':
            o = tube('p', [(-.085, 0, 0), (.075, 0, 0)], .0042, R['pencil'], 1); c = bpy.data.meshes.new('c'); o.location.z = z; o.rotation_euler = (0, 0, .7)
            import bmesh; bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=16, radius1=.0042, radius2=.0006, depth=.017); bm.to_mesh(c); c.materials.append(R['wood']); t = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(t); t.rotation_euler = (0, math.radians(90), 0); t.location = (.0835, 0, 0); t.parent = o
            w = .2
        camera((0.0, -.55, z+(.32 if name == 'plane' else .75)), (0, 0, z), 50, ortho=w); render(O+name+'.png', h, h, 40, True, .3)

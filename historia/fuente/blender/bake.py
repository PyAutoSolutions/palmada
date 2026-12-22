import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import json, numpy as np; from scene import *
O = RAIZ+'out/'
def save(img, path, q=88):
    from PIL import Image
    w, h = img.size; a = np.array(img.pixels[:]).reshape(h, w, 4)[::-1, :, :3]
    if img.colorspace_settings.name != 'sRGB' or img.is_float: pass
    Image.fromarray((np.clip(a, 0, 1)*255+.5).astype('uint8')).save(path, quality=q)
def target(mat, name, w, h, fl=False):
    im = bpy.data.images.new(name, w, h, float_buffer=fl); im.colorspace_settings.name = 'Non-Color' if fl else 'sRGB'
    n = mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; mat.node_tree.nodes.active = n
    for x in mat.node_tree.nodes: x.select = x == n
    return im
def setup(spp):
    S.render.engine = 'CYCLES'; S.cycles.samples = spp; S.cycles.use_denoising = False; S.render.bake.margin = 6; S.cycles.max_bounces = 6; S.cycles.sample_clamp_indirect = 5
def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
R, G = build(); S = bpy.context.scene; import scene; scene.S = S
info = {}
def quad(name, pts, loc, mat):
    o = mesh(name, [tuple(a-b for a, b in zip(p, loc)) for p in pts], [(0, 1, 2, 3)], mat.copy()); o.location = loc
    o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_shadow = o.visible_camera = False
    uv = o.data.uv_layers.new()
    for l, c in zip(o.data.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[l.index].uv = c
    return o
e = .002
Q = {'floor': (quad('q', [(0, 0, e), (W, 0, e), (W, L, e), (0, L, e)], (W/2, L/2, -.05), R['floor']), 1024, 1168),
     'front': (quad('q', [(W, e, 0), (0, e, 0), (0, e, H), (W, e, H)], (W/2, -.075, 1.5), R['wall']), 1024, 440),
     'left': (quad('q', [(e, 0, 0), (e, L, 0), (e, L, H), (e, 0, H)], (-.075, 4, 1.5), R['wall']), 1024, 384)}
from PIL import Image, ImageFilter
bpy.context.view_layer.update()
for k, (o, w, h) in Q.items():
    active(o); m = o.data.materials[0]; setup(4)
    im = target(m, k+'c', w, h); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}); save(im, O+f't-{k}.jpg')
    im = target(m, k+'r', w//2, h//2, True); bpy.ops.object.bake(type='ROUGHNESS'); save(im, O+f't-{k}-r.jpg', 80)
    im = target(m, k+'n', w, h, True); bpy.ops.object.bake(type='NORMAL'); save(im, O+f't-{k}-n.jpg', 80)
    setup(160); lw, lh = 256, int(256*h/w); a = target(m, k+'a', lw, lh, True); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'})
    sun = bpy.data.lights['sun']; p = sun.energy; sun.energy = 0; b = target(m, k+'b', lw, lh, True); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}); sun.energy = p
    x = (np.array(a.pixels[:])+np.array(b.pixels[:])).reshape(lh, lw, 4)[::-1, :, :3]
    import cv2; x = cv2.bilateralFilter(cv2.medianBlur(x.astype('float32'), 5), 7, 1.0, 3); top = float(np.percentile(x, 99.7)); info[k] = top
    Image.fromarray((np.clip(x/top, 0, 1)**(1/2.2)*255).astype('uint8')).save(O+f'l-{k}.jpg', quality=90); print(k, top)
# Pizarrón
o = quad('bq', [(5.55, .07, .88), (1.45, .07, .88), (1.45, .07, 2.24), (5.55, .07, 2.24)], (3.5, .07, 1.56), R['chalk']); active(o)
for b in G['boardg']:
    if b.type in ('MESH', 'FONT', 'CURVE'): b.select_set(True)
# los textos deben ser malla para hornear
dg = bpy.context.evaluated_depsgraph_get()
for b in list(G['boardg']):
    if b.type != 'MESH':
        me = bpy.data.meshes.new_from_object(b.evaluated_get(dg)); n = bpy.data.objects.new('tm', me); n.matrix_world = b.matrix_world; COL_ = S.collection; COL_.objects.link(n); n.select_set(True); b.select_set(False)
bpy.context.view_layer.objects.active = o; setup(16); im = target(o.data.materials[0], 'bd', 1536, 512)
S.render.bake.use_selected_to_active = True; S.render.bake.cage_extrusion = .02; S.render.bake.max_ray_distance = .2
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}); save(im, O+'t-board.jpg', 90); S.render.bake.use_selected_to_active = False
# Mesabanco con un solo atlas
d = bpy.data.objects.new('mesabanco', G['desks'][0].data.copy()); S.collection.objects.link(d); d.location = (0, 0, 40)
bpy.context.view_layer.update(); active(d)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
def multi(name, w, fl):
    im = bpy.data.images.new(name, w, w, float_buffer=fl); im.colorspace_settings.name = 'Non-Color' if fl else 'sRGB'
    for m in d.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
    return im
setup(6); c = multi('dc', 1024, False); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'})
r = multi('dr', 1024, True); bpy.ops.object.bake(type='ROUGHNESS'); setup(48); ao = multi('da', 1024, True); bpy.ops.object.bake(type='AO')
A = lambda i: np.array(i.pixels[:]).reshape(1024, 1024, 4)[::-1, :, :3]
Image.fromarray((np.clip(A(c)*(.35+.65*cv2.medianBlur(A(ao).astype('float32'), 3)), 0, 1)*255).astype('uint8')).save(O+'t-desk.jpg', quality=88)
Image.fromarray((np.clip(A(r), 0, 1)*255).astype('uint8')).resize((512, 512)).save(O+'t-desk-r.jpg', quality=80)
print('desk faces', len(d.data.polygons)); d.location = (0, 0, 0)
def flat(name, c, r, met=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF'] if 'Principled BSDF' in m.node_tree.nodes else next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value = srgb(c); p.inputs['Roughness'].default_value = r; p.inputs['Metallic'].default_value = met; return m
d.data.materials.clear(); d.data.materials.append(flat('desk', '#ffffff', .5))
for p in d.data.polygons: p.material_index = 0
swap = {'wood': flat('w', '#a86a2c', .45), 'steel': flat('s', '#33353a', .45, .5), 'frame': flat('f', '#d6d1c7', .5), 'fabB': flat('fb', '#d9a441', .9), 'fabC': flat('fc', '#7a2a3e', .9), 'paper': flat('p', '#f3eee2', .8), 'wall': None, 'glass': None}
def fixed(objs, name):
    ob = [x for x in objs if x.data.materials and swap.get(x.data.materials[0].name)]; me = join(ob, name)
    names = [m.name for m in me.materials]
    for i, n in enumerate(names): me.materials[i] = swap[n]
    x = bpy.data.objects.new(name, me); S.collection.objects.link(x); return x
bpy.context.view_layer.update()
t = fixed(G['table'], 'escritorio'); wi = fixed(G['left'], 'ventanas')
bpy.ops.object.select_all(action='DESELECT')
for x in (d, t, wi): x.select_set(True)
bpy.ops.export_scene.gltf(filepath=O+'salon.glb', use_selection=True, export_yup=True, export_apply=True, export_normals=True)
json.dump(info, open(O+'light.json', 'w'))

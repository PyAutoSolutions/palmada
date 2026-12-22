import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import json, os
from PIL import Image
O=RAIZ+'out/'; D=RAIZ+'../../'
Q={'hero-l':82,'hero-p':82,'front-l':84,'front-p':84,'cut':84,'side':80,'after-l':82,'after-p':82,'end-l':82,'end-p':82,'plane':86,'chalk':86,'eraser':86,'phone':88,'pencil':86}
for n,q in Q.items():
    if os.path.exists(O+n+'.png'): Image.open(O+n+'.png').save(D+f'img/{n}.webp',quality=q,method=6)
    else: print('falta',n); Image.new('RGBA',(100,100),(120,80,60,255)).save(D+f'img/{n}.webp')
j=json.load(open(O+'cut.json'))
open(D+'js/maqueta.js','w').write('// Cámara de Blender con la que se tomó img/cut.webp: matriz de proyección y lugar de cada banca (0-1).\nexport const MATRIZ = '+json.dumps([[round(v,6) for v in r] for r in j['P']])+';\nexport const BANCAS = '+json.dumps([[round(v,4) for v in p[:2]] for p in j['desks']])+';\n')
import shutil
M=D+'modelo/'
for f in os.listdir(O):
    if f.startswith('t-') or f in ('salon.glb','light.json'): shutil.copy(O+f,M+f)
shutil.copy(RAIZ+'hdr/park.exr',M+'park.exr')
for n in ('before-l','before-p','picado','g-lupita','g-beto','g-ana','g-memo','g-sofi','g-profe'):
    if os.path.exists(O+n+'.png'):
        i=Image.open(O+n+'.png'); i.save(D+f'img/{n}.webp',quality=84,method=6)
        if n.startswith('g-'): i.resize((360,498)).save(D+f'modelo/{n}.webp',quality=84)

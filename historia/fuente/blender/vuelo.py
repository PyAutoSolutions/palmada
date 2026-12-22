"""Recorrido del pizarrón a la última fila: cuadros que la página pasa con el scroll."""
import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import sys, os, time; from vida import *; import scene as K
O = RAIZ+'out/v/'; N = 30; solo = [int(x) for x in sys.argv[1].split(',')] if len(sys.argv) > 1 else range(N)
R, G = build(); adorna(R, G, alumnos=False); S = bpy.context.scene
import scene
P = [((3.62, 2.05, 1.62), (3.55, 0, 1.60)), ((4.02, 3.3, 1.60), (3.5, 0, 1.52)), ((4.12, 5.0, 1.50), (3.5, 0, 1.42)), ((4.05, 6.5, 1.42), (3.5, 0, 1.36)), ((3.52, 7.36, 1.28), (3.5, 0, 1.22))]
def curva(t, k):
    u = t*(len(P)-1); i = min(int(u), len(P)-2); f = u-i; g = lambda j: Vector(P[max(0, min(len(P)-1, j))][k]); a, b, c, d = g(i-1), g(i), g(i+1), g(i+2)
    return .5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
for i in solo:
    t = i/(N-1); t = t*t*(3-2*t)*.5+t*.5
    for o, w, h, lens in (('l', 960, 560, 23), ('p', 500, 884, 26)):
        f = O+f'{o}{i:02d}.png'
        if os.path.exists(f): continue
        q = time.time(); old = S.camera; camera(curva(t, 0), curva(t, 1), lens)
        if old: bpy.data.objects.remove(old)
        render(f, w, h, 12, False, 1.3); print('CUADRO', o, i, round(time.time()-q, 1), flush=True)

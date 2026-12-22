import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
import os; from PIL import Image, ImageFilter
O=RAIZ+'out/v/';P=RAIZ+'out/v_prueba/';D=RAIZ+'../../img/vuelo/';n=0
for o in 'lp':
    for i in range(30):
        f=O+f'{o}{i:02d}.png'
        if i in(0,29) and os.path.isdir(P): f=P+f'{o}{0 if i==0 else 39:02d}.png'
        if not os.path.exists(f): continue
        try: im=Image.open(f).convert('RGB')
        except Exception: continue
        if i==0: im=im.resize((960,560) if o=='l' else (500,884),Image.LANCZOS)
        im.filter(ImageFilter.UnsharpMask(1.1,60,2)).save(D+f'{o}{i:02d}.webp',quality=78 if i==29 else 66,method=6);n+=1
print(n,sum(os.path.getsize(D+f) for f in os.listdir(D))//1024,'KB')

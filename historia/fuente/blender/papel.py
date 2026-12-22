"""Dibuja en SVG las piezas de papel: alumnos por capas, papel picado y carteles. Diseños propios."""
import os; RAIZ = os.path.dirname(os.path.abspath(__file__))+'/'  # todo se lee y se guarda junto a este archivo
for _d in ('out/v', 'papel'): os.makedirs(RAIZ+_d, exist_ok=True)
from playwright.sync_api import sync_playwright
import json
O=RAIZ+'papel/'
W,H=600,840
def ojos(y=300,dx=62,feliz=False):
    if feliz: return ''.join(f'<path d="M{x-22} {y+6}q22 -26 44 0" fill="none" stroke="#22101a" stroke-width="9" stroke-linecap="round"/>' for x in(300-dx,300+dx))
    return ''.join(f'<ellipse cx="{x}" cy="{y}" rx="12" ry="16" fill="#22101a"/><circle cx="{x+4}" cy="{y-6}" r="4.5" fill="#fff"/>' for x in(300-dx,300+dx))
def cachetes(c): return f'<ellipse cx="205" cy="346" rx="27" ry="17" fill="{c}"/><ellipse cx="395" cy="346" rx="27" ry="17" fill="{c}"/>'
def cejas(d=0): return f'<path d="M212 {258+d}q26 -14 52 0M336 {258-d}q26 -14 52 0" fill="none" stroke="#22101a" stroke-width="9" stroke-linecap="round"/>'
nariz='<path d="M292 330q8 10 18 0" fill="none" stroke="#22101a" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>'
boca={'s':'<path d="M256 368q44 44 88 0" fill="none" stroke="#22101a" stroke-width="9" stroke-linecap="round"/>','o':'<ellipse cx="300" cy="384" rx="17" ry="21" fill="#7a1f2c"/>','r':'<path d="M250 366h100q-6 56 -50 56t-50 -56z" fill="#7a1f2c"/><path d="M262 366h76v13h-76z" fill="#fff"/>','d':'<path d="M264 388q18 -18 36 0t36 0" fill="none" stroke="#22101a" stroke-width="9" stroke-linecap="round"/>'}
def cara(p): return f'<path d="M160 270C160 170 220 130 300 130s140 40 140 140c0 110 -60 180 -140 180S160 380 160 270z" fill="{p}"/><circle cx="160" cy="300" r="32" fill="{p}"/><circle cx="440" cy="300" r="32" fill="{p}"/>'
def cuello(p): return f'<path d="M258 420h84v110h-84z" fill="{p}"/>'
def cuerpo(c,br=''): return f'<path d="M92 840V640C92 556 170 500 300 500s208 56 208 140v200z" fill="{c}"/>{br}'
def camisa(c='#fffaf0'): return f'<path d="M210 506L300 640 390 506 356 484 300 540 244 484z" fill="{c}"/>'
def brazos(c,p): return f'<path d="M96 640q-40 100 10 200h84V640z" fill="{c}"/><path d="M504 640q40 100 -10 200h-84V640z" fill="{c}"/>'
P={
 'lupita':dict(piel='#c98a5f',capas=[
   '<path d="M130 300C120 150 200 84 300 84s180 66 170 216l-6 60H136z" fill="#2a1a18"/>'+''.join(f'<path d="M{x} 340c{s*40} 60 {s*30} 120 {s*6} 190s{s*20} 110 {-s*10} 140c{-s*44} -30 {-s*50} -90 {-s*34} -150s{s*4} -120 {-s*4} -170z" fill="#2a1a18"/>' for x,s in((132,-1),(468,1))),
   cuerpo('#8c2440'),camisa(),cuello('#b97a50')+cara('#c98a5f'),
   cachetes('#e58a70')+ojos()+cejas()+nariz+boca['s'],
   '<path d="M150 280C150 160 220 104 300 104s150 56 150 176c-40 -30 -110 -52 -146 -112 -30 62 -104 82 -154 112z" fill="#3a2420"/>',
   ''.join(f'<path d="M{x} 560l-44 -26v52zM{x} 560l44 -26v52z" fill="#ee7f5c"/><circle cx="{x}" cy="560" r="13" fill="#c9573a"/>' for x in(112,488))]),
 'beto':dict(piel='#8f5a3c',capas=[cuerpo('#2f7d63'),camisa(),cuello('#7d4c31')+cara('#8f5a3c'),
   cachetes('#b56a4c')+ojos(300,64)+cejas(-6)+nariz+boca['o'],
   ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#201412"/>' for x,y,r in((168,220,46),(200,160,52),(262,122,56),(332,118,56),(396,154,52),(432,216,46),(240,176,44),(360,176,44),(300,160,48))),
   '<g fill="none" stroke="#e6a93c" stroke-width="13"><circle cx="236" cy="300" r="50"/><circle cx="364" cy="300" r="50"/><path d="M286 296q14 -10 28 0M186 292l-26 -8M414 292l26 -8"/></g>']),
 'ana':dict(piel='#e2ac85',capas=[
   '<path d="M126 440C96 210 170 90 300 90s204 120 174 350c-60 30 -110 -20 -174 -20s-114 50 -174 20z" fill="#7b3f1f"/>',
   cuerpo('#e6a93c'),camisa(),cuello('#cf956d')+cara('#e2ac85'),cachetes('#f09a80')+ojos()+cejas(4)+nariz+boca['d'],
   '<path d="M146 330C130 170 210 106 300 106s170 64 154 224c-20 -60 -30 -110 -60 -130 -60 26 -160 26 -196 -4 -30 40 -34 90 -52 134z" fill="#96502a"/>',
   '<path d="M440 262c30 -6 44 22 38 52 -5 26 -22 40 -34 34" fill="none" stroke="#ee6a48" stroke-width="17" stroke-linecap="round"/><circle cx="440" cy="346" r="13" fill="#fff3e4" stroke="#ee6a48" stroke-width="8"/>']),
 'memo':dict(piel='#d69a6b',capas=[cuerpo('#5fa9c4'),camisa(),cuello('#c2875a')+cara('#d69a6b'),
   ojos(300,62)+cejas(-8)+nariz+boca['r']+''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="#a8663c"/>' for x,y in((200,338),(218,350),(196,358),(400,338),(382,350),(404,358))),
   '<path d="M148 270C136 180 170 130 196 118l10 26 30 -52 24 34 34 -52 26 50 38 -40 12 46 40 -18c34 40 50 90 42 158 -26 -10 -40 -40 -52 -70 -70 24 -150 22 -202 0 -10 30 -24 58 -50 70z" fill="#1f1512"/>']),
 'sofi':dict(piel='#6e4029',capas=[
   '<circle cx="142" cy="150" r="98" fill="#170e0d"/><circle cx="458" cy="150" r="98" fill="#170e0d"/>',
   cuerpo('#ee7f5c'),camisa(),cuello('#5c331f')+cara('#6e4029'),cachetes('#9c5238')+ojos(300,62,True)+cejas(-4)+nariz+boca['r'],
   '<path d="M152 280C146 160 214 106 300 106s154 54 148 174c-30 -60 -80 -92 -148 -92s-118 32 -148 92z" fill="#241614"/>',
   '<circle cx="212" cy="156" r="20" fill="#e6a93c"/><circle cx="388" cy="156" r="20" fill="#e6a93c"/>']),
 'profe':dict(piel='#bd8158',capas=['<circle cx="300" cy="82" r="66" fill="#54352a"/>',cuerpo('#24584a'),
   '<path d="M226 502L300 660 374 502 350 486 300 560 250 486z" fill="#f3e3c4"/><path d="M288 640h24v200h-24z" fill="#1a4438"/>',cuello('#a86f48')+cara('#bd8158'),
   cachetes('#d98268')+ojos(302,62)+cejas()+nariz+boca['r'],
   '<path d="M146 300C136 160 214 100 300 100s164 60 154 200c-20 -50 -50 -90 -80 -104 -40 20 -110 20 -148 0 -30 14 -60 54 -80 104z" fill="#6b4536"/>',
   '<g fill="none" stroke="#8c2440" stroke-width="12"><rect x="186" y="262" width="100" height="78" rx="30"/><rect x="314" y="262" width="100" height="78" rx="30"/><path d="M286 292h28"/></g>',
   '<path d="M170 700h260v140H170z" fill="#ee7f5c"/><path d="M186 716h228v108H186z" fill="#f7c65b"/><path d="M296 700h10v140h-10z" fill="#c9573a"/>']),
}
def picado(c,k):
    rombo=lambda x,y,s:f'<path d="M{x} {y-s}L{x+s*.7} {y}L{x} {y+s}L{x-s*.7} {y}z"/>'
    if k==0: hoyos='<circle cx="200" cy="170" r="46"/>'+''.join(f'<path transform="rotate({a} 200 170)" d="M188 108L200 62L212 108z"/>' for a in range(0,360,45))+''.join(rombo(x,262,16) for x in(60,130,200,270,340))
    elif k==1: hoyos='<path d="M200 96c-60 -60 -130 10 -84 74 24 32 60 56 84 84 24 -28 60 -52 84 -84 46 -64 -24 -134 -84 -74z"/>'+''.join(rombo(x,y,18) for x in(48,352) for y in(90,170,250))
    else: hoyos=''.join(f'<ellipse transform="rotate({a} 200 166) translate(200 108)" rx="21" ry="40"/>' for a in range(0,360,60))+''.join(rombo(x,y,17) for x in(52,348) for y in(80,166,252))+'<circle cx="200" cy="270" r="13"/>'
    borde='M0 0H400V300'+''.join(f'a25 25 0 0 1 -50 0' for _ in range(8))+'z'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 330" width="400" height="330"><mask id="m"><path d="{borde}" fill="#fff"/><g fill="#000">{hoyos}{"".join(f"<circle cx={x} cy=302 r=7 />".replace("cx=","cx=\"").replace(" cy=302","\" cy=\"302\"").replace(" r=7"," r=\"7\"") for x in range(25,400,50))}{"".join(f"<rect x=\"{x}\" y=\"22\" width=\"14\" height=\"14\" transform=\"rotate(45 {x+7} 29)\"/>" for x in range(20,390,36))}</g></mask><path d="{borde}" fill="{c}" mask="url(#m)"/></svg>'
CART=[
 '<rect width="500" height="640" fill="#8fc9dc"/><circle cx="380" cy="130" r="66" fill="#f7c65b"/>'+''.join(f'<path transform="rotate({a} 380 130)" d="M374 34h12v-28h-12z" fill="#f7c65b"/>' for a in range(0,360,45))+'<path d="M0 420q120 -110 260 -30t240 -40V640H0z" fill="#2f7d63"/><path d="M0 520q150 -70 290 -10t210 -20v150H0z" fill="#5fa36a"/><path d="M150 420v-120l74 -66 74 66v120z" fill="#ee7f5c"/><path d="M130 312l94 -90 94 90z" fill="#8c2440"/><path d="M200 420v-62h48v62z" fill="#fffaf0"/>',
 '<rect width="500" height="640" fill="#f7c65b"/><text x="250" y="96" font-family="Gochi Hand" font-size="66" text-anchor="middle" fill="#22101a">El sonido</text>'+''.join(f'<path d="M{150+i*62} {250-i*26}q{44+i*10} {90+i*26} 0 {180+i*52}" fill="none" stroke="#8c2440" stroke-width="16" stroke-linecap="round"/>' for i in range(4))+'<path d="M50 290h50l60 -56v210l-60 -56H50z" fill="#24584a"/><text x="250" y="590" font-family="Gochi Hand" font-size="50" text-anchor="middle" fill="#8c2440">viaja y rebota</text>',
 '<rect width="640" height="460" fill="#fffaf0"/>'+''.join(f'<text x="{x}" y="{y}" font-family="Gochi Hand" font-size="120" fill="{c}" text-anchor="middle">{l}</text>' for l,x,y,c in(('A',90,140,'#ee7f5c'),('B',240,140,'#24584a'),('C',390,140,'#8c2440'),('D',540,140,'#e6a93c'),('M',90,290,'#5fa9c4'),('Ñ',240,290,'#ee7f5c'),('O',390,290,'#24584a'),('P',540,290,'#8c2440')))+''.join(f'<path d="M{40+i*96} 390l28 -44 28 44z" fill="{c}"/>' for i,c in enumerate(('#ee7f5c','#e6a93c','#2f7d63','#5fa9c4','#8c2440','#e6a93c'))),
]
with sync_playwright() as p:
    b=p.chromium.launch();import base64
    font=base64.b64encode(open(RAIZ+'hdr/chalk.ttf','rb').read()).decode()
    def foto(svg,w,h,path,k=1):
        g=b.new_page(viewport={'width':w,'height':h},device_scale_factor=k);g.set_content(f'<style>@font-face{{font-family:"Gochi Hand";src:url(data:font/ttf;base64,{font})}}body{{margin:0;font-family:"Gochi Hand"}}svg{{display:block}}</style>{svg}<span style="opacity:0">a</span>');g.evaluate('document.fonts.ready');g.wait_for_timeout(60);g.screenshot(path=path,omit_background=True,clip={'x':0,'y':0,'width':w,'height':h});g.close()
    meta={}
    for n,d in P.items():
        for i,c in enumerate(d['capas']): foto(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{c}</svg>',W,H,O+f'{n}_{i}.png')
        meta[n]=len(d['capas'])
        foto(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{"".join(d["capas"])}</svg>',W,H,O+f'p_{n}.png')
    json.dump(meta,open(O+'meta.json','w'))
    for i,(c,k) in enumerate((('#e6518a',0),('#f2b632',1),('#2f9d8a',2),('#ee6a48',0),('#4f8fd0',1),('#8c2440',2))): foto(picado(c,k),400,330,O+f'picado_{i}.png')
    for i,c in enumerate(CART):
        w,h=(640,460) if i==2 else (500,640);foto(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{c}</svg>',w,h,O+f'cartel_{i}.png')
    b.close()
from PIL import Image
o=Image.new('RGB',(1500,760),'#cfe3ea');x=0
for n in P: i=Image.open(O+f'p_{n}.png').resize((240,336));o.paste(i,(x,0),i);x+=248
x=0
for f in [f'picado_{i}' for i in range(6)]+['cartel_0','cartel_1','cartel_2']: i=Image.open(O+f+'.png').convert('RGBA');i=i.resize((160,int(160*i.height/i.width)));o.paste(i,(x,400),i);x+=166
o.save(O+'muestra.png')

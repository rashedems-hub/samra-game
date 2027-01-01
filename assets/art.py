import math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
GOLD=(244,196,82); ORANGE=(255,138,61); CREAM=(255,226,154)
def bg(W,H):
    im=Image.new('RGB',(W,H),(11,14,42)); px=im.load()
    cx,cy=W*0.5,H*0.32; R=math.hypot(W,H)*0.62
    top=(34,40,112); bot=(11,14,42)
    for y in range(H):
        for x in range(0,W):
            t=min(1,math.hypot(x-cx,y-cy)/R)
            px[x,y]=tuple(int(top[i]+(bot[i]-top[i])*t) for i in range(3))
    return im
def stars(d,W,H,n,seed=7,area=(0,0,1,0.62)):
    rnd=random.Random(seed)
    for _ in range(n):
        x=rnd.uniform(area[0],area[2])*W; y=rnd.uniform(area[1],area[3])*H; r=rnd.uniform(0.0025,0.006)*W
        a=rnd.randint(120,255)
        d.ellipse([x-r,y-r,x+r,y+r],fill=(255,240,200,a))
def crescent(layer,cx,cy,r):
    m=Image.new('L',layer.size,0); md=ImageDraw.Draw(m)
    md.ellipse([cx-r,cy-r,cx+r,cy+r],fill=255)
    md.ellipse([cx-r*0.55,cy-r*1.08,cx+r*1.25,cy+r*0.72],fill=0)
    glow=m.filter(ImageFilter.GaussianBlur(r*0.25))
    g=Image.new('RGBA',layer.size,GOLD+(0,)); g.putalpha(glow.point(lambda v:int(v*0.55)))
    layer.alpha_composite(g)
    s=Image.new('RGBA',layer.size,GOLD+(255,)); s.putalpha(m); layer.alpha_composite(s)
def lantern(layer,cx,top,h):
    d=ImageDraw.Draw(layer); u=h/140.0
    def P(pts): return [(cx+(x-30)*u, top+y*u) for x,y in pts]
    # glow
    gm=Image.new('L',layer.size,0); ImageDraw.Draw(gm).ellipse([cx-40*u,top+30*u,cx+40*u,top+110*u],fill=255)
    gm=gm.filter(ImageFilter.GaussianBlur(28*u)); g=Image.new('RGBA',layer.size,ORANGE+(0,)); g.putalpha(gm.point(lambda v:int(v*0.7))); layer.alpha_composite(g)
    d.line(P([(30,-200),(30,34)]),fill=GOLD,width=max(2,int(3*u)))
    d.polygon(P([(22,34),(38,34),(43,43),(17,43)]),fill=GOLD)
    d.polygon(P([(15,43),(45,43),(40,95),(20,95)]),fill=ORANGE)
    d.polygon(P([(22,47),(38,47),(35,91),(25,91)]),fill=CREAM)
    d.line(P([(15,43),(45,43),(40,95),(20,95),(15,43)]),fill=GOLD,width=max(2,int(3*u)),joint='curve')
    d.rounded_rectangle([cx-12*u,top+95*u,cx+12*u,top+103*u],radius=2*u,fill=GOLD)
    d.polygon(P([(26,103),(34,103),(30,117)]),fill=GOLD)
FONT=__import__('os').environ.get('SAMRA_FONT','lalezar-arabic-400-normal.ttf')
def word(layer,text,cx,cy,size,color=GOLD):
    f=ImageFont.truetype(FONT,int(size),layout_engine=ImageFont.Layout.RAQM)
    d=ImageDraw.Draw(layer)
    sh=Image.new('RGBA',layer.size,(0,0,0,0)); ImageDraw.Draw(sh).text((cx,cy+size*0.04),text,font=f,fill=(0,0,0,170),anchor='mm',direction='rtl',language='ar')
    layer.alpha_composite(sh.filter(ImageFilter.GaussianBlur(size*0.04)))
    d.text((cx,cy),text,font=f,fill=color,anchor='mm',direction='rtl',language='ar')
def art(W,H,scale=1.0,cy_shift=0.0,with_bg=True,with_word=True):
    base=bg(W,H).convert('RGBA') if with_bg else Image.new('RGBA',(W,H),(0,0,0,0))
    L=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(L)
    S=min(W,H)*scale; ox=(W-S)/2; oy=(H-S)/2+cy_shift*H
    if with_bg: stars(d,W,H,int(40*W/1024),area=(0,0,1,0.55))
    crescent(L,ox+S*0.63,oy+S*0.33,S*0.21)
    lantern(L,ox+S*0.30,oy+S*0.07,S*0.38)
    if with_word:
        word(L,'سمرة',ox+S*0.5,oy+S*0.675,S*0.29)
        word(L,'الجلاس',ox+S*0.35,oy+S*0.865,S*0.095,CREAM)
    base.alpha_composite(L); return base
if __name__=='__main__':
    import os; os.makedirs('out',exist_ok=True)
    big=art(2048,2048); big.convert('RGB').resize((1024,1024),Image.LANCZOS).save('out/icon-only.png')
    b=bg(1024,1024); ImageDraw.Draw(b)  
    b.save('out/icon-background.png')
    fg=art(2048,2048,scale=0.62,with_bg=False); fg.resize((1024,1024),Image.LANCZOS).save('out/icon-foreground.png')
    sp=art(2732,2732,scale=0.34,cy_shift=-0.02); sp.convert('RGB').save('out/splash.png'); sp.convert('RGB').save('out/splash-dark.png')
    print('done')

import os; os.makedirs('shots', exist_ok=True)
import json,sys
from PIL import Image, ImageDraw, ImageFont
d=json.load(open('preview.json'))
names=list(d.keys()); cols=4; rows=(len(names)+cols-1)//cols; S=420
im=Image.new('RGB',(cols*S,rows*S),'white'); dr=ImageDraw.Draw(im)
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13)
for k,n in enumerate(names):
    t=d[n]; P=t['P']; xs=[p[0] for p in P]; zs=[p[1] for p in P]
    x0,x1,z0,z1=min(xs),max(xs),min(zs),max(zs); sc=(S-60)/max(x1-x0,z1-z0)
    ox=(k%cols)*S+30+((S-60)-(x1-x0)*sc)/2; oz=(k//cols)*S+40+((S-60)-(z1-z0)*sc)/2
    pt=lambda p:(ox+(p[0]-x0)*sc, oz+(p[1]-z0)*sc)
    dr.line([pt(p) for p in P]+[pt(P[0])],fill=(40,40,40),width=3)
    for i in range(0,len(P),max(1,len(P)//40)):
        a=pt(P[i]); b=pt(P[(i+2)%len(P)]); dr.line([a,b],fill=(160,160,160),width=1)
    dr.ellipse([pt(P[0])[0]-6,pt(P[0])[1]-6,pt(P[0])[0]+6,pt(P[0])[1]+6],fill=(220,20,40))
    q=P[8]; dr.line([pt(P[0]),pt(q)],fill=(220,20,40),width=6)
    for i,a in enumerate(t['ap']):
        x,y=pt(a); dr.text((x+4,y-8),str(a[2]),fill=(0,90,200),font=f)
    # scale bar 500 m
    bx=(k%cols)*S+10; by=(k//cols)*S+S-14; dr.line([(bx,by),(bx+500*sc,by)],fill=(0,0,0),width=2); dr.text((bx,by-14),'500 m',fill=(0,0,0),font=f)
    dr.text(((k%cols)*S+8,(k//cols)*S+6),f"{n}  {t['len']:.0f} m  lap {t['est']:.0f}s  gap {t['md']:.0f} m",fill=(0,0,0),font=f)
im.save('shots/tracks_preview.png')

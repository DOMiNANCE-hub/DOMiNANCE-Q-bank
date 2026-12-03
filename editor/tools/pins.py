# draw candidate pins on an image to check placement: pins.py src out "label:x,y;label:x,y" [crop x0,y0,x1,y1]
import sys
from PIL import Image, ImageDraw, ImageFont
src,out,spec=sys.argv[1],sys.argv[2],sys.argv[3]
im=Image.open(src).convert('RGB'); W,H=im.size
crop=[float(v) for v in sys.argv[4].split(',')] if len(sys.argv)>4 else None
d=ImageDraw.Draw(im); r=max(W,H)/90
try: f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',int(r*2.2))
except: f=None
for item in spec.split(';'):
    lab,xy=item.split(':'); x,y=[float(v) for v in xy.split(',')]; X,Y=x*W,y*H
    d.ellipse([X-r,Y-r,X+r,Y+r],fill=(255,40,40),outline='white',width=max(2,int(r/3)))
    d.text((X+r*1.3,Y-r*1.2),lab,fill=(0,255,255),font=f,stroke_width=3,stroke_fill='black')
if crop: im=im.crop((int(crop[0]*W),int(crop[1]*H),int(crop[2]*W),int(crop[3]*H)))
im.thumbnail((1100,1100)); im.save(out,quality=88)

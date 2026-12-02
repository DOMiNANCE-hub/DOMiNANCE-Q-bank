# usage: grid.py PDF out.jpg page1 page2 ...  -> sheet of pages with 10x10 grid
import sys,subprocess,os
from PIL import Image, ImageDraw
pdf,out=sys.argv[1],sys.argv[2]; pages=[int(p) for p in sys.argv[3:]]
T=420; cols=4; ims=[]
for p in pages:
  subprocess.run(['pdftoppm','-r','45','-png','-f',str(p),'-l',str(p),'-singlefile',pdf,f'/tmp/gp{p}'],stderr=subprocess.DEVNULL)
  im=Image.open(f'/tmp/gp{p}.png').convert('RGB')
  # trim white page margins


  im.thumbnail((T,T)); d=ImageDraw.Draw(im); w,h=im.size
  for i in range(1,10):
    d.line([(w*i/10,0),(w*i/10,h)],fill=(0,255,0),width=1); d.line([(0,h*i/10),(w,h*i/10)],fill=(0,255,0),width=1)
    d.text((w*i/10+2,2),str(i),fill=(255,255,0)); d.text((2,h*i/10+2),str(i),fill=(255,255,0))
  ims.append((p,im))
rows=(len(ims)+cols-1)//cols; S=Image.new('RGB',(cols*T,rows*(T+16)),'white'); d=ImageDraw.Draw(S)
for k,(p,im) in enumerate(ims):
  x=(k%cols)*T; y=(k//cols)*(T+16); S.paste(im,(x,y+16)); d.text((x+4,y+2),f'page {p}',fill='red')
S.save(out,quality=82)

# usage: cut.py PDF page x0 y0 x1 y1 outname [rot]  (fractions of page, 0-10 grid units)
import sys,subprocess
from PIL import Image
R=__import__('os').environ.get('DPI','200')
pdf,p=sys.argv[1],int(sys.argv[2]); x0,y0,x1,y1=[float(v)/10 for v in sys.argv[3:7]]; out=sys.argv[7]; rot=int(sys.argv[8]) if len(sys.argv)>8 else 0
subprocess.run(['pdftoppm','-r',R,'-png','-f',str(p),'-l',str(p),'-singlefile',pdf,f'/tmp/hp{p}'],stderr=subprocess.DEVNULL)
im=Image.open(f'/tmp/hp{p}.png').convert('RGB'); w,h=im.size
c=im.crop((int(x0*w),int(y0*h),int(x1*w),int(y1*h)))
if rot: c=c.rotate(rot,expand=True)
c.save(f'/home/claude/crop/out/{out}.jpg',quality=92); print(out,c.size)

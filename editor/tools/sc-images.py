import os,re,csv,json,sys
from PIL import Image, ImageChops
SRC='/home/claude/src/micro'; Q='/home/claude/dominance-q-bank/'; OUT=Q+'img/sc/'
os.makedirs(OUT,exist_ok=True)
idx={}
for d,_,fs in os.walk(SRC):
  if '.git' in d: continue
  m=re.search(r'virtual\s+(?:interactive\s+)?(\w+)',d); code=m.group(1) if m else 'Practical 1'
  for f in fs:
    if re.search(r'\.(jpe?g|png)$',f,re.I): idx[f'{code}/{f}'.lower()]=os.path.join(d,f)
need=sorted({r['matched_image_key'] for r in csv.DictReader(open(Q+'editor/sc-source/past_to_pool_image_matches.csv',encoding='utf-8-sig')) if r['matched_image_key']})
def trim(im):
  g=im.convert('L')
  for bg in (255,0):
    diff=ImageChops.difference(g,Image.new('L',g.size,bg)).point(lambda p:255 if p>18 else 0)
    b=diff.getbbox()
    if b and (b[2]-b[0])*(b[3]-b[1])<0.97*g.size[0]*g.size[1]: im=im.crop(b); g=im.convert('L')
  return im
man=json.load(open(OUT+'manifest.json')) if os.path.exists(OUT+'manifest.json') else {}
for k in need:
  p=idx[k.lower()]; im=Image.open(p); im=im.convert('RGB'); im=trim(im)
  w,h=im.size; slug=re.sub(r'[^a-z0-9]+','-',k.lower().rsplit('.',1)[0]).strip('-')
  srcset=[]
  for W in (800,1600):
    if W>w and W!=800: continue
    r=im if w<=W else im.resize((W,round(h*W/w)),Image.LANCZOS)
    fn=f'{slug}-{r.size[0]}.webp'; r.save(OUT+fn,'WEBP',quality=80,method=6); srcset.append((fn,r.size[0]))
  f1,W1=srcset[0]; e={'src':'img/sc/'+f1,'w':W1,'h':round(h*W1/w),'key':k}
  if len(srcset)>1: e['src2x']='img/sc/'+srcset[1][0]; e['w2x']=srcset[1][1]
  man[k]=e
json.dump(man,open(OUT+'manifest.json','w'),indent=1)
print(len(man),'images'); os.system(f'du -sh {OUT}')

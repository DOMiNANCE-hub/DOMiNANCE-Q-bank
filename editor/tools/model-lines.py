import cv2, numpy as np
S=1400/2600
def P(a): return int(round(a/S))
def lines_mask(im, keep=(), minlen=70):
    hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV); v=hsv[:,:,2]
    dark=(v<60).astype(np.uint8)*255
    thick=cv2.morphologyEx(dark,cv2.MORPH_OPEN,np.ones((11,11),np.uint8))
    thin=cv2.subtract(dark,cv2.dilate(thick,np.ones((3,3),np.uint8)))
    m=np.zeros_like(dark)
    L=cv2.HoughLinesP(thin,1,np.pi/360,40,minLineLength=minlen,maxLineGap=8)
    for l in (L.reshape(-1,4) if L is not None else []):
        x0,y0,x1,y1=[int(t) for t in l]; cv2.line(m,(x0,y0),(x1,y1),255,9)
    m=cv2.bitwise_and(m, cv2.dilate(thin,np.ones((7,7),np.uint8)))   # only where the line really is dark
    m=cv2.dilate(m,np.ones((3,3),np.uint8),iterations=2)
    for x0,y0,x1,y1 in keep: m[y0:y1,x0:x1]=0
    return m
def run(name, im, keep):
    m=lines_mask(im,keep); out=np.zeros_like(im); cv2.xphoto.inpaint(im,255-m,out,cv2.xphoto.INPAINT_FSR_FAST)
    cv2.imwrite('/tmp/mdl/%s.png'%name,out); pv=im.copy(); pv[m>0]=(255,0,255); cv2.imwrite('/tmp/mdl/m_%s.jpg'%name,pv)
r05=cv2.imread('/tmp/wr/r05.jpg')
front=r05[P(155):P(1200), P(217):P(693)].copy(); back=r05[P(348):P(1125), P(850):P(1400)].copy()
run('r05f',front,[(0,front.shape[0]-P(80),P(160),front.shape[0])])
run('r05b',back,[(P(5),P(100),P(140),P(160))])
r07=cv2.imread('/tmp/wr/r07.jpg'); v=r07[:,P(167):].copy()
run('r07c',v,[(P(440-167),P(25),P(545-167),P(70)),(P(1170-167),P(55),P(1340-167),P(100))])

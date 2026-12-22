import numpy as np, sys, os
from PIL import Image, ImageFilter
sys.path.insert(0,'/tmp/medal'); from spec import S
N=512
# base disc: crop the generated blank around the disc, round alpha outside it
src=Image.open(''+os.path.dirname(os.path.abspath(__file__))+'/blank.jpg').convert('RGB')
g=np.asarray(src.convert('L')).astype(float)
bg=np.median(g[:40,:40]); ys,xs=np.where(np.abs(g-bg)>18)
x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max(); cx,cy=(x0+x1)/2,(y0+y1)/2; r=max(x1-x0,y1-y0)/2
print('disc',cx,cy,r)
pad=r*1.02
base=src.crop((int(cx-pad),int(cy-pad),int(cx+pad),int(cy+pad))).resize((N,N),Image.LANCZOS)
B=np.asarray(base).astype(float)/255
yy,xx=np.mgrid[0:N,0:N]; dist=np.hypot(xx-N/2+.5,yy-N/2+.5); R=N/2/1.02
alpha=np.clip((R-dist)/1.5,0,1)
def blur(a,rad): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(rad))).astype(float)/255
def shift(a,dx,dy): return np.roll(np.roll(a,dy,0),dx,1)
def hexc(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)])/255
def make(key,hi,lo,on=True):
    m=Image.open(f'mask/{key}.png').convert('L')
    sz=int(N*(0.66 if globals().get('BIG') else 0.56)); m=m.resize((sz,sz),Image.LANCZOS)
    M=np.zeros((N,N)); o=(N-sz)//2; M[o:o+sz,o:o+sz]=np.asarray(m)/255.0
    M=blur(M,0.6)
    out=B.copy()
    if not on: out=out*0.42+0.02
    # groove floor: dark, then enamel
    t=((xx+yy)/(2*N))[...,None]
    enamel=hexc(hi)*(1-t)+hexc(lo)*t
    if not on: enamel=np.ones(3)*0.16+0*t
    floor=enamel*(0.92 if on else 1)
    # inner shadow cast by the top-left wall onto the groove floor
    sh=np.clip(M-shift(M,3,4),0,1); sh=blur(sh,1.2)
    floor=floor*(1-0.75*sh[...,None])
    # thin gloss along the lower-right of the enamel
    gl=np.clip(M-shift(M,-2,-3),0,1); gl=blur(gl,0.8)
    floor=floor+(0.35 if on else 0.08)*gl[...,None]
    out=out*(1-M[...,None])+floor*M[...,None]
    # bevel outside the groove: dark lip top-left, bright lip bottom-right (metal edge catching light)
    Mo=blur(M,1.6)
    dark=np.clip(shift(Mo,-2,-3)-Mo,0,1)*(1-M); light=np.clip(shift(Mo,2,3)-Mo,0,1)*(1-M)
    out=out*(1-0.55*dark[...,None])+ (0.5 if on else 0.18)*light[...,None]
    # soft coloured bounce on the metal around the enamel
    if on:
        glow=blur(M,9)*(1-M); out=out+0.10*glow[...,None]*hexc(hi)
    out=np.clip(out,0,1)
    return Image.fromarray(np.dstack([out*255,alpha*255]).astype('uint8'),'RGBA')
if __name__=='__main__':
    cols=dict(white=('#FFFFFF','#C9CDD3'),gold=('#FFE9A8','#D9A441'),orange=('#FFC58A','#FF8A3D'),blue=('#C9D4FF','#7F8FE6'))
    keys=[('night','blue'),('dish25','gold'),('streak7','orange'),('it4','gold'),('dish1','white'),('out3','white'),('save5000','orange'),('world5','gold')]
    sheet=Image.new('RGB',(4*300+40,3*300+40),'#222')
    for i,(k,c) in enumerate(keys):
        im=make(k,*cols[c]).resize((270,270),Image.LANCZOS); sheet.paste(im,(35+(i%4)*300,35+(i//4)*300),im)
    for i,k in enumerate(['hard3','photo10','water3','chicken8']):
        im=make(k,'#FFFFFF','#FFFFFF',on=False).resize((270,270),Image.LANCZOS); sheet.paste(im,(35+i*300,35+600),im)
    sheet.save('/mnt/project-files/interface-2026-12/medali-hraviruvannia.jpg',quality=92); sheet.save('/tmp/medal/sheet.jpg',quality=92)

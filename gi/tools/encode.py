# out/*.f32 → gi/*.bin（明るさは対数8ビット、色・向きは8ビット。隣との差にして圧縮）
import numpy as np, zlib, json, os, sys, glob
from concurrent.futures import ProcessPoolExecutor
NX,NY,NZ=86,56,75; NV=NX*NY*NZ; OUT='/home/user/house-viewer/gi/'
valid=np.fromfile('out/valid.u8',np.uint8).astype(bool)
def refill(c,d):
    # 壁の中の点は、まわりの「暗い側」に寄せて埋める（外の明るさが壁の端ににじみ出ないように）
    v=np.concatenate([c,d],1).reshape(NZ,NY,NX,6).astype(np.float32); ok=valid.reshape(NZ,NY,NX).copy(); v[~ok]=0
    for _ in range(3):
        P=np.pad(v,((1,1),(1,1),(1,1),(0,0))); O=np.pad(ok,1); L=P[...,:3]@np.array([.2126,.7152,.0722],np.float32); W=O/(L+1e-7)
        s=np.zeros_like(v); w=np.zeros(ok.shape,np.float32)
        for z in(0,1,2):
            for y in(0,1,2):
                for x in(0,1,2):
                    m=abs(z-1)+abs(y-1)+abs(x-1)
                    if not m: continue
                    sl=(slice(z,z+NZ),slice(y,y+NY),slice(x,x+NX)); q=W[sl]*(1,.25,.1)[m-1]; s+=P[sl]*q[...,None]; w+=q
        new=(~ok)&(w>0); v[new]=s[new]/w[new][:,None]; ok|=new
    v=v.reshape(NV,6); return v[:,:3],v[:,3:]
def enc(n):
    a=np.fromfile(f'out/{n}.f32',np.float32); c=np.maximum(a[:NV*3].reshape(NV,3),0); d=a[NV*3:].reshape(NV,3); c,d=refill(c,d)
    y=c@np.array([.2126,.7152,.0722]); s=c.sum(1); thr=0.02 if n.startswith('lamp') else 4e-6
    on=s>thr; l=np.zeros(NV); l[on]=np.clip(np.round((np.log2(s[on])+13)*8)*2+1,1,255)
    q=np.zeros((6,NV),np.uint8); q[0]=l; ss=np.maximum(s,1e-12)
    st=4; q[1]=np.round(c[:,0]/ss*255/st)*st; q[2]=np.round(c[:,2]/ss*255/st)*st
    for k in range(3): q[3+k]=np.clip(128+np.round(d[:,k]/np.maximum(y,1e-12)*120/6)*6,1,255)
    # 光の届かない所は、前の値をそのまま続ける（圧縮のため）
    keep=q[0]>0; idx=np.where(keep,np.arange(NV),0); idx=np.maximum.accumulate(idx)
    for k in range(1,6): q[k]=q[k][idx]
    r=np.diff(q,axis=1,prepend=np.zeros((6,1),np.uint8)).astype(np.uint8)
    b=zlib.compress(r.tobytes(),9); open(OUT+n+'.bin','wb').write(b); return n,len(b),float(y.mean())
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    T=sum(np.fromfile(f,np.float32) for f in glob.glob('out/lamp[0-9]*.f32')); T.tofile('out/lampall.f32')
    names=sorted(os.path.basename(f)[:-4] for f in glob.glob('out/*.f32'))
    with ProcessPoolExecutor(4) as ex: res=list(ex.map(enc,names))
    print(' '.join(f'{n}:{b//1024}K' for n,b,_ in res),'合計',sum(b for _,b,_ in res)//1024,'K')
    s=np.fromfile('sky.bin',np.float32).reshape(512,1024,3); th=(np.arange(512)+.5)/512*np.pi; ph=((np.arange(1024)+.5)/1024-.5)*2*np.pi
    D=np.stack([np.sin(th)[:,None]*np.cos(ph)[None],np.cos(th)[:,None]*np.ones((1,1024)),np.sin(th)[:,None]*np.sin(ph)[None]],-1); w=np.sin(th)[:,None]*np.ones((1,1024)); w/=w.sum()
    c=(s*w[...,None]).sum((0,1)); lum=s@np.array([.2126,.7152,.0722]); d=(D*(lum*w)[...,None]).sum((0,1))/(lum*w).sum()
    sc=json.load(open('scene.json')); R=sc['lights']['rooms']
    L=sum(k*np.fromfile(f'out/{n}.f32',np.float32)[:NV*3].reshape(NZ,NY,NX,3).mean(-1) for n,k in (('sky',1),('sun9',3),('sun10',3)))/1; dark=[]
    V=valid.reshape(NZ,NY,NX)
    for r in R:
        if r['fl'] not in(1,2): continue
        vals=[]; y0=round(((.59 if r['fl']==1 else 3.59)+1-.03)/.125)
        for a,b,e,f in r['r']:
            x0,x1,z0,z1=[round(((v-o)/100-g)/.125) for v,o,g in((a+20,477.75,-5.3125),(e-20,477.75,-5.3125),(b+20,409.5,-4.6),(f-20,409.5,-4.6))]
            q=L[z0:z1+1,y0:y0+5,x0:x1+1]; m=V[z0:z1+1,y0:y0+5,x0:x1+1]; vals+=list(q[m])
        v=float(np.median(vals)) if vals else 1; print(r['id'],round(v,5))
        if v<0.0015: dark.append(r['id'])
    json.dump(dict(sky=[round(float(v),4) for v in [*c,*d]],rooms=[r['id'] for r in R],lm=[r['lm'] for r in R],dark=dark,K=0.0011,clamp=float(s.max())),open(OUT+'meta.json','w'))
    print(open(OUT+'meta.json').read())

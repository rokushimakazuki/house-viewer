import numpy as np
d=open('/home/user/house-viewer/assets/sky/sky_1k.hdr','rb').read()
i=d.index(b'\n\n')+2; j=d.index(b'\n',i); dims=d[i:j].split(); H=int(dims[1]);W=int(dims[3]); p=j+1
img=np.zeros((H,W,4),np.uint8); b=np.frombuffer(d,np.uint8)
for y in range(H):
    assert b[p]==2 and b[p+1]==2; p+=4
    for c in range(4):
        x=0
        while x<W:
            n=int(b[p]);p+=1
            if n>128: img[y,x:x+n-128,c]=b[p];p+=1;x+=n-128
            else: img[y,x:x+n,c]=b[p:p+n];p+=n;x+=n
rgb=img[...,:3]*np.exp2(img[...,3:].astype(np.float32)-136)
th=(np.arange(H)+.5)/H*np.pi; w=np.sin(th)[:,None]*np.ones((1,W)); up=(th<np.pi/2)
lum=rgb@np.array([.2126,.7152,.0722])
print(W,H,'max',lum.max(),'mean up',(lum*w)[up].sum()/w[up].sum(),'median',np.median(lum[up]),'p99.9',np.percentile(lum[up],99.9))
cos=np.cos(th)[:,None]
print('E horiz', (rgb*(w*cos)[...,None])[up].sum((0,1))*(np.pi/H)*(2*np.pi/W))
c=np.minimum(rgb, 4*np.maximum(1e-6,1)*np.percentile(lum[up],95)); print('clamped E',(c*(w*cos)[...,None])[up].sum((0,1))*(np.pi/H)*(2*np.pi/W), 'low', c[~up].mean((0,1)))
c[:].astype(np.float32).tofile('sky.bin')
yx=np.unravel_index(lum.argmax(),lum.shape); print('sun at',yx)

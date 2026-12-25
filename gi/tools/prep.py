import json,math,numpy as np
s=json.load(open('scene.json'))
np.array([[m[0],m[1],m[2],m[3]] for m in s['mats']],np.float32).tofile('mats.bin')
np.array([d for k in 'wes' for d in s['suns'][k]['dirs']],np.float32).tofile('suns.bin')
rooms=[r['id'] for r in s['lights']['rooms']]
L=[]
def add(p,d,k,lm,r): L.append([*p,*d,k,lm,0,r])
from collections import Counter
for f in s['lights']['fx']:
    r=rooms.index(f['rid']); t=f['type']; o=f['o']; lm=f['lm']
    if t in('dl','dlh'): add(f['src'],(0,-1,0),1,lm,r)
    elif t=='ceil': add(f['src'],(0,-1,0),2,lm,r)
    elif t=='pend': add(f['src'],(0,-1,0),2,lm*.85,r); add([f['src'][0],f['src'][1]+.3,f['src'][2]],(0,1,0),2,lm*.15,r)
    elif t=='rail':
        for m in f['mesh']: add([m['p'][0],m['p'][1]-.02,m['p'][2]],(0,-1,0),1,lm/len(f['mesh']),r)
    elif t=='cove':
        # 細い光の帯：30cm ごとの点に分ける。上向き
        tot=sum(m['s'][0] for m in f['mesh'])
        for m in f['mesh']:
            n=max(1,round(m['s'][0]/.3))
            for i in range(n):
                q=((i+.5)/n-.5)*m['s'][0]
                add([m['p'][0]+q*math.cos(m['ry']),m['p'][1]+.03,m['p'][2]-q*math.sin(m['ry'])],(0,1,0),2,lm*(m['s'][0]/tot)/n,r)
    else: add([f['src'][0],f['src'][1],f['src'][2]],(0,-1,0),0,lm,r)
print(len(L),'lamps',Counter(f['type'] for f in s['lights']['fx']))
json.dump(rooms,open('rooms.json','w'))
np.array(L,np.float32).tofile('lamps.bin')

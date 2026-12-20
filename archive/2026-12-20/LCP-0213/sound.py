import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter,sosfilt
from film import cue
s=48000
N=s*cue[-1];out=np.zeros((N,2))
rng=np.random.default_rng(40)
def play(at,n,f,vol,typ,pan=0):
 i=int(at*s);t=np.arange(min(N-i,int(n*s)))/s
 p=2*np.pi*t*f
 if typ=='pad':
  a=sum(np.sin(p*r+0.28*np.sin(t*3)) for r in [1,.997,1.003,2.002])*.24*np.minimum(1,t/.85)*np.minimum(1,(n-t)/1.6)
 if typ=='key':
  a=(np.sin(p+.6*np.sin(p*2)*np.exp(-t*5))+.18*np.sin(p*3.01))*np.exp(-t*3.4)*np.minimum(1,t*125)
 if typ=='hit':a=np.sin(p-11*np.exp(-t*29))*np.exp(-t*6)*np.minimum(1,t*450)
 if typ=='air':a=sosfilt(butter(2,[f,f*4],fs=s,btype='bandpass',output='sos'),rng.normal(size=len(t)))*np.sin(np.pi*t/n)**3
 out[i:i+len(t)]+=a[:,None]*vol*np.array([1-pan,1+pan])*np.clip((n-t[:,None])/.03,0,1)
for a in [1,1.31]:play(a,1.5,880,.095,'key')
for a in cue[1:-1]:play(a-.96,1.45,440,.057,'air');play(a,1.4,48,.31,'hit')
for j,ch in enumerate([[38,45,52,53],[34,41,48,53],[38,45,52,53],[41,48,55,57],[34,41,48,53],[36,43,50,55],[38,45,52,53],[34,41,48,53],[36,43,50,55],[38,45,52,57]]):
 a=cue[j];step=(cue[j+1]-a)/16
 hz=lambda k:440*2**((k-69)/12)
 for m,k in enumerate(ch):play(a,step*16+1.6,hz(k),.15 if j>1 else .065,'pad',(m-1.5)*.24)
 play(a,step*16+1,hz(ch[0]-12),.245,'pad')
 for b in range(16):
  h=a+b*step
  if b%4==0 and j<9:play(h,.64,51,.26,'hit')
  if j in range(2,9) and (b%2==0 or j>=5):
   f=hz(ch[[0,1,2,1,3,1,2,1][b%8]]+12)
   play(h,1.5,f,.085 if b%2==0 else .04,'key',.31*(-1)**b)
   play(h+.375,1.35,f,.026,'key',-.45)
  if j in range(4,8) and b%2:play(h,.12,3800,.054,'air',.33*(-1)**(b//2))
for j in range(3):play(cue[-2]+j*.39,3,[293.66,440,587.33][j],.14,'key')
out*=np.minimum(1,np.arange(N)[::-1]/s/1.9)[:,None]
write('bed.wav',s,(np.tanh(out)*30000).astype('int16'))

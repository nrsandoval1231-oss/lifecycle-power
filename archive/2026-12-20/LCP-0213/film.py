from PIL import Image,ImageDraw,ImageFont
import math, numpy as np,sys,functools
from math import sin,cos,pi
W,H=1920,1080
y,x=np.mgrid[0:H,0:W]
g=np.exp(-((x-1400)**2+(y-520)**2)/480000)
bg=Image.fromarray(np.uint8(np.stack([5+5*g,13+35*g,25+58*g],axis=2)+np.random.default_rng(3).normal(0,.65,(H,W,1))))
del g,x,y
a=ImageDraw.Draw(bg)
for x in range(0,W,48):
 for y in range(0,H,48):a.point((x,y),'#457188')
white='#f2f8ff';blue='#55e1ff';grey='#98b6c9';line='#21445e';amber='#ffb466'
@functools.lru_cache(None)
def font(n,b):
 return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf' if b==2 else '/usr/share/fonts/truetype/artifacts/inter/Inter_'+('700Bold' if b else '400Regular')+'.ttf',n)
def tx(x,y,s,n,c=white,b=1,anchor='lm'):
 d.text((x,y),s,font=font(n,b),fill=c,anchor=anchor)
def ln(p,c=line,w=2):d.line(p,c,w)
def ring(x,y,r,c,w=2):d.ellipse((x-r,y-r,x+r,y+r),outline=c,width=w)
def rotor(t,X,Y,R):
 for j in (1.04,1.16,1.34):ring(X,Y,R*j,line)
 for k in range(120):
  u=k*pi/60
  p=lambda r:(X+R*r*cos(u),Y+R*r*sin(u))
  ln([p(1.09),p(1.14 if k%5==0 else 1.11)],grey if k%5==0 else line,2)
 for j in range(2):
  for k in range(40):
   u=k*pi/20+t*(.15 if j else -.08)
   def pt(r,q):return (X+R*r*cos(u+q),Y+R*r*sin(u+q))
   for h in range(6):
    def blade(r,z):return pt(r,.39*r*r+.134*z*(1.4-r*.45))
    pts=[blade(r,h/6) for r in [.24,.4,.6,.8,1]]+[blade(r,(h+1)/6) for r in [1,.8,.6,.4,.24]]
    d.polygon(pts,[(110,195,221),(68,141,171),(38,99,138),(19,67,105),(12,45,74),(10,32,51)][h] if j else '#183a52')
   ln([blade(r,0) for r in [.24,.4,.6,.8,1]],'#9adcf5' if j else line,2)
 for r,c in [(.29,line),(.27,'#07192b'),(.20,'#2d6686'),(.18,'#0b263e'),(.10,'#08172c')]:
  q=r*R;d.ellipse((X-q,Y-q,X+q,Y+q),c,outline='#69aac5',width=2)
 for k in range(16):
  u=k*pi/8+t*.15;ring(X+.237*R*cos(u),Y+.237*R*sin(u),5,grey,3)
def trace(t,yy,amp,alert=False):
 for y in range(yy-180,yy+181,60):ln([(104,y),(1816,y)],line,1)
 p=[]
 for x in range(104,1816,2):
  v=x-t*105
  p.append((x,yy+amp*(.34*sin(v*.024)+.2*sin(v*.05)+.15*cos(v*.007)+.07*sin(v*.12)-1.6*np.exp(-((v-790)/29)**2))))
 for w,c in [(14,'#0a3854'),(7,'#0c6a89'),(3,blue)]:ln(p,c,w)
 if alert:
  x,y=min(p,key=lambda z:z[1]);ring(x,y,16,amber,6);ring(x,y,int(22+34*(t%1)),amber)
def plant(t):
 ang=.55+.07*sin(.6*t)
 def pt(x,y,z):
  u=x*cos(ang)-y*sin(ang);v=x*sin(ang)+y*cos(ang)
  return (1370+u,585+.49*v-z)
 def box(x,y,z,w,l,h,C):
  p=[pt(x,y,z),pt(x+w,y,z),pt(x+w,y+l,z),pt(x,y+l,z)]
  q=[(a,b-h) for a,b in p]
  for f,c in [([p[1],p[2],q[2],q[1]],C[0]),([p[2],p[3],q[3],q[2]],C[1]),(q,C[2])]:d.polygon(f,c,outline='#6994af')
 C=['#0b2940','#134364','#34709a'];B=['#0a4685','#1061b0','#57a5de'];S=['#3b596c','#738a9a','#c3d5df']
 box(-380,-415,-18,760,830,18,C)
 for j in range(5):
  y=-360+150*j
  box(-345,y,0,420,104,15,C);box(-337,y+5,15,395,94,64,B)
  for i in range(13):ln([pt(-314+i*9,y+100,31),pt(-314+i*9,y+100,67)],line,3)
  box(-298,y+15,79,104,74,54,S)
  for i in range(5):ln([pt(-298,y+90,85+i*9),pt(-194,y+90,85+i*9)],line,3)
  box(-63,y+17,79,66,70,107,S);box(-58,y+22,186,56,60,1,C)
  ln([pt(75,y+51,2),pt(293,y+51,2)],blue,5)
  box(149,y+12,0,75,78,58,S)
  for i in range(5):box(154+i*13,y+27,58,6,48,15,C)
 ln([pt(293,-309,3),pt(293,333,3)],blue,6)
 box(238,290,0,107,77,71,S)
cue=[0,4,7,12,17,22,27,33,38,43,48]
def frame(T):
 global d
 i=sum(T>=v for v in cue)-1;t=T-cue[i];dur=cue[i+1]-cue[i]
 im=bg.copy();d=ImageDraw.Draw(im)
 def ease(k):return 1-max(0,1-max(0,k))**3
 def title(a,b,c,sz=99):
  tx(104,308,a,29,blue,2)
  tx(100,452+50*(1-ease(t*1.7)),b,sz)
  if t>.22:tx(100,575+50*(1-ease((t-.22)*1.7)),c,sz,blue)
 if i==0:
  tx(100,228,'DATA CENTER   /   ILLUSTRATIVE SCENARIO',29,grey,2)
  tx(90,409,'02:13 AM',175)
  trace(t,755,125,True)
  if t>1:tx(1816,432,'TURBINE ALERT',49,amber,2,'rm')
 if i==1:
  for k in range(6):ring(960,525,int(120+k*110+50*t),line)
  tx(960,526,'Who takes the call?',134,white,1,'mm')
 if i==2:
  rotor(t,1430,510,340+13*t)
  title('LIFE CYCLE POWER','Our in-house','turbine team.',89)
  tx(104,735,'Operations, service and maintenance',40,grey,0)
 if i==3:
  tx(104,225,'SERVICE & OPERATIONS   /   ILLUSTRATIVE SIGNAL',26,grey,2)
  for j,v in enumerate(['Monitor.','Investigate.','Maintain.']):
   if t>j*dur*.28:tx([97,620,1310][j],400,v,91,blue if j==min(2,int(t/(dur*.28))) else white)
  trace(t,740,82)
 if i==4:
  plant(t);title('SITE ENGINEERING','Your next','phase?',112)
  tx(104,762,'We size the plant to your load profile.',36,grey,0)
 if i==5:
  rotor(t,1510,546,397-12*t)
  tx(104,303,'LIFE CYCLE POWER   /   FLEET CAPACITY',30,blue,2)
  tx(88,508,'1.3+ GW',191)
  tx(104,721,'Project availability varies.',38,grey,0)
 if i==6:
  tx(105,231,'FOUR MANUFACTURERS   /   MORE WAYS TO MATCH YOUR LOAD',29,blue,2)
  for j,s in enumerate(['Solar Turbines','Mitsubishi','GE','Baker Hughes']):
   if t>=j*.55:
    y=363+j*142
    tx(104,y,'0'+str(j+1),33,blue,2);tx(230+100*(1-ease((t-j*.55)*2)),y,s,80)
    ln([(104,y+71),(1816,y+71)])
    for z in range(12):ln([(1615+z*15,y-25),(1590+z*15,y+25)],blue if z<(t*5+j*4)%15 else line,7)
 if i==7:
  plant(t+4);title('BALANCE OF PLANT','One integrated','plant.',92)
  tx(104,730,'Fuel, turbines and electrical systems',36,grey,0)
 if i==8:
  trace(t,775,85)
  tx(960,320,'Bring us your load profile.',104,white,1,'mm')
  if t>.85:tx(960,471,'Meet the people who’ll run your plant.',72,blue,0,'mm')
 if i==9:
  for j in range(6):ring(960,540,445+75*j+int(18*t),line)
  tx(960,467,'Life Cycle Power',147,white,1,'mm')
  tx(960,629,'lifecyclepower.com',56,blue,0,'mm')
 if i<9:
  tx(104,89,'Life Cycle Power',38)
  tx(1816,89,'DATA CENTER POWER     /     '+str(i+1).zfill(2),25,grey,2,'rm')
  ln([(104,991),(1816,991)]);ln([(104,991),(104+1712*T/cue[-1],991)],blue,4)
 if t<.2 or dur-t<.14 or (i==9 and dur-t<.8):im=Image.blend(Image.new('RGB',im.size,'#050d19'),im,min(1,t/.2,(dur-t)/(.8 if i==9 else .14)))
 return im
if __name__=='__main__':
 if len(sys.argv)>1:
  for f in range(cue[-1]*30):sys.stdout.buffer.write(frame(f/30).tobytes())
 else:
  m=Image.new('RGB',(960,1350))
  for i,k in enumerate(cue[:-1]):m.paste(frame(k+min(3,cue[i+1]-k-.5)).resize((480,270)),(480*(i%2),270*(i//2)))
  m.save('check.jpg',quality=92)

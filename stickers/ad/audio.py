import numpy as np, subprocess, wave
SR=48000; D=56.0; N=int(SR*D); t=np.arange(N)/SR
rng=np.random.default_rng(3)
def env(points):  # piecewise linear [(time,val),...]
    xs,ys=zip(*points); return np.interp(t,xs,ys)
def lp(x,fc):  # one-pole lowpass, vectorised via FFT filter
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); H=1/np.sqrt(1+(f/fc)**4); return np.fft.irfft(X*H,len(x))
def hp(x,fc):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); H=1/np.sqrt(1+(fc/np.maximum(f,1e-3))**4); return np.fft.irfft(X*H,len(x))
def bp(x,lo,hi): return hp(lp(x,hi),lo)
def pink(n):
    X=np.fft.rfft(rng.standard_normal(n)); f=np.fft.rfftfreq(n,1/SR); X/=np.sqrt(np.maximum(f,20)); y=np.fft.irfft(X,n); return y/np.abs(y).max()
def place(buf,sig,start,gain=1.0):
    i=int(start*SR); j=min(N,i+len(sig)); 
    if i<N: buf[i:j]+=sig[:j-i]*gain
def reverb(x,sec=2.2,mix=.3):
    n=int(sec*SR); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/SR*3.2/sec*2.3); ir=lp(ir,5000); ir/=np.sqrt((ir**2).sum())
    L=len(x)+n; y=np.fft.irfft(np.fft.rfft(x,L)*np.fft.rfft(ir,L),L)[:len(x)]; return x*(1-mix)+y*mix

# ---------- RAIN ----------
pn=pink(N); wn=rng.standard_normal(N)
rain_bed=bp(pn,250,9000)*0.9+hp(wn,3000)*0.08
# droplets: sparse clicks
drops=np.zeros(N); idx=rng.integers(0,N,9000); drops[idx]=rng.uniform(-1,1,9000); drops=bp(drops,1500,8000)*3
rain=(rain_bed+drops)
rain_int=env([(0,0),(1.2,.85),(20,.9),(23,1.1),(27.3,1.15),(27.6,.55),(29.5,.75),(31.2,.75),(31.3,.5),(44.6,.5),(44.7,.6),(47.6,.35),(52,.12),(56,0)])
interior=(t>31.2)&(t<44.6)
rain_muf=lp(rain,900)*1.6
rain_mix=np.where(interior,rain_muf,rain)*rain_int
# roof drumming inside auto
roof=np.zeros(N); k=rng.integers(int(31.2*SR),int(44.6*SR),2500); roof[k]=rng.uniform(.5,1,len(k)); roof=bp(roof,300,2500)*2.5
sfx=rain_mix*0.55+roof*0.5

# ---------- THUNDER ----------
def thunder(dur,seed):
    r=np.random.default_rng(seed); n=int(dur*SR); x=r.standard_normal(n); x=lp(x,180)
    e=np.exp(-np.arange(n)/SR*1.4)*(1-np.exp(-np.arange(n)/SR*25)); crack=hp(r.standard_normal(n),800)*np.exp(-np.arange(n)/SR*12)*.25
    y=(x/np.abs(x).max()*e+crack); return y
place(sfx,thunder(5,1),1.25,1.1); place(sfx,thunder(4,2),24.0,.7); place(sfx,thunder(4,5),9.0,.35)

# ---------- BUS ----------
bus_e=env([(0,.0),(0.5,.5),(5.2,.55),(6.6,.8),(9.5,.15),(11,0),(56,0)])
f0=env([(0,38),(6.5,38),(8,55),(11,62)])
ph=2*np.pi*np.cumsum(f0)/SR
bus=(np.sign(np.sin(ph))*.4+np.sin(ph*2)*.3)+lp(rng.standard_normal(N),300)*.5
sfx+=lp(bus,420)*bus_e*.35
hiss=hp(rng.standard_normal(int(1.1*SR)),2500)*np.exp(-np.linspace(0,4,int(1.1*SR)));place(sfx,hiss,2.9,.25)
def ding(f,dur=1.2):
    n=int(dur*SR); tt=np.arange(n)/SR; return (np.sin(2*np.pi*f*tt)+.5*np.sin(2*np.pi*f*2.76*tt))*np.exp(-tt*4)
place(sfx,ding(1950),6.2,.18); place(sfx,ding(1950),6.55,.18)
# footsteps / splashes
def splash(a=1):
    n=int(.18*SR); return bp(rng.standard_normal(n),400,5000)*np.exp(-np.linspace(0,9,n))*a
for s in np.arange(3.5,5.2,.42): place(sfx,splash(),s,.35)
for s in np.arange(18.95,20.0,.4): place(sfx,splash(),s,.3)

# distant dog bark
def bark():
    n=int(.22*SR); tt=np.arange(n)/SR; f=np.interp(tt,[0,.05,.22],[380,620,300]); y=np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*np.exp(-tt*14)*(1-np.exp(-tt*200)); return lp(y,1500)
place(sfx,reverb(np.pad(bark(),(0,SR)),1.5,.6),10.0,.08); place(sfx,reverb(np.pad(bark(),(0,SR)),1.5,.6),10.35,.07)

# ---------- PHONE ----------
vib=np.zeros(int(1.2*SR)); tt=np.arange(len(vib))/SR; vib=np.sin(2*np.pi*170*tt)*((tt%0.6)<0.35)*.6; place(sfx,lp(vib,900),11.15,.4)
ring_n=int(1.6*SR); tt=np.arange(ring_n)/SR; gate=((tt%2.0)<0.4)|(((tt%2.0)>0.6)&((tt%2.0)<1.0))
ring=(np.sin(2*np.pi*400*tt)+np.sin(2*np.pi*450*tt))*gate*.5; place(sfx,bp(ring,300,3400),13.2,.22)
beep=np.sin(2*np.pi*950*np.arange(int(.3*SR))/SR); place(sfx,np.concatenate([beep,np.zeros(int(.1*SR)),beep*.8]),14.3,.12)
for k_ in range(4): place(sfx,bp(rng.standard_normal(int(.03*SR)),2000,6000)*.5,15.4+k_*.22,.2)  # key taps

# ---------- MOTORCYCLE ----------
bt=env([(0,0),(17.2,0),(17.3,.02),(20.9,.7),(21.35,1.0),(22.6,.15),(24,0),(56,0)])
bf=env([(0,70),(17.2,70),(21.2,78),(21.45,52),(24,48)])
ph=2*np.pi*np.cumsum(bf)/SR; bk=(np.sign(np.sin(ph))*.5+np.sin(ph*.5)*.4)
bike=lp(bk,env([(0,600),(20,900),(21.3,2400),(23,700)]).mean())+bp(rng.standard_normal(N),500,3000)*.15
sfx+=bike*bt*.35
big=bp(rng.standard_normal(int(.9*SR)),300,6000)*np.exp(-np.linspace(0,5,int(.9*SR)))*np.minimum(1,np.linspace(0,8,int(.9*SR))); place(sfx,big,21.2,.6)

# ---------- HEARTBEAT ----------
def beat():
    n=int(.35*SR); tt=np.arange(n)/SR; y=np.sin(2*np.pi*48*tt)*np.exp(-tt*16)+.6*np.sin(2*np.pi*42*(tt-.16))*np.exp(-np.maximum(0,tt-.16)*16)*(tt>.16); return y
bt_t=22.6
while bt_t<27.2:
    place(sfx,beat(),bt_t,.55*min(1,(bt_t-22.0)/2)); bt_t+=np.interp(bt_t,[22.6,27.2],[.95,.62])

# ---------- AUTO-RICKSHAW ----------
ae=env([(0,0),(27.55,0),(27.6,.02),(29.6,.75),(30.3,.55),(31.2,.45),(31.3,.28),(44.6,.28),(44.7,.35),(47.6,.15),(50,0),(56,0)])
af=env([(0,26),(27.6,28),(29.5,31),(30.2,19),(31.2,20),(32.6,30),(44.6,31),(47.6,32)])
ph=2*np.pi*np.cumsum(af)/SR; pulse=np.maximum(0,np.sin(ph))**6
auto=lp(rng.standard_normal(N),700)*pulse*2.2+np.sin(ph*2)*.25*pulse
auto_sig=np.where(interior,lp(auto,500)*1.3,lp(auto,1800))
sfx+=auto_sig*ae*.5
sq_n=int(.6*SR); tt=np.arange(sq_n)/SR; squeal=np.sin(2*np.pi*(2300-400*tt)*tt)*np.exp(-tt*5)*np.minimum(1,tt*20); place(sfx,squeal,29.95,.04)

# ---------- MUSIC ----------
mus=np.zeros(N)
def saw(f,n,det=0):
    tt=np.arange(n)/SR; y=np.zeros(n)
    for d in (-det,0,det): y+=2*((tt*f*(1+d))%1)-1
    return y/3
def note(f,start,dur,kind='pad',amp=1.0,att=.8,rel=1.5):
    n=int((dur+rel)*SR); tt=np.arange(n)/SR
    a=np.minimum(1,tt/att)*np.where(tt<dur,1,np.exp(-(tt-dur)*3/rel))
    if kind=='pad': y=lp(saw(f,n,.004),min(1800,f*5))
    elif kind=='piano': y=sum(np.sin(2*np.pi*f*h*tt)*np.exp(-tt*(1.4+h*.9))/h**1.3 for h in range(1,7)); a=np.minimum(1,tt/.005)*np.where(tt<dur+rel,1,0)
    elif kind=='flute': vib=1+.006*np.sin(2*np.pi*5.2*tt); y=np.sin(2*np.pi*np.cumsum(f*vib)/SR)+.15*np.sin(4*np.pi*np.cumsum(f*vib)/SR)+lp(rng.standard_normal(n),3000)*.04
    elif kind=='sub': y=np.sin(2*np.pi*f*tt)
    place(mus,y*a*amp,start)
# tension: low strings D minor drone + pulse
note(73.4,2.5,25,'pad',.35,att=6,rel=.4)          # D2
note(110,8,19.2,'pad',.22,att=5,rel=.4)           # A2
note(116.5,16,11.2,'pad',.18,att=4,rel=.4)        # Bb2 (tension)
note(36.7,12,15.2,'sub',.35,att=6,rel=.3)
pl_t=13.0
while pl_t<27.0:
    place(mus,lp(saw(73.4,int(.25*SR)),500)*np.exp(-np.linspace(0,6,int(.25*SR)))*.25*min(1,(pl_t-13)/5),pl_t); pl_t+=.5
# silence 27.3-30.2, then resolution in D major with Kerala-ish flute (Mohanam: D E F# A B)
D3,E3,Fs3,G3,A3,B3=146.8,164.8,185.0,196.0,220.0,246.9
chords=[(30.3,[D3/2,D3,Fs3,A3]),(34.3,[B3/2,D3,Fs3,B3]),(38.3,[G3/2,D3,G3,B3]),(42.3,[A3/2,E3,A3,Fs3*2/2]),(46.3,[D3/2,D3,Fs3,A3])]
for st,ch in chords:
    for f in ch: note(f,st,3.6,'pad',.12,att=1.2,rel=2.5)
    for i,f in enumerate(ch[1:]): note(f*2,st+i*.18,3.0,'piano',.16,rel=.5)
mel=[(31.2,'A4',.9),(32.1,'B4',.6),(32.7,'A4',.6),(33.3,'F#4',1.4),(35.5,'E4',.7),(36.2,'F#4',.7),(36.9,'A4',1.6),(44.8,'B4',.7),(45.5,'A4',.7),(46.2,'F#4',.7),(46.9,'E4',.6),(47.6,'D4',3.5)]
fm={'D4':293.7,'E4':329.6,'F#4':370.0,'A4':440.0,'B4':493.9}
for st,nm,d in mel: note(fm[nm],st,d,'flute',.13,att=.12,rel=.8)
# final brand chord
for f in [D3/2,D3,Fs3,A3,D3*2]: note(f,47.6,5.5,'pad',.13,att=.8,rel=3)
note(D3*4,47.6,5,'piano',.18,rel=.5); note(A3*2,47.75,5,'piano',.12,rel=.5); note(Fs3*2,47.9,5,'piano',.12,rel=.5)
mus=reverb(mus,3.0,.35)
mus*=env([(0,1),(27.1,1),(27.45,0),(30.1,0),(30.4,1),(54,1),(56,0)])

# ---------- VOICE + DUCK ----------
vo=subprocess.run(['ffmpeg','-v','error','-i','vo.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout
vo=np.frombuffer(vo,dtype=np.float32).astype(np.float64)
V=np.zeros(N); place(V,vo,1.5,1.0)
a=np.abs(V); w=int(.25*SR); envv=np.convolve(a,np.ones(w)/w,'same'); envv=envv/envv.max()
duck=1-0.55*np.clip(envv*6,0,1)
V=reverb(V,.9,.08)
sfx*=1-0.35*np.clip(envv*6,0,1)
mix_m=V*1.0+mus*0.55*duck+sfx*0.55
mix_m*=env([(0,0),(0.4,1),(55.2,1),(56,0)])
# stereo: widen rain/music slightly using decorrelated copies
sideL=lp(pink(N),6000)*rain_int*.03
L=mix_m+sideL; R=mix_m-sideL
st=np.stack([L,R],1); st/=np.abs(st).max()/0.89
pcm=(st*32767).astype(np.int16)
with wave.open('mix.wav','wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
print('ok', st.shape)

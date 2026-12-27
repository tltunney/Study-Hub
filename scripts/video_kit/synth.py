"""Render podcast audio.  python3 -I synth.py LINES.json AUDIO_DIR CUES_OUT.json [--offset N]
LINES.json = [[["N"|"A"|"B"|"C", text, seconds to think?], ...], ...] (one list per scene).
Writes AUDIO_DIR/s{offset+i}.mp3 and CUES_OUT.json ([[start,end] per line] per scene).
Natural pacing: per-sentence synthesis, trimmed silences, loudness matching, varied gaps,
quick back-channel replies, slight speed jitter."""
import sys,json,subprocess,os,re,random
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
args=[a for a in sys.argv[1:] if not a.startswith('--')]
off=int(sys.argv[sys.argv.index('--offset')+1]) if '--offset' in sys.argv else 0
if '--offset' in sys.argv: args.remove(str(off))
lines_f,out,cues_f=args[:3]
M=os.environ.get('TTS_DIR',os.path.expanduser('~/tts'))
k=Kokoro(f'{M}/kokoro-v1.0.onnx',f'{M}/voices-v1.0.bin')
# Voices: N = the professor, A = Maya, B = Leo, C = Sam. Defaults are Kokoro's best-rated voices; a course can pick any
# voice in voices-v1.0.bin (list them: python3 -I voices.py) via course.json "voices": {"N": ["af_heart", 0.96, "en-us"]}.
V={'N':('af_heart',0.96,'en-us'),'A':('af_bella',1.02,'en-us'),'B':('am_michael',0.99,'en-us'),'C':('am_puck',1.0,'en-us')}
try: V.update({k:tuple(v) for k,v in json.loads(os.environ.get('VOICES') or '{}').items()})
except Exception as e: print('ignoring VOICES:',e)
# Finishing: a small room, gentle compression, a faint room tone and loudness matching, so it sounds recorded.
FINISH=('[0:a]highpass=f=70,equalizer=f=3200:t=q:w=1.2:g=1.5,acompressor=threshold=-21dB:ratio=2.2:attack=6:release=140,'
        'aecho=0.85:0.5:23|41:0.05|0.035[v];anoisesrc=color=pink:amplitude=0.0016:sample_rate=24000[n];'
        '[v][n]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-17:TP=-1.5:LRA=9[o]')
os.makedirs(out,exist_ok=True); SR=24000; rng=random.Random(7)
def trim(a,thr=0.012,keep=0.03):
    idx=np.where(np.abs(a)>thr)[0]
    if len(idx)==0: return a
    return a[max(0,idx[0]-int(keep*SR)):min(len(a),idx[-1]+int(keep*SR))]
def norm(a,target=0.085): return np.clip(a*(target/(np.sqrt(np.mean(a**2))+1e-9)),-0.97,0.97)
def fade(a,ms=8):
    n=int(ms/1000*SR)
    if len(a)>2*n: a[:n]*=np.linspace(0,1,n); a[-n:]*=np.linspace(1,0,n)
    return a
def sentences(t):
    parts=re.split(r'(?<=[.!?])\s+(?=[A-Z“"‘\'])',t.replace('…','...').strip()); res=[];buf=''
    for p in parts:
        if buf and len(buf.split())<4: buf+=' '+p
        else:
            if buf: res.append(buf)
            buf=p
    if buf: res.append(buf)
    return res
sil=lambda s: np.zeros(int(s*SR),dtype=np.float32)
lines=json.load(open(lines_f)); cues=[]
for si,sc in enumerate(lines):
    parts=[sil(0.4)]; t=0.4; sc_cues=[]; prev_q=False
    for li,item in enumerate(sc):
        spk,text=item[:2]; v,sp,lg=V[spk]; segs=[]; ss=sentences(text)
        for j,s in enumerate(ss):
            spd=sp*rng.uniform(0.97,1.04)*(0.96 if len(s.split())<=3 else 1)
            a,_=k.create(s,voice=v,speed=spd,lang=lg)
            segs.append(norm(fade(trim(a.astype(np.float32)))))
            if j<len(ss)-1: segs.append(sil(0.30 if s.endswith('?') else 0.20 if s.endswith('!') else rng.uniform(0.16,0.26)))
        a=np.concatenate(segs); nw=len(text.split())
        g=0 if li==0 else rng.uniform(0.08,0.16) if nw<=4 else rng.uniform(0.10,0.18) if prev_q else rng.uniform(0.22,0.38)
        if g: parts.append(sil(g)); t+=g
        sc_cues.append([round(t,2),round(t+len(a)/SR,2)]); parts.append(a); t+=len(a)/SR
        if len(item)>2: parts.append(sil(item[2])); t+=item[2]   # a "your turn" pause
        prev_q=text.rstrip().endswith('?') and len(item)<3
    parts.append(sil(0.5)); t+=0.5
    wav=f'{out}/s{si+off}.wav'; sf.write(wav,np.concatenate(parts),SR)
    r=subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-filter_complex',FINISH,'-map','[o]','-ac','1','-ar','24000','-b:a','56k',f'{out}/s{si+off}.mp3'])
    if r.returncode: subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-ac','1','-ar','24000','-b:a','56k',f'{out}/s{si+off}.mp3'],check=True)
    os.remove(wav); cues.append(sc_cues); print('scene',si+off,round(t,1),'s',flush=True)
    json.dump(cues,open(cues_f,'w'))   # written after every scene so partial builds are possible
print('done')

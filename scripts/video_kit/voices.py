"""List the voices the narration can use, or record a sample of some.
  python3 -I voices.py                       list every voice (prefix: a = American, b = British; f/m)
  python3 -I voices.py af_heart am_michael   write samples/<voice>.mp3 with a short sample line each"""
import os, sys
import numpy as np
M = os.environ.get('TTS_DIR', os.path.expanduser('~/tts'))
names = sorted(np.load(f'{M}/voices-v1.0.bin').keys())
if len(sys.argv) == 1:
    print(' '.join(names)); sys.exit()
import soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro(f'{M}/kokoro-v1.0.onnx', f'{M}/voices-v1.0.bin'); os.makedirs('samples', exist_ok=True)
for v in sys.argv[1:]:
    if v not in names: print('no voice', v); continue
    a, sr = k.create('Here's a quick puzzle. A price goes up a quarter, then down a quarter. Why isn't it back where it started?', voice=v, speed=1.0, lang='en-gb' if v[0] == 'b' else 'en-us')
    sf.write(f'samples/{v}.wav', a, sr); os.system(f'ffmpeg -y -loglevel error -i samples/{v}.wav samples/{v}.mp3 && rm samples/{v}.wav')
    print('wrote samples/' + v + '.mp3')

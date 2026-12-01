# Code Video with d3.js

Turn an idea into an MP4 by drawing every frame with code. The animation is an HTML page driven by one function, `renderFrame(t)`. A headless browser steps `t` forward one frame at a time, screenshots each frame, and FFmpeg joins them.

Works with any AI coding agent that can write files and run shell commands (Claude Code, Cursor, Codex CLI and similar). Made by Oye Nino (oyenino.com, Instagram @oye.nino).

## When to use

- The user wants an animated explainer, Reel, Short or demo video of a concept, process or architecture.
- The user wants a video made "with code", "with d3", or without a video editor.

Do not use for editing existing footage, screen recordings or talking-head video.

## Requirements

Check before starting. Install what is missing.

```bash
python3 --version && node --version && ffmpeg -version | head -1
pip install playwright && playwright install chromium
npm i d3          # then copy node_modules/d3/dist/d3.min.js next to index.html
```

If the sandbox blocks the network, ask the user to attach d3.min.js. Never load d3 from a CDN inside the page, because frames must render offline and deterministically.

## Workflow

1. **Clarify** (ask only what is missing): topic, length (default 40 seconds), orientation (default 9:16 Reel), language of captions, whether a voiceover will be added.
2. **Plan scenes.** 5 to 7 seconds each. One idea per scene. Write one line per scene before coding. Total length = sum of scenes.
3. **Write `index.html`** using the architecture below.
4. **Check key frames first.** Run `shot.py` on 5 or 6 busy moments and LOOK at the images. Fix overlaps, clipping and tiny text. Repeat until clean.
5. **Render once.** Run `render.py`. A 40 second Reel takes about 1 to 2 minutes. Aim for one full render.
6. **Optional voiceover.** Write a script, let the user record, then add audio without re-rendering (see below).
7. **Deliver** `final.mp4` and say its size, length and fps. Give one next step.

## The one rule

The animation must be a pure function of time.

- Expose `window.renderFrame(t)` where `t` is seconds (float).
- Calling it with any `t`, in any order, any number of times, must draw exactly what belongs on screen at that moment.
- NEVER use `setTimeout`, `requestAnimationFrame`, `d3.transition`, `d3.timer` or CSS animations. They depend on real time and break frame capture.
- Build all elements once in setup. In `renderFrame`, only update attributes: `opacity`, `transform`, text, `stroke-dashoffset`, widths.

## index.html skeleton

```html
<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#0f1220}svg{display:block;font-family:Inter,sans-serif}</style>
<script src="d3.min.js"></script></head>
<body><svg id="s" width="720" height="1280" viewBox="0 0 720 1280"></svg>
<script>
const W=720,H=1280;
const C={bg:'#0f1220',panel:'#181c32',line:'#2c3256',text:'#e8ebff',mut:'#8a90b8',
  blue:'#5b8cff',green:'#3ddc97',orange:'#ffb347',pink:'#ff6b9d',purple:'#a78bfa'};
const svg=d3.select('#s');
svg.append('rect').attr('width',W).attr('height',H).attr('fill',C.bg);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const seg=(t,a,b)=>clamp((t-a)/(b-a));          // 0..1 progress between a and b
const E=d3.easeCubicInOut, EO=d3.easeCubicOut, lerp=(a,b,t)=>a+(b-a)*t;
const scenes=[[0,5],[5,11],[11,18]];            // [start,end] seconds per scene
const root=svg.append('g'), G=scenes.map(()=>root.append('g'));

// one setup function per scene; each returns update(localSeconds)
const s1=(()=>{ const g=G[0]; /* create elements */ return p=>{ /* update attrs from p */ }; })();
const updates=[s1 /*, s2, s3 */];

// fade a scene in/out over 0.45s (no fade-in on first, no fade-out on last)
const op=(i,t)=>{const [a,b]=scenes[i];
  const fi=i==0?1:seg(t,a,a+.45), fo=i==scenes.length-1?1:1-seg(t,b-.45,b);
  return Math.min(fi,fo);};

window.renderFrame=function(t){
  scenes.forEach(([a,b],i)=>{
    const o=op(i,t)*(t>=a-.001&&t<=b+.001?1:0);
    G[i].attr('opacity',o);
    if(o>0) updates[i](clamp(t-a,0,b-a));
  });
};
renderFrame(0);
</script></body></html>
```

Useful patterns, all driven by `seg(p, start, end)`:

- Typewriter: `text.slice(0, Math.floor(seg(p,.5,2.6)*text.length))`
- Draw a line or arrow: set `stroke-dasharray` to the path length once, then set `stroke-dashoffset = L*(1-seg(...))`
- Move an object: `translate(lerp(x1,x2,E(seg(p,a,b))), y)`
- Reveal in sequence: item `i` appears at `seg(p, 0.3+i*0.5, 0.7+i*0.5)`
- Trees and diagrams: `d3.hierarchy` + `d3.tree`, then fade nodes in by index

## Design rules

- **Canvas:** 9:16 uses viewBox `0 0 720 1280`, rendered at 1080x1920. For 16:9 use `0 0 1280 720`.
- **Reels safe zones (9:16):** keep the top 100px and bottom 240px free of important content. Content lives between y=150 and y=880. Captions at y=920 and below.
- **Theme:** dark background, one accent color per concept, high contrast.
- **Density:** at most 5 or 6 objects on screen. Minimum text size 15px at 720 width. Big, simple shapes.
- **Captions:** each scene has a bold title (about 34px) and a muted two-line subtitle (about 22px), centered. Wrap manually into lines.
- **Progress pills:** a row of small step pills near the top shows which scene is active.
- **Nothing may** overlap, touch the screen edge, or enter the safe zones.
- **Icons:** draw your own simple icons. Never copy brand logos, mascots or copyrighted artwork. Use names and generic shapes instead.
- **Text:** no em dashes in captions or scripts.

## shot.py (check frames before the full render)

```python
import sys, os
from playwright.sync_api import sync_playwright
times = [float(x) for x in sys.argv[1:]]
os.makedirs('prev', exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 720, 'height': 1280}, device_scale_factor=1.5)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath('index.html'))
    for t in times:
        pg.evaluate(f'renderFrame({t})')
        pg.screenshot(path=f'prev/f{t:06.2f}.png')
    print('errors:', errs)
    b.close()
```

Look at every image. A contact sheet (several frames in one image) is a fast way to review. If a system Chrome is needed instead of the bundled one, use `p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])`.

## render.py (full render)

```python
import subprocess, os
from playwright.sync_api import sync_playwright
FPS = 30
TOTAL = 40                      # set to the real length in seconds
N = FPS * TOTAL
tmp = 'out.tmp.mp4'
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 720, 'height': 1280}, device_scale_factor=1.5)
    pg.goto('file://' + os.path.abspath('index.html'))
    for i in range(N):
        pg.evaluate(f'renderFrame({i / FPS})')
        ff.stdin.write(pg.screenshot(type='jpeg', quality=92))
    b.close()
ff.stdin.close()
if ff.wait() == 0:
    os.rename(tmp, 'final.mp4')   # rename only when ffmpeg succeeded
    print('done')
else:
    print('ffmpeg failed')
```

Output is 1080x1920, 30fps, H.264 yuv420p, ready for Reels. For 16:9 set the viewport to 1280x720 and device_scale_factor 1.5 (or 1 for 720p).

## Voiceover (optional)

1. Write one block per scene, max 2.5 spoken words per second of that scene (a 5 second scene gets 12 words or fewer). Hook first, one-line takeaway last. Simple words, no em dashes.
2. The user records it (phone, quiet room, a pause at every scene change).
3. Add the audio without re-rendering the picture:

```bash
ffmpeg -i final.mp4 -i voice.m4a -map 0:v -map 1:a -c:v copy -shortest reel.mp4
```

## Changing a finished video

- Change in one scene only: edit `index.html`, re-run `render.py` (it renders the whole timeline, which is fast enough).
- New or changed sound: re-mux with the command above, never re-render.
- Captions or a smaller copy: re-encode the finished file with FFmpeg.

## Common mistakes

- Using timers or transitions, so frames come out empty or inconsistent.
- Too many objects per scene, so it is unreadable on a phone.
- Content inside the Reels safe zones.
- Skipping the key-frame check and finding overlaps only after a full render.
- Loading d3 from a CDN, so the render fails offline.
- Forgetting to set `TOTAL` to the real length, so the video is cut short or has frozen frames at the end.

## Final answer format

Deliver the MP4, then in two or three lines: length, resolution and fps, and one natural next step (voiceover, outro with the tools used, or a 16:9 version).
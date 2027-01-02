# MOVEBY: "The Last Auto" (അവസാനത്തെ ഓട്ടോ), 3D ad source

56 s, 1080x1920, 24 fps. The voiceover (ElevenLabs MP3) is the master timeline and starts at 1.5 s.

- `scene.html`: three.js scene (rainy junction, shops, bus, bike, auto, characters, phone UI, brand card). `renderAt(t)` draws the frame at time t.
- `render.cjs`: serves the folder and screenshots frames. Example: `PORT=8801 node render.cjs frames 0 1344 0 frames` (needs `npm i three@0.160.0`).
- `audio.py`: synthesises rain, thunder, bus, phone, bike, heartbeat, auto engine and the score, then mixes the VO (expects `vo.mp3`) to `mix.wav`.
- `subs.json` and `subs.cjs`: Malayalam subtitle timings and the PNG renderer.
- `thumb.html` and `thumb.cjs`: thumbnail. Frame 28.9 s of the clean video is saved as `thumbbg.png`.

Assemble: `ffmpeg -framerate 24 -i frames/f%05d.jpg -i mix.wav -c:v libx264 -b:v 9M -pix_fmt yuv420p -c:a aac -shortest out.mp4`

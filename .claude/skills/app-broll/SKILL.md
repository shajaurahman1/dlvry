---
name: app-broll
description: Turn MOVEBY phone screen recordings into a branded vertical B-roll reel (1080x1920 MP4) with captions, a phone frame, slide transitions and an end card. Use when asked to make a B-roll, promo reel or app demo video from screen recordings.
---

# App B-roll from screen recordings

Makes a 15–25 second Instagram/YouTube Shorts reel: the screen recording sits in a
rounded phone frame on MOVEBY green, a bold caption slides in for each scene, scenes
slide into each other, and it ends on a "Deliver. Earn. Near home." card with the
Google Play button and www.moveby.in.

Needs: `ffmpeg`, Node with `playwright` (for rendering captions from `assets.html`).

## Steps

1. **Inspect each recording.** Get duration with `ffprobe`, then make a timestamped
   strip to find the good moments:
   `ffmpeg -i rec.mp4 -vf "fps=1,scale=150:-1,drawtext=text='%{pts\:hms}':fontcolor=red:fontsize=22:x=5:y=40,tile=20x1" -frames:v 1 strip.png`
2. **Pick 4–6 scenes of 2.5–5 s**, each showing one action (go online, pick radius,
   new order, accept, pickup and earning, earnings history). Lead with the strongest hook.
3. **Hide private info.** Look at full-resolution frames for GPS coordinates, phone
   numbers, customer names or home addresses. Cover them with a `drawbox` filter
   (source pixels, before cropping). Use `enable='lt(t,X)'` if the layout shifts
   mid-scene. Check the result frame by frame before sharing.
4. **Edit captions** in `assets.html` (`#c1`–`#c5`): 3–6 words, one highlighted
   `<b>` word in lime. Keep claims true to what the app actually shows.
5. **Build:**
   ```bash
   .claude/skills/app-broll/build.sh /tmp/broll-work out.mp4 \
     "rec1.mp4|0.0|2.6|c1|drawbox=x=195:y=578:w=362:h=40:color=white:t=fill," \
     "rec1.mp4|4.6|5.0|c3|"
   ```
6. **Check** a contact sheet of the output and a few full frames; confirm private info
   stays hidden and no caption overlaps the screen content.

## Notes
- Recordings are assumed 720x1600 (status bar cropped at y=80, nav bar removed).
  For other sizes, adjust the `crop`/`scale` values in `build.sh`.
- The output is silent on purpose: add a trending song inside Instagram so it gets
  the audio's reach and avoids copyright mutes.

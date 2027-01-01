# Pilot: AI coach intro video

A pre-rendered talking head introduces APEX. **Private prototype only: do not publish the video.**
Parts of the face animation are not cleared for commercial use (see Licences).

## Run it

Once, to fetch the face tools (needs `apex-coach-tools/bin/uv` beside the project):

    sh setup-face.sh

Rebuild the video after changing anything (about 20 minutes on an M1 Pro, 16 GB):

    sh render.sh                            # Emma's voice, portrait.jpg
    sh render.sh bm_george other.jpg        # another voice and face

| To change | Edit |
|---|---|
| Words | `script.txt` (captions follow by themselves) |
| Voice | first argument: any British Kokoro voice (`bf_…`, `bm_…`) |
| Face | second argument: square, front-facing, mouth closed, plain background |

Output is in `out/intro/`: `coach-intro.mp4`, `coach-intro.vtt`, `poster.jpg`.

See it in the app (the flag is off in normal builds, so `publish.sh` never includes the video):

    cd .. && VITE_COACH_INTRO=1 npm run build && npm run preview

Then open the app at `#intro`.

## What was used, and licences

Everything runs on this Mac. Nothing was uploaded.

| Part | Licence | Commercial use |
|---|---|---|
| Kokoro-82M voice model and `kokoro` | Apache 2.0 | Yes |
| `misaki` pronunciation (espeak deliberately left out, it is GPL) | Apache 2.0 | Yes |
| SadTalker code | Apache 2.0 | Code yes, but not the models it depends on |
| Basel Face Model inside SadTalker's checkpoints | Research licence | **No** |
| SadTalker's expression network (derived from Wav2Lip) | Non-commercial | **No** |
| facexlib face detection, landmark and parsing weights | MIT / Apache code; trained on research datasets | **Unclear** |
| GFPGAN face enhancer | Has non-commercial parts | Weights not downloaded, not used |
| BasicSR, PyTorch and the other Python libraries | Apache, BSD, MIT mostly | Yes |
| `soxr`, `num2words` (LGPL); `certifi`, `tqdm`, `orjson` (MPL 2.0) | Weak copyleft | Yes, as unmodified tools |
| ffmpeg from `imageio-ffmpeg` | **GPL build** (x264) | Fine as a tool; do not ship the program itself |
| Portrait | Supplied by the owner | **Check the image tool's terms** |

## Costs

Nothing spent. About 7 GB of disk in `apex-coach-tools` (outside the repository).
A version cleared for marketing would need a paid service such as HeyGen (about $1.54 a video with a
$5 minimum when checked; prices change).

## In the app

The first screen offers Classic (Maya or Theo) or Enhanced (eight AI coaches). In Enhanced, Mia
introduces the app and you keep her or pick another; the chosen face and name then replace the buddy.
Every build has Mia's still portrait, voice and captions. Only `VITE_COACH_INTRO=1` adds the moving
video. "Choose Classic or Enhanced again" sits in the account under the testing tools; it changes no records.

Not checked: a real phone (iPhone especially), offline playback, or lip-sync and sound by ear.

## Known weaknesses

- The face is drawn at 256 pixels and pasted into a 720 picture, so it is softer than the rest.
  512 pixels ran a 16 GB Mac out of memory.
- Only the face box moves. Shoulders, body and most of the hair stay still, and head movement is small.
- Teeth and the inside of the mouth are invented: the portrait's mouth is closed.
- About 20 minutes per render.
- The logo and tagline are baked into the portrait, so they are small on a phone. Only the top-left
  corner is protected from the face box.

## Test next

1. Render the same script and portrait on a paid service (needs your account and OK to upload), and
   compare lip-sync, movement and sharpness side by side.
2. Cut to about 15 seconds and see whether people watch to the end and press Continue.
3. Use a clean portrait without text and let the app draw the logo, then show mock-ups of choosing a
   trainer before the video.

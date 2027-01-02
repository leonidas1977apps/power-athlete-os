"""Speaks script.txt with Kokoro: python voice.py bf_emma bm_george -> out/voice-<name>.wav and .vtt captions

The espeak-ng fallback for unknown words is GPL, so it is deliberately not installed. A word the
British dictionary does not know stops the run instead of being silently dropped.
"""
import sys
import types
import wave
from pathlib import Path

import numpy as np

# Kokoro imports its espeak helper at start-up. Give it one that says "not here".
stub = types.ModuleType("misaki.espeak")


def _absent(*args, **kwargs):
    raise RuntimeError("espeak is not used in this project")


stub.EspeakFallback = stub.EspeakG2P = _absent
sys.modules["misaki.espeak"] = stub

from kokoro import KPipeline  # noqa: E402

HERE = Path(__file__).parent
RATE = 24000


PAUSE = 0.9  # seconds of quiet where script.txt has a blank line


def speak(pipeline, text, voice, speed=1.0):
    """The audio, and each word as (text, start, end) in seconds."""
    parts, words, offset = [], [], 0.0
    results = []
    for n, passage in enumerate(text.split("\n\n")):
        if n:
            results.append(None)
        results += pipeline(passage, voice=voice, speed=speed, split_pattern=r"\n+")
    for result in results:
        if result is None:
            parts.append(np.zeros(int(PAUSE * RATE), dtype=np.float32))
            offset += PAUSE
            continue
        tokens = result.tokens or []
        unknown = [t.text for t in tokens if t.phonemes is None or "❓" in t.phonemes]
        if unknown:
            raise SystemExit(f"No pronunciation for: {', '.join(unknown)}. Reword script.txt.")
        for t in tokens:
            start = None if t.start_ts is None else offset + t.start_ts
            end = None if t.end_ts is None else offset + t.end_ts
            words.append((t.text + t.whitespace, start, end))
        parts.append(result.audio.numpy())
        offset += len(parts[-1]) / RATE
    return np.concatenate(parts), words


def captions(words, length):
    """Short caption lines that break at punctuation, as a WebVTT file."""
    lines, text, start, end = [], "", None, 0.0
    for i, (word, w_start, w_end) in enumerate(words):
        text += word
        start = w_start if start is None else start
        end = w_end if w_end is not None else end
        mark = word.strip()[-1:]
        following = words[i + 1][0].strip() if i + 1 < len(words) else ""
        last = i + 2 < len(words) and words[i + 2][0].strip() in {".", "?", "!"}  # no one-word leftovers
        full = len(text) + len(following) > 44 and following[:1].isalnum() and not last
        if mark in ".?!" or (mark in ",;:" and len(text) > 22) or full or not following:
            lines.append((start or end, end, text.strip()))
            text, start = "", None

    def stamp(s):
        return f"{int(s // 60):02d}:{s % 60:06.3f}"

    cues = []
    for i, (a, b, line) in enumerate(lines):
        until = lines[i + 1][0] if i + 1 < len(lines) else length
        cues.append(f"{stamp(a)} --> {stamp(max(b, until))}\n{line}")
    return "WEBVTT\n\n" + "\n\n".join(cues) + "\n"


def main(voices):
    text = (HERE / "script.txt").read_text().strip()
    pipeline = KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M")
    (HERE / "out").mkdir(exist_ok=True)
    for voice in voices:
        audio, words = speak(pipeline, text, voice)
        path = HERE / "out" / f"voice-{voice}.wav"
        with wave.open(str(path), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
        path.with_suffix(".vtt").write_text(captions(words, len(audio) / RATE))
        print(f"{path.name}: {len(audio) / RATE:.1f} s")


if __name__ == "__main__":
    main(sys.argv[1:] or ["bf_emma", "bm_george"])

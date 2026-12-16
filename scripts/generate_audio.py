#!/usr/bin/env python3
"""Generate standardized neural MP3s from bank.js; requires Python 3.11/3.12, Kokoro, FFmpeg, eSpeak NG and Node."""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "audio"
SR = 24000
SPEEDS = (0.85, 0.92, 0.98, 1.00, 1.02, 1.05)
# Each voice has an accent prefix; paired voices intentionally alternate US/UK.
VOICE_PAIRS = (
    ("af_heart", "am_michael"),
    ("bm_george", "bf_emma"),
    ("am_adam", "bf_alice"),
    ("bf_emma", "bm_daniel"),
    ("af_bella", "am_michael"),
    ("am_michael", "af_heart"),
)

def get_clips():
    return json.loads(subprocess.check_output(
        ["node", str(ROOT / "scripts" / "export-listening.cjs")],
        cwd=ROOT, text=True, encoding="utf-8"
    ))

def check_audio(path: Path) -> float:
    cmd = ["ffprobe", "-v", "error", "-of", "json", "-show_entries",
           "format=duration", "-show_entries", "stream=codec_name", str(path)]
    info=json.loads(subprocess.check_output(cmd, text=True))
    seconds=float(info["format"]["duration"])
    if seconds < 2 or not any(s.get("codec_name")=="mp3" for s in info["streams"]):
        raise ValueError(f"Invalid audio clip: {path}")
    return seconds

def voices_for(clip):
    return VOICE_PAIRS[(clip["level"]+clip["index"]) % len(VOICE_PAIRS)]

def signature(clip):
    material={"clip":clip,"voices":voices_for(clip),"speed":SPEEDS[clip["level"]],
              "model":"hexgrad/Kokoro-82M","engine":"kokoro-0.9.4","mix_version":2}
    return hashlib.sha256(json.dumps(material,sort_keys=True).encode()).hexdigest()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check-only", action="store_true", help="Verify every generated MP3 and its matching source signature")
    parser.add_argument("--force", action="store_true", help="Regenerate all recordings")
    args=parser.parse_args()
    clips=get_clips()
    OUT.mkdir(exist_ok=True)
    manifest_path=OUT/"manifest.json"
    try:
        old={x["id"]:x for x in json.loads(manifest_path.read_text())["clips"]}
    except (OSError, KeyError, ValueError):
        old={}
    results=[]
    pipelines={}
    if not args.check_only:
        import numpy as np
        import torch
        from kokoro import KPipeline
        torch.set_num_threads(max(1,min(4,os.cpu_count() or 1)))
        torch.manual_seed(42)
    for clip in clips:
        id_=clip["id"]
        file=OUT/f"{id_}.mp3"
        sig=signature(clip)
        existing=old.get(id_,{})
        if not args.force and file.exists() and existing.get("signature")==sig:
            try:
                duration=check_audio(file)
                if existing.get("sha256") != hashlib.sha256(file.read_bytes()).hexdigest():
                    raise ValueError("MP3 checksum mismatch")
                results.append(existing | {"seconds":round(duration,2)})
                print(f"Verified {id_}: {duration:.1f}s",flush=True)
                continue
            except (ValueError, OSError, subprocess.CalledProcessError, KeyError):
                if args.check_only: raise
        if args.check_only:
            raise RuntimeError(f"Missing or outdated neural clip {file.name}. Run the generator first.")
        voices=voices_for(clip)
        spacing=lambda seconds: np.zeros(round(seconds*SR),dtype=np.float32)
        pieces=[spacing(0.5)]
        for turn in clip["turns"]:
            voice=voices[(turn["speaker"]-1)%len(voices)]
            lang=voice[0]
            if lang not in pipelines:
                pipelines[lang]=KPipeline(lang_code=lang)
            segments=[]
            with torch.inference_mode():
                for _, _, audio in pipelines[lang](turn["text"], voice=voice, speed=SPEEDS[clip["level"]]):
                    if audio is None: continue
                    segment=audio.detach().cpu().numpy().astype(np.float32).reshape(-1) if hasattr(audio,"detach") else np.asarray(audio,dtype=np.float32).reshape(-1)
                    if not len(segment) or not np.isfinite(segment).all(): continue
                    if segments: segments.append(spacing(0.12))
                    segments.append(segment)
            if not segments:
                raise RuntimeError(f"No audio produced for {id_}: {turn['text']}")
            speech=np.concatenate(segments)
            peak=float(np.max(np.abs(speech)))
            if peak < 0.0001: raise RuntimeError(f"Silent voice generated for {id_}")
            speech=speech*min(0.93/peak,1.0)
            pieces.extend((speech,spacing(0.32)))
        pieces.append(spacing(0.38))
        combined=np.clip(np.concatenate(pieces),-1,1)
        with tempfile.TemporaryDirectory() as tmp:
            wav=Path(tmp)/"clip.wav"
            target=Path(tmp)/"clip.mp3"
            with wave.open(str(wav),"wb") as wf:
                wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR)
                wf.writeframes((combined*32767).astype("<i2").tobytes())
            subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),
                            "-af","loudnorm=I=-16:TP=-1.5:LRA=7",
                            "-ar",str(SR),"-ac","1","-c:a","libmp3lame","-b:a","96k",str(target)],check=True)
            duration=check_audio(target)
            file.write_bytes(target.read_bytes())
        results.append({"id":id_,"signature":sig,"sha256":hashlib.sha256(file.read_bytes()).hexdigest(),"seconds":round(duration,2),"voices":list(voices[:1 if len(clip["turns"])==1 else 2]),"speed":SPEEDS[clip["level"]]})
        print(f"Generated {id_}: {duration:.1f}s ({', '.join(voices)})",flush=True)
    manifest_path.write_text(json.dumps({"model":"Kokoro-82M (Apache-2.0)","clips":results},indent=2),encoding="utf-8")
    print(f"Verified {len(results)} MP3 files.")
if __name__=="__main__":
    main()

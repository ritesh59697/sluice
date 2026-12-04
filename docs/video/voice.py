"""Narrate each scene in scenes.json with ElevenLabs.

Writes <OUT_DIR>/audio/<scene>.wav (silence trimmed, voice.json's sample rate) and durations.json,
which record.mjs uses to hold each scene for its narration.
Settings: voice.json. The API key comes only from ELEVENLABS_API_KEY, or from the file named by
ELEVENLABS_ENV_FILE; it is never printed. Each clip is cached by its exact request (text, settings
and neighbouring lines sent as context), so re-runs only pay for lines that changed.
"""
import hashlib, json, os, subprocess, sys, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT_DIR") or sys.exit("Set OUT_DIR (render.sh does this)")
scenes = json.load(open(os.path.join(HERE, "scenes.json")))["scenes"]
voice = json.load(open(os.path.join(HERE, "voice.json")))
AUDIO = os.path.join(OUT, "audio")
CACHE = os.path.join(OUT, "voice-cache")
os.makedirs(CACHE, exist_ok=True)
SR = str(voice["sampleRate"])


def key():
    k = os.environ.get("ELEVENLABS_API_KEY")
    f = os.environ.get("ELEVENLABS_ENV_FILE")
    if not k and f and os.path.exists(f):
        for line in open(f):
            if line.strip().startswith("ELEVENLABS_API_KEY="):
                k = line.split("=", 1)[1].strip().strip("'\"")
    if not k:
        sys.exit("No ElevenLabs key: set ELEVENLABS_API_KEY or ELEVENLABS_ENV_FILE")
    return k


def run(*a): subprocess.run(a, check=True)
def dur(p): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]).decode())


def tts(text, prev_text, next_text):
    body = {"text": text, "model_id": voice["modelId"], "voice_settings": voice["voiceSettings"]}
    if prev_text: body["previous_text"] = prev_text
    if next_text: body["next_text"] = next_text
    h = hashlib.sha256(json.dumps([voice["voiceId"], voice["outputFormat"], body], sort_keys=True).encode()).hexdigest()[:20]
    raw = os.path.join(CACHE, h + ".mp3")
    if not os.path.exists(raw) or os.path.getsize(raw) == 0:
        url = f"{voice['apiBase'].rstrip('/')}/v1/text-to-speech/{voice['voiceId']}?output_format={voice['outputFormat']}"
        req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                     headers={"xi-api-key": key(), "Content-Type": "application/json", "Accept": "audio/mpeg"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r: audio = r.read()
        except urllib.error.HTTPError as e:
            sys.exit(f"ElevenLabs {e.code}: {e.read().decode(errors='replace')[:400]}")
        open(raw + ".part", "wb").write(audio); os.replace(raw + ".part", raw)
        print(f"  voiced: {text[:60]}")
    return raw


durations = {}
for i, s in enumerate(scenes):
    prev_text = scenes[i - 1]["voice"] if i else None
    next_text = scenes[i + 1]["voice"] if i + 1 < len(scenes) else None
    raw = tts(s["voice"], prev_text, next_text)
    wav = os.path.join(AUDIO, f"{s['id']}.wav")
    t = voice["trimThresholdDb"]
    trim = f"silenceremove=start_periods=1:start_threshold={t}dB:start_silence=0.02"
    run("ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af", f"{trim},areverse,{trim},areverse", "-ar", SR, "-ac", "2", wav)
    durations[s["id"]] = dur(wav)
    print(f"{s['id']:10s} {durations[s['id']]:6.2f}s")
json.dump(durations, open(os.path.join(AUDIO, "durations.json"), "w"), indent=2)
print("total voice", round(sum(durations.values()), 1), "s")

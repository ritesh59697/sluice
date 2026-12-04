#!/usr/bin/env bash
# Re-renders docs/video/sluice-demo.mp4 from the live app.
# Needs: the network, API and UI running (see docs/video-script.md), macOS `say`, ffmpeg, and `npm install` here.
# Narration: voice.py with the engine in voice.json (kokoro runs locally; first set up its venv:
#   python3.11 -m venv .venv && .venv/bin/pip install kokoro soundfile && brew install espeak-ng).
# For elevenlabs the key comes from ELEVENLABS_API_KEY or the file named by ELEVENLABS_ENV_FILE
# (default ~/.config/elevenlabs.env). NARRATOR=say uses macOS say instead (VOICE, RATE).
set -euo pipefail
cd "$(dirname "$0")"
REPO_ROOT="$(git rev-parse --show-toplevel)"

UI_PORT="$(grep -E '^UI_PORT=' "$REPO_ROOT/app/.env" | cut -d= -f2)"
export UI_URL="${UI_URL:-http://localhost:$UI_PORT}"
export REPO_URL="${REPO_URL:-$(git remote get-url origin | sed -E 's#\.git$##; s#^git@github.com:#https://github.com/#')}"
export OUT_DIR="${OUT_DIR:-$PWD/out}"
export OUT_FILE="${OUT_FILE:-$PWD/sluice-demo.mp4}"
export VIEW_W="${VIEW_W:-1440}" VIEW_H="${VIEW_H:-810}"   # recorded at the script's 1440 width...
export OUT_W="${OUT_W:-1920}" OUT_H="${OUT_H:-1080}"      # ...and scaled to 1080p
export LOUDNESS_LUFS="${LOUDNESS_LUFS:--16}"
export FPS="${FPS:-30}" LEAD_MS="${LEAD_MS:-400}" TAIL_MS="${TAIL_MS:-900}"
NARRATOR="${NARRATOR:-voice.py}"
export ELEVENLABS_ENV_FILE="${ELEVENLABS_ENV_FILE:-$HOME/.config/elevenlabs.env}"

curl -fsS "$UI_URL/api/meta" >/dev/null || { echo "Sluice API not reachable through $UI_URL" >&2; exit 1; }

mkdir -p "$OUT_DIR/audio"
if [ "$NARRATOR" = "voice.py" ]; then
  PY="python3"; [ -x .venv/bin/python ] && PY=".venv/bin/python"
  echo "Narration: $(node -p 'const v=require("./voice.json"); v.engine + " (" + (v[v.engine].voice || v[v.engine].voiceName) + ")"')"
  "$PY" voice.py 2>&1 | grep -vE "Warning|warn\(|super\(\).__init__|WeightNorm" || true
  [ -s "$OUT_DIR/audio/durations.json" ] || { echo "Narration failed" >&2; exit 1; }
else
  VOICE="${VOICE:-Samantha}" RATE="${RATE:-172}"
  echo "Narration: macOS say, $VOICE at $RATE wpm"
  node -e '
    const { scenes } = JSON.parse(require("fs").readFileSync("scenes.json", "utf8"));
    for (const s of scenes) console.log(s.id + "\t" + s.voice);
  ' | while IFS=$'\t' read -r id text; do
    say -v "$VOICE" -r "$RATE" -o "$OUT_DIR/audio/$id.wav" --file-format=WAVE --data-format=LEI16@48000 "$text"
  done
  node -e '
    const { execFileSync } = require("child_process");
    const { scenes } = JSON.parse(require("fs").readFileSync("scenes.json", "utf8"));
    const d = {};
    for (const s of scenes) d[s.id] = Number(execFileSync("ffprobe", ["-v","error","-show_entries","format=duration","-of","csv=p=0", process.env.OUT_DIR + "/audio/" + s.id + ".wav"]).toString());
    require("fs").writeFileSync(process.env.OUT_DIR + "/audio/durations.json", JSON.stringify(d, null, 2));
  '
fi

echo "Recording the live app at $UI_URL"
node record.mjs
echo "Merging"
node merge.mjs
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT_FILE" | xargs printf "Wrote $OUT_FILE (%.1fs)\n"

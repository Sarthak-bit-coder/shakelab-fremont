# Reads lines aloud with Chatterbox Turbo, using its built-in voice. voice.ts runs this.
# Usage: python speak.py <lines.json: [{"file", "text"}]> <model folder>
import json
import os
import sys

import torch
import torchaudio
from chatterbox.tts_turbo import ChatterboxTurboTTS

todo = []
for line in json.load(open(sys.argv[1], encoding="utf-8")):
    said = line["file"] + ".txt"  # what the saved sound says, so unchanged lines are kept
    if not (os.path.exists(line["file"]) and os.path.exists(said) and open(said, encoding="utf-8").read() == line["text"]):
        todo.append(line)
if todo:
    tts = ChatterboxTurboTTS.from_local(sys.argv[2], "cpu")
    for line in todo:
        torch.manual_seed(line.get("seed", 1))  # same words, same sound
        torchaudio.save(line["file"], tts.generate(line["text"]), tts.sr)
        with open(line["file"] + ".txt", "w", encoding="utf-8") as f:
            f.write(line["text"])
        print(line["file"], flush=True)

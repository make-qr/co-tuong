"""Đọc từng dòng JSON {id, text, speed, out} từ stdin, ghi file WAV, trả lời một dòng JSON."""
import json, os, sys, wave
from piper import PiperVoice, SynthesisConfig

here = os.path.dirname(os.path.abspath(__file__))
voice = PiperVoice.load(os.path.join(here, "voice", "vi_VN-vais1000-medium.onnx"))
print(json.dumps({"ready": True}), flush=True)
for line in sys.stdin:
    job = json.loads(line)
    try:
        tmp = job["out"] + ".tmp"
        with wave.open(tmp, "wb") as f:
            voice.synthesize_wav(job["text"], f, syn_config=SynthesisConfig(length_scale=1 / job["speed"]))
        os.replace(tmp, job["out"])
        print(json.dumps({"id": job["id"]}), flush=True)
    except Exception as e:
        print(json.dumps({"id": job["id"], "error": str(e)}), flush=True)

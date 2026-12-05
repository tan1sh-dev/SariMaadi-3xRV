"""Kannada/English voice notes -> English text. Sarvam first, Gemini audio as backup."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

from . import ai  # loads backend/.env


def _to_wav(audio: bytes, suffix: str) -> bytes:
    with tempfile.TemporaryDirectory() as d:
        src, dst = Path(d) / f"in{suffix}", Path(d) / "out.wav"
        src.write_bytes(audio)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-ac", "1", "-ar", "16000", str(dst)],
                       check=True, timeout=15)
        return dst.read_bytes()


def _sarvam(wav: bytes) -> dict | None:
    key = os.getenv("SARVAM_API_KEY")
    if not key:
        return None
    try:
        import httpx
        r = httpx.post("https://api.sarvam.ai/speech-to-text-translate", timeout=15,
                       headers={"api-subscription-key": key},
                       files={"file": ("note.wav", wav, "audio/wav")})
        r.raise_for_status()
        j = r.json()
        return {"text_en": j.get("transcript", ""), "text_original": None,
                "lang": j.get("language_code") or "kn-IN", "source": "sarvam", "error": None}
    except Exception:
        return None


def _gemini_audio(wav: bytes) -> dict | None:
    if not os.getenv("GEMINI_API_KEY") or os.getenv("AI_OFFLINE") == "1":
        return None
    try:
        from google import genai
        from google.genai import types
        client = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options=types.HttpOptions(timeout=15000))
        r = client.models.generate_content(
            model=os.getenv("GEMINI_MODEL", "gemini-flash-latest"),
            contents=[types.Part.from_bytes(data=wav, mime_type="audio/wav"),
                      "Transcribe this civic complaint voice note and translate it to English. Return JSON "
                      "{\"text_en\": str, \"text_original\": str, \"lang\": BCP-47 code}."],
            config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0))
        j = json.loads(r.text)
        return {"text_en": j.get("text_en", ""), "text_original": j.get("text_original"),
                "lang": j.get("lang", "kn-IN"), "source": "gemini", "error": None}
    except Exception:
        return None


def transcribe(audio: bytes, filename: str = "note.webm") -> dict:
    try:
        wav = _to_wav(audio, Path(filename).suffix or ".webm")
    except Exception as e:
        return {"text_en": "", "text_original": None, "lang": "", "source": "none", "error": f"ffmpeg: {e}"}
    return _sarvam(wav) or _gemini_audio(wav) or {
        "text_en": "", "text_original": None, "lang": "", "source": "none", "error": "No speech service available"}

"""SangeetBox vocal separator: a Gradio app for a Hugging Face ZeroGPU Space.

One API endpoint, /separate: takes the Cloudinary URL of a song and returns an
MP3 of the song without vocals (the "no_vocals" stem of Demucs htdemucs).

The SangeetBox backend calls it with the Gradio client (backend/services/stemService.js),
uploads the result to Cloudinary as stems/<songId>/instrumental and updates MongoDB.
This Space needs no secrets.

Optional Space variable: CLOUDINARY_CLOUD_NAME. When set, only that Cloudinary
account's files are accepted; otherwise any res.cloudinary.com URL is.
"""

import os
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlparse

# demucs 4.0.1 pins torch < 2.1, but ZeroGPU needs a newer torch. The code itself
# works with newer torch, so install it without its pins (its real dependencies
# are listed in requirements.txt).
try:
    import demucs  # noqa: F401
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--no-deps", "demucs==4.0.1"])

import gradio as gr
import requests
import spaces
import torch
from demucs.apply import apply_model
from demucs.audio import AudioFile, save_audio
from demucs.pretrained import get_model

MODEL = "htdemucs"
MAX_DOWNLOAD_BYTES = 60 * 1024 * 1024  # ~60 MB, far more than a normal song
MAX_SONG_SECONDS = 15 * 60

model = get_model(MODEL)
model.eval()
VOCALS = model.sources.index("vocals")


def allowed_audio_url(url: str) -> bool:
    """Only download from Cloudinary (optionally one account), to prevent SSRF."""
    cloud = os.environ.get("CLOUDINARY_CLOUD_NAME", "")
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme != "https" or parsed.hostname != "res.cloudinary.com":
        return False
    return not cloud or parsed.path.startswith(f"/{cloud}/")


def download(url: str, dest: Path) -> None:
    with requests.get(url, stream=True, timeout=(10, 120), allow_redirects=False) as r:
        r.raise_for_status()
        size = 0
        with open(dest, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                size += len(chunk)
                if size > MAX_DOWNLOAD_BYTES:
                    raise gr.Error("Audio file is too large")
                f.write(chunk)


def gpu_seconds(wav: torch.Tensor) -> int:
    """GPU time to reserve from the daily quota: short songs reserve less."""
    song_seconds = wav.shape[-1] / model.samplerate
    return int(min(120, 20 + song_seconds / 8))


@spaces.GPU(duration=gpu_seconds)
def remove_vocals(wav: torch.Tensor) -> torch.Tensor:
    """Runs on the GPU. wav: (channels, samples), normalized. Returns the instrumental."""
    model.to("cuda")
    with torch.no_grad():
        sources = apply_model(model, wav[None].to("cuda"), device="cuda", split=True, overlap=0.25, progress=False)[0]
    instrumental = sources.sum(0) - sources[VOCALS]
    return instrumental.cpu()


def separate(audio_url: str) -> str:
    if not allowed_audio_url(audio_url or ""):
        raise gr.Error("Only Cloudinary audio URLs are accepted")

    tmp = Path(tempfile.mkdtemp())
    source = tmp / f"song{Path(urlparse(audio_url).path).suffix or '.mp3'}"
    download(audio_url, source)

    # Decode on the CPU (ffmpeg), so no GPU quota is spent on it.
    wav = AudioFile(source).read(streams=0, samplerate=model.samplerate, channels=model.audio_channels)
    if wav.shape[-1] / model.samplerate > MAX_SONG_SECONDS:
        raise gr.Error("Song is too long")

    # Same normalization as the Demucs command line.
    ref = wav.mean(0)
    mean, std = ref.mean(), ref.std()
    instrumental = remove_vocals((wav - mean) / (std + 1e-8))
    instrumental = instrumental * (std + 1e-8) + mean

    out = tmp / "instrumental.mp3"
    save_audio(instrumental, str(out), samplerate=model.samplerate, bitrate=192)
    return str(out)


with gr.Blocks(title="SangeetBox separator") as demo:
    gr.Markdown("# SangeetBox separator\nRemoves the vocals from a song with Demucs (htdemucs).")
    url_box = gr.Textbox(label="Cloudinary audio URL")
    run = gr.Button("Remove vocals")
    result = gr.File(label="Instrumental (MP3)")
    # api_name makes this callable as /separate by the backend's Gradio client.
    run.click(separate, inputs=url_box, outputs=result, api_name="separate")

demo.queue(max_size=20).launch()

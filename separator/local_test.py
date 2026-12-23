"""Quality test: remove vocals from a few songs on your own PC (CPU).

    python local_test.py <audio-url-or-file> [<audio-url-or-file> ...]

Writes separator/out/<name>/no_vocals.mp3 (instrumental) and vocals.mp3 so you
can listen to how well Demucs works on your music. On a CPU expect a few minutes
per song.
"""

import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlparse

import requests

MODEL = "htdemucs"
OUT_DIR = Path(__file__).resolve().parent / "out"


def fetch(source: str, tmp: Path, index: int) -> Path:
    if not source.startswith(("http://", "https://")):
        return Path(source).resolve()
    suffix = Path(urlparse(source).path).suffix or ".mp3"
    dest = tmp / f"song{index}{suffix}"
    print(f"Downloading {source}")
    with requests.get(source, stream=True, timeout=(10, 120)) as r:
        r.raise_for_status()
        with open(dest, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                f.write(chunk)
    return dest


def main() -> None:
    sources = sys.argv[1:]
    if not sources:
        print(__doc__)
        sys.exit(1)

    with tempfile.TemporaryDirectory() as tmp:
        files = [fetch(s, Path(tmp), i) for i, s in enumerate(sources, 1)]
        subprocess.run(
            [
                sys.executable, "-m", "demucs",
                "--two-stems=vocals",
                "-n", MODEL,
                "-d", "cpu",
                "--mp3", "--mp3-bitrate", "192",
                "-o", str(OUT_DIR),
                *map(str, files),
            ],
            check=True,
        )
    print(f"Done. Listen to the files in {OUT_DIR / MODEL}")


if __name__ == "__main__":
    main()

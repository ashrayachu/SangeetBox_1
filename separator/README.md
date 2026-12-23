# SangeetBox AI separator (Demucs on a Hugging Face ZeroGPU Space)

Removes the vocals from a song for AI karaoke. It runs as a Gradio app on a Hugging Face **ZeroGPU** Space, which gives a free account a small amount of GPU time every day.

```
App ─► Node backend (Render) ──Gradio client──► ZeroGPU Space /separate (Demucs htdemucs on GPU)
                      │  ◄────── instrumental MP3 ───────┘
                      └─► uploads it to Cloudinary as stems/<songId>/instrumental, marks the song ready
```

The Space only turns a Cloudinary song URL into an instrumental MP3. It needs **no secrets**. The backend waits for the result and stores it.

| File | Purpose |
|---|---|
| `hf-space/app.py` | The Gradio app: one API endpoint, `/separate` |
| `hf-space/requirements.txt` | Python packages (installed by Hugging Face) |
| `hf-space/packages.txt` | System packages (`ffmpeg`) |
| `hf-space/README.md` | The Space's configuration (`sdk: gradio`) |
| `local_test.py` | Optional quality test on your own PC |

## 1. Create the Space

On [huggingface.co/new-space](https://huggingface.co/new-space), choose:
- **SDK:** Gradio, with the Blank template
- **Hardware:** **ZeroGPU**
- **Visibility:** Public or Private. Public is simplest; others calling it only use their own GPU quota, not yours

If you already have a Space, switch it under **Settings → Space hardware** to **ZeroGPU** and **Settings → SDK** (or the README header) to Gradio.

## 2. Upload the files

In the Space, open the **Files** tab. Delete any old files (`index.html`, `style.css`, `Dockerfile`), then use **Add file → Upload files** to upload the four files from `hf-space/`.

For `README.md`: keep the `sdk_version:` line Hugging Face created, if there is one. Copy it into the new header.

## 3. Wait for the build and try it

The **Logs** tab shows the build. When the Space shows **Running**, open it, paste a song's `cloudinaryUrl` (from MongoDB → songs) into the box and click **Remove vocals**. After a short wait you get an MP3 without vocals. This uses a little of your daily GPU quota.

## 4. Connect the backend

Set these in `backend/.env` and on Render (your service → Environment), then restart the backend:

| Variable | Value |
|---|---|
| `SEPARATOR_SPACE` | `<your-hf-username>/<space-name>` |
| `SEPARATOR_AUTH_TOKEN` | A Hugging Face token from [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) ("Read" is enough). GPU time is then counted against your account's daily quota; without a token the quota is the smaller anonymous one. Required for a private Space |
| `STEMS_AUTO` | Leave empty. `true` would separate every new song automatically and use up the daily quota quickly |

The variables used by the earlier versions (`SEPARATOR_URL`, `SEPARATOR_SECRET`, `STEMS_CALLBACK_URL`) are no longer needed. Remove them.

Then in the app: play a song, open lyrics or full screen, and tap **Karaoke on**. You'll see "Preparing AI karaoke…", then "AI vocals removed".

## Daily GPU quota

- A free account gets only a few minutes of ZeroGPU time per day (PRO gets several times more). Check the current figure at [huggingface.co/docs/hub/spaces-zerogpu](https://huggingface.co/docs/hub/spaces-zerogpu).
- Each song reserves about 20 seconds plus 1 second per 8 seconds of song (about 50 seconds for a 4-minute song), so expect **a handful of new songs per day**.
- When the quota is used up, the song is marked failed with the quota message, and the app falls back to the browser vocal reducer. Turning Karaoke off and on again later retries, up to 3 attempts per song.
- Each song is separated only once. After that it's served from Cloudinary and uses no quota.

## Optional: quality test on your PC

```powershell
cd separator
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
pip install torch==2.0.1 torchaudio==2.0.2 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
python local_test.py <cloudinaryUrl> [<cloudinaryUrl> ...]
```

The results are in `separator/out/htdemucs/<name>/`. `no_vocals.mp3` is the karaoke track.

---
title: SangeetBox Separator
emoji: 🎤
colorFrom: green
colorTo: gray
sdk: gradio
app_file: app.py
pinned: false
---

# SangeetBox separator (Hugging Face ZeroGPU Space)

Removes vocals from songs for SangeetBox's AI karaoke, using Demucs (htdemucs) on ZeroGPU. The SangeetBox backend calls the `/separate` API endpoint with the Gradio client.

Set **Hardware: ZeroGPU** in the Space settings. Keep the `sdk_version:` line that Hugging Face added when the Space was created; if there is none, the latest Gradio is used.

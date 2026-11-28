---
title: "youtube-transcript-api TranscriptsDisabled: get the transcript anyway"
description: "TranscriptsDisabled means the video has no caption track, so no retry or proxy helps. Two ways to still get a timestamped transcript: Whisper on your own machine, or a hosted API."
---

# youtube-transcript-api `TranscriptsDisabled`: get the transcript anyway

```
youtube_transcript_api._errors.TranscriptsDisabled:
Could not retrieve a transcript for the video https://www.youtube.com/watch?v=vFcFdEUrpN4!
This is most likely caused by: Subtitles are disabled for this video
```

**What it means:** the video has no caption track at all. The uploader turned captions off, or YouTube never made
automatic ones. That's common for short clips, music and many non-English videos. youtube-transcript-api only reads
caption tracks, so retries and proxies can't help: there is nothing to fetch.

First, check it isn't something else. Open the video: if the **CC** button is missing, it's real. If you're on a
cloud server and also see `RequestBlocked` / `IpBlocked`, that's a different problem:
[3 fixes for blocked servers](fix-youtube-transcript-api-blocked.html).

The way out is to transcribe the **audio**. Checked on 28 Nov 2026 with the 94-second clip above, which raises
`TranscriptsDisabled` in youtube-transcript-api 1.2.5.

## Fix 1: Whisper on your own machine (free)

```bash
pip install yt-dlp faster-whisper "av<19"
yt-dlp -x --audio-format m4a -o "%(id)s.%(ext)s" "https://www.youtube.com/watch?v=vFcFdEUrpN4"
```

```python
from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8")
segments, info = model.transcribe("vFcFdEUrpN4.m4a")
print(f"Detected language: {info.language} ({info.language_probability:.0%})")
for s in segments:
    print(f"[{s.start:6.1f}s] {s.text.strip()}")
```

```
Detected language: sw (96%)
[   0.0s] Wezi Dania Bunga La Kenya. ...
[  12.0s] Asa hekini kisa cha ainai ake kutuka Dania Bunga La Kenya.
```

Things we hit while testing:

- **`TypeError: open() got an unexpected keyword argument 'metadata_errors'`**: faster-whisper 1.2.1 doesn't work
  with PyAV 19 yet. `"av<19"` above fixes it.
- yt-dlp warns that it wants a JavaScript runtime for YouTube. It still downloaded this clip, but install
  [deno](https://deno.com) if formats go missing.
- Use `small` or larger for non-English speech. Tiny models often guess the wrong language. Pass
  `task="translate"` to get English out of any language.
- Downloading audio may conflict with YouTube's terms for your use case. Check before you ship it.

This is the right fix for a handful of videos on a machine YouTube doesn't block. From a cloud server, the
`yt-dlp` download gets blocked the same way captions do.

## Fix 2: a hosted API that falls back to the audio

Disclosure: we built [this one](https://apify.com/luisbendeckdev/youtube-transcript-scraper) on Apify. When a video
has no captions, it downloads the audio and transcribes it (Whisper large-v3-turbo), with timestamps. Add a
language and it translates too. Same call for videos that do have captions.

```python
# pip install apify-client ; export APIFY_TOKEN=...
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor("luisbendeckdev/youtube-transcript-scraper").call(
    run_input={"videos": ["https://www.youtube.com/watch?v=vFcFdEUrpN4"], "languages": ["en"]}, logger=None
)
dataset_id = run["defaultDatasetId"] if isinstance(run, dict) else run.default_dataset_id
for item in client.dataset(dataset_id).iterate_items():
    print(item.get("transcriptSource"), item.get("originalLanguageCode"), "->", item.get("languageCode"))
    print(item.get("text") or f'{item.get("errorCode")}: {item.get("error")}')
```

Price, all-in: $0.003 per transcript, $0.01 per started audio minute, and $0.005 per 10 minutes when it translates.
The run above printed `audio sw -> en` (Swahili audio, English text) and charged $0.028: $0.003 + 2 × $0.01 +
$0.005. Failed videos are free. Audio transcription needs a **paid** Apify plan. On the free plan, a video like this comes
back as `AUDIO_PAID_PLAN_ONLY`, free of charge. Videos that have captions work on the free plan.

> **Coming soon:** `youtube-transcript-anywhere`, a drop-in package with the same `fetch()` call as
> youtube-transcript-api (and the same `fetchTranscript()` as the `youtube-transcript` npm package) that works from
> servers and on videos without captions. Until it's published, use the Apify client snippet above.


## Which one?

| Your situation | Use |
|---|---|
| A few videos, on your own computer | Fix 1 |
| A server, many videos, or you want English out of any language | Fix 2 |

---
title: "youtube-transcript-api NoTranscriptFound: no transcripts for the requested language codes"
description: "The video has a transcript, just not in the language you asked for, and the language list in the error includes translations that languages= never matches. Three fixes, each run on youtube-transcript-api 1.2.6."
---

# youtube-transcript-api `NoTranscriptFound`: "No transcripts were found for any of the requested language codes"

```
youtube_transcript_api._errors.NoTranscriptFound:
Could not retrieve a transcript for the video https://www.youtube.com/watch?v=M7lc1UVf-VE! This is most likely caused by:

No transcripts were found for any of the requested language codes: ['de']

For this video (M7lc1UVf-VE) transcripts are available in the following languages:

(MANUALLY CREATED)
 - en ("English")[TRANSLATABLE]

(GENERATED)
 - en ("English (auto-generated)")[TRANSLATABLE]

(TRANSLATION LANGUAGES)
 - ar ("Arabic")
 ...
 - de ("German")
 ...
```

**What it means:** the video has a transcript, just not in the language you asked for. `fetch()` defaults to
`languages=("en",)`, so a video with only Spanish captions raises this too.

The confusing part is the last block. `de` is listed under **TRANSLATION LANGUAGES**, but `languages=` only matches
the caption tracks above it (here: English, manual and auto-generated). Those translation languages are what
YouTube *offers* to translate into, through `transcript.translate("de")`. Since early 2026 YouTube refuses most of
those requests with `IpBlocked`, even from home IPs (details and workarounds on our
[translate() page](fix-youtube-transcript-api-translate.html)).

We reproduced this error and ran each fix below with youtube-transcript-api 1.2.6 on 5 Dec 2026.

## Fix 1: give a fallback list

`languages` is a priority list. The first code that has a track wins.

```python
from youtube_transcript_api import YouTubeTranscriptApi

fetched = YouTubeTranscriptApi().fetch("M7lc1UVf-VE", languages=["de", "en"])
print(fetched.language_code, fetched.is_generated, len(fetched.snippets))
```

```
en False 466
```

No German track, so it fell back to the manual English one, all 466 lines. Check `fetched.language_code`: your code
gets English text even though `de` came first in the list.

## Fix 2: take the best track the video has

When you don't know which languages a video has (a playlist, user-submitted links), list the tracks and choose.
This picks a wanted language first, then manual captions over auto-generated ones, and otherwise takes whatever
exists. It compares only the part before the dash, so `"en"` also accepts regional codes like `en-GB`.

```python
from youtube_transcript_api import YouTubeTranscriptApi

def best_transcript(video_id, wanted=("de", "en")):
    """Prefer a wanted language (any regional variant), manual over auto, else anything."""
    tracks = list(YouTubeTranscriptApi().list(video_id))
    def rank(t):
        base = t.language_code.split("-")[0]
        pos = wanted.index(base) if base in wanted else len(wanted)
        return (pos, t.is_generated)
    for t in tracks:
        print("available:", t.language_code, "auto" if t.is_generated else "manual")
    return min(tracks, key=rank)

t = best_transcript("M7lc1UVf-VE")
fetched = t.fetch()
print("picked:", fetched.language_code, "auto" if fetched.is_generated else "manual", len(fetched.snippets), "lines")
```

```
available: en manual
available: en auto
picked: en manual 466 lines
```

`list()` plus `fetch()` is two requests per video instead of one. That matters if you're near YouTube's rate limit:
in our tests, about 25 requests in 15 minutes got a home IP blocked for over an hour.

## Fix 3: you need the text in *your* language

Then fetch the original and translate it yourself, line by line, so the timestamps stay. The
[translate() page](fix-youtube-transcript-api-translate.html) has working code for an offline model (Argos
Translate, free) and for an LLM with your own key.

Or use a hosted API. Disclosure: we built [this one](https://apify.com/luisbendeckdev/youtube-transcript-scraper)
on Apify. Ask for `"languages": ["de"]`. If the video has a German track, you get it. If not, it fetches the original
and translates it with an LLM, keeping every timestamp, and says so in `translationStatus`. It also works from
servers, where youtube-transcript-api gets blocked, and on videos with no captions at all.

```python
# pip install apify-client ; export APIFY_TOKEN=...
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor("luisbendeckdev/youtube-transcript-scraper").call(
    run_input={"videos": ["https://www.youtube.com/watch?v=M7lc1UVf-VE"], "languages": ["es"]},
    max_total_charge_usd=0.05, logger=None,
)
dataset_id = run["defaultDatasetId"] if isinstance(run, dict) else run.default_dataset_id
for item in client.dataset(dataset_id).iterate_items():
    print(item.get("originalLanguageCode"), "->", item.get("languageCode"), item.get("translationStatus"))
    for seg in item.get("segments", [])[:3]:
        print(f'[{seg["start"]:6.1f}s] {seg["text"]}')
```

```
en -> es ai
[  10.3s] JEFF POSNICK: Hola a todos.
[  11.3s] Bienvenidos al programa de esta semana de YouTube Developers Live.
[  14.0s] Soy Jeff Posnick y les hablo desde la ciudad de Nueva York.
```

That was a real run on 4 Dec 2026 (Spanish shown; put `"de"` in `languages` for German). All 466 lines came back translated,
with the original timestamps. Price, all-in: $0.003 per transcript plus $0.005 per started 10 minutes of translated
video, so $0.018 for this 25-minute talk. `max_total_charge_usd` caps what a run can charge, and failed videos are
free. AI translation needs a **paid** Apify plan. On the free plan you get the original transcript, free of charge,
with `translationStatus: "paid-plan-only"`.

## Which one?

| Your situation | Use |
|---|---|
| Any language is fine, you just want text | Fix 1 with a long fallback list, or Fix 2 |
| You process many unknown videos and want the best track each time | Fix 2 |
| The text must be in one language, whatever the video has | Fix 3 |

Also stuck on [`RequestBlocked` / `IpBlocked`](fix-youtube-transcript-api-blocked.html),
[`TranscriptsDisabled`](fix-youtube-transcript-api-transcripts-disabled.html) or
[`translate()` errors](fix-youtube-transcript-api-translate.html)?

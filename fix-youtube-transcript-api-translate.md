---
title: "youtube-transcript-api translate() fails with IpBlocked or NotTranslatable: translate it yourself"
description: "YouTube now refuses most translated-caption requests, even from home IPs, and the error blames your IP. Proxies don't fix it. Fetch the original and translate it yourself, timestamps kept: offline, with an LLM, or hosted."
---

# youtube-transcript-api `translate()` fails: `IpBlocked` or `NotTranslatable`

```
youtube_transcript_api._errors.IpBlocked:
Could not retrieve a transcript for the video https://www.youtube.com/watch?v=M7lc1UVf-VE! This is most likely caused by:

YouTube is blocking requests from your IP. ...
```

**What it means:** probably not your IP. We ran youtube-transcript-api 1.2.6 from a home internet connection on
3 Dec 2026. The **original** transcript downloaded on 7 of 7 videos. `transcript.translate("fr").fetch()` failed on
**6 of 6** with this `IpBlocked`, and the same IP fetched the original again a second later. The library's
maintainer [wrote in February 2026](https://github.com/jdepoix/youtube-transcript-api/issues/572) that YouTube added
bot protection to translated-caption requests that proxies can't easily get past. That issue is still open. When we
tried YouTube's translation through fresh residential proxies, 5 of 7 requests were still refused.

**So don't buy proxies for this.** Translation is the part YouTube refuses. The original transcript still works.

The other error, `NotTranslatable`, means YouTube lists no translation languages for that track. In our sample that
was 3 of 4 well-known videos (Gangnam Style's Korean auto-captions, every manual track on Despacito, "Me at the zoo").
Check `transcript.is_translatable` before you call `translate()`.

One more thing we learned the hard way: retrying in a loop gets you blocked for real. After about 25 requests in
15 minutes of testing, our home IP got `IpBlocked` on **original** transcripts too, for more than an hour.

The fix is the same for both errors: **fetch the original transcript and translate it yourself**. Translate the
text line by line, so every line keeps its start time.

## Fix 1: offline, free (Argos Translate)

```bash
pip install youtube-transcript-api argostranslate
```

```python
import argostranslate.package, argostranslate.translate
from youtube_transcript_api import YouTubeTranscriptApi

video_id, source, target = "M7lc1UVf-VE", "en", "es"

# One-time model download (~100 MB), then translation runs offline.
argostranslate.package.update_package_index()
pkg = next(p for p in argostranslate.package.get_available_packages()
           if p.from_code == source and p.to_code == target)
argostranslate.package.install_from_path(pkg.download())

fetched = YouTubeTranscriptApi().fetch(video_id, languages=[source])
for s in fetched.snippets[:5]:
    line = s.text.replace("\n", " ")  # caption lines carry line breaks
    text = argostranslate.translate.translate(line, source, target)
    print(f"[{s.start:6.1f}s] {text}")
```

```
[  10.3s] Hola a todos.
[  11.3s] Bienvenidos al programa de esta semana de Desarrolladores de YouTube Live.
[  14.0s] Soy Jeff Posnick viniendo a ti desde Nueva York.
[  16.2s] Soy miembro del equipo de Relaciones para Desarrolladores.
[  19.4s] Y esta semana estoy muy emocionada de hablar contigo
```

Good to know:

- It's free and private, but it translates each line on its own, with no context. Fragments of a sentence come out
  stiff. It's fine for search and skimming, and weaker for subtitles people will read.
- It needs one model per language pair, and not every pair exists. Some pairs go through English.
- The free Google Translate wrappers (for example `deep-translator`) answered our very first request with
  `TooManyRequests`. Don't build on them.

## Fix 2: an LLM with your own API key

This gives the best quality. You can do it with any chat model. What we learned running it in production:

- Send numbered lines as JSON (`{"1": "...", "2": "..."}`) and ask for the same keys back. Never send timestamps.
  Put each translation back on its original line.
- Send 40 lines at a time, plus the video title as context. Tell the model that lines can be fragments and that it
  must not merge them.
- **Models drop lines.** Even with a strict JSON schema, gpt-oss-20b on Groq often ended the object early ("missing
  properties: '38', '39', '40'"). Check every key. Ask again for missing lines, one at a time, with the neighbouring
  lines as context.
- On free tiers, the rate limit sets your speed. A 25-minute talk is about 19k tokens with reasoning. At 8k tokens
  per minute, that's over 2 minutes of waiting.

## Fix 3: a hosted API that does all of the above

Disclosure: we built [this one](https://apify.com/luisbendeckdev/youtube-transcript-scraper) on Apify. Ask for a
language. If YouTube refuses to translate, it fetches the original and translates it with an LLM, timestamps kept.
It also works from servers, where youtube-transcript-api gets blocked, and on videos without captions.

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

All 466 lines of the 25-minute talk came back in Spanish, with the original timestamps. Price, all-in: $0.003 per
transcript plus $0.005 per started 10 minutes of translated video. This run cost $0.018: $0.003 + 3 × $0.005.
`max_total_charge_usd` caps what a run can charge, and failed videos are free. AI translation needs a **paid** Apify
plan. On the free plan you get the original transcript, free of charge, with `translationStatus: "paid-plan-only"`.

## Which one?

| Your situation | Use |
|---|---|
| A few videos, rough translation is enough, nothing may leave your machine | Fix 1 |
| You already pay for an LLM API and run your own servers | Fix 2 |
| You'd rather not build it, you run on a server, or some videos have no captions | Fix 3 |

Also stuck on [`RequestBlocked` / `IpBlocked` for original transcripts](fix-youtube-transcript-api-blocked.html) or
[`TranscriptsDisabled`](fix-youtube-transcript-api-transcripts-disabled.html)?

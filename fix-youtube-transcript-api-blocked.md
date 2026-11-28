---
title: "youtube-transcript-api RequestBlocked / IpBlocked on a server: 3 fixes"
description: "Why youtube-transcript-api works on your laptop but raises RequestBlocked or IpBlocked on AWS, GCP, Heroku or Vercel, and three ways to fix it, cheapest first."
---

# youtube-transcript-api `RequestBlocked` / `IpBlocked` on a server: 3 fixes

It works on your laptop and fails as soon as you deploy:

```
youtube_transcript_api._errors.RequestBlocked: Could not retrieve a transcript for the video ...
YouTube is blocking requests from your IP.
```

**Why:** YouTube blocks most IP addresses that belong to cloud providers (AWS, GCP, Azure, Heroku, Vercel,
Render, ...). Your code is fine. The IP it runs from is the problem. `IpBlocked` is a subclass of `RequestBlocked`,
so catching `RequestBlocked` covers both. Retrying from the same server won't help.

Checked with youtube-transcript-api 1.2.5 (November 2026).

## Fix 1: the library's own proxy support (free code, paid proxy)

The library has proxy support built in. With rotating residential proxies from Webshare (the provider its
maintainers document):

```python
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api.proxies import WebshareProxyConfig

ytt_api = YouTubeTranscriptApi(
    proxy_config=WebshareProxyConfig(
        proxy_username="your-webshare-username",
        proxy_password="your-webshare-password",
    )
)
transcript = ytt_api.fetch("jNQXAC9IVRw")
print(" ".join(snippet.text for snippet in transcript))
```

Any other proxy provider works through `GenericProxyConfig`:

```python
from youtube_transcript_api.proxies import GenericProxyConfig

ytt_api = YouTubeTranscriptApi(proxy_config=GenericProxyConfig(
    http_url="http://user:pass@proxy-host:port",
    https_url="http://user:pass@proxy-host:port",
))
```

Use **residential** proxies. Datacenter proxies are cloud IPs too, so they get the same block. This is the right
fix if you already pay for proxies, or fetch a lot of transcripts.

## Fix 2: fetch from a machine YouTube doesn't block

If the volume is small, fetch transcripts where it works (your own machine, a home server) and send the text to
your cloud app, for example as a nightly job. This costs nothing extra, but you have a second machine to keep
running.

## Fix 3: a hosted transcript API

Someone else runs the proxies and retries, and you make one HTTP call. Disclosure: we built
[one of these](https://apify.com/luisbendeckdev/youtube-transcript-scraper) on Apify. It costs **$0.003 per
transcript, all-in**, and failed videos are free. It also covers two cases the library can't, because there's no
caption track to fetch:

- **Captions disabled:** it transcribes the audio (Whisper) instead of raising `TranscriptsDisabled`.
- **No captions in your language, and YouTube won't translate:** it translates with AI and keeps every timestamp.

```python
# pip install apify-client ; export APIFY_TOKEN=...  (free Apify account)
import os
from apify_client import ApifyClient

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor("luisbendeckdev/youtube-transcript-scraper").call(
    run_input={"videos": ["https://www.youtube.com/watch?v=jNQXAC9IVRw"]}, logger=None
)
dataset_id = run["defaultDatasetId"] if isinstance(run, dict) else run.default_dataset_id
for item in ApifyClient(os.environ["APIFY_TOKEN"]).dataset(dataset_id).iterate_items():
    print(item.get("text") or item.get("error"))
```

More examples (Node, curl, SRT files, playlists): [the examples repo](./).

> **Coming soon:** `youtube-transcript-anywhere`, a drop-in package with the same `fetch()` call as
> youtube-transcript-api (and the same `fetchTranscript()` as the `youtube-transcript` npm package) that works from
> servers and on videos without captions. Until it's published, use the Apify client snippet above.


## Which one?

| Your situation | Use |
|---|---|
| You already have residential proxies, or fetch thousands a day | Fix 1 |
| A few videos a day, and you have a machine at home | Fix 2 |
| You don't want to run proxies, or you need videos without captions | Fix 3 |

---
name: youtube-transcripts
description: Get what a YouTube video says, as text with timestamps. Works on videos with captions disabled (transcribes the audio), in any language (translates), and for whole playlists or channels. Use when the user shares a YouTube link and wants it summarized, quoted, searched, translated or subtitled, or when youtube-transcript-api / yt-dlp fail with RequestBlocked, IpBlocked or TranscriptsDisabled.
---

# YouTube transcripts

The service is `luisbendeckdev/youtube-transcript-scraper` on Apify.

## How to call it

1. **MCP tool `luisbendeckdev--youtube-transcript-scraper`, if it's available.** This plugin adds it, along with
   `get-dataset-items` on the same server. Pass `videos`: a list of links or 11-character IDs. Playlist and channel
   links work too.
   - `languages: ["en"]` (or any code) gets that language. If the video isn't in it, the result is **translated by
     default**. Pass `translate: false` to get an error instead.
   - Then call `get-dataset-items` with the `datasetId` the call returns and
     `fields: "title,status,errorCode,nextStep,languageCode,originalLanguageCode,translationStatus,transcriptSource,durationSeconds,text"`.
   - The run's status message says what was charged, for example "Charged $0.028 in total".
2. **Without MCP**, with an Apify token in `APIFY_TOKEN`:
   ```bash
   curl -s -X POST -H "Authorization: Bearer $APIFY_TOKEN" -H "Content-Type: application/json" \
     -d '{"videos": ["https://www.youtube.com/watch?v=VIDEO_ID"], "languages": ["en"], "includeSegments": false}' \
     "https://api.apify.com/v2/acts/luisbendeckdev~youtube-transcript-scraper/run-sync-get-dataset-items"
   ```
   This waits up to 300 s. For long videos without captions, start a run (`POST .../runs`), poll
   `GET /v2/actor-runs/{id}`, then read `GET /v2/datasets/{defaultDatasetId}/items`.

Keep `includeSegments: false` unless you need per-line timestamps. A 90-minute talk is about 90,000 characters of
`text` in paragraphs. For citations, set `includeTimestampedText: true`, which adds `[mm:ss]` markers about every 30 s.

## Reading the result (one item per video)

- `status: "success"`: the transcript is in `text`.
- Use `languageCode` (the language of `text`) and `originalLanguageCode` (the language spoken) in your logic.
  `language` is display text and can be composite, such as `"sw (AI-translated to en)"`.
- `transcriptSource`: `captions`, or `audio` (transcribed from the audio because there were no captions).
- `translationStatus`: where the words came from. Tell the user when it isn't `null`:
  - `youtube`: YouTube's machine translation;
  - `youtube-dub`: captions of YouTube's AI voice-over;
  - `ai`: our AI translation;
  - `paid-plan-only` or `unavailable`: they got the original language instead, free.
- `status: "error"`: read `errorCode`, `error` and `nextStep`, which says what to do. Failed videos are free.
  - `AUDIO_PAID_PLAN_ONLY`: the video has no captions, and audio transcription needs a paid Apify plan. Say so.
    Don't retry.
  - `NO_TRANSCRIPT`: no captions, and audio transcription was off.
  - `AUDIO_TOO_LONG`: longer than `maxAudioMinutes` (default 60). Raise it only if the user agrees to the cost.
  - `UNAVAILABLE`, `LOGIN_REQUIRED`, `MEMBERS_ONLY`, `AGE_RESTRICTED`, `LIVE_NOW`, `UPCOMING`: YouTube won't serve it.
  - `BLOCKED`: rare; retry once later.

## What to tell the user

- If `transcriptSource` is `audio`: "Transcribed from the audio (the video has no captions)."
- If `translationStatus` is `ai`, `youtube` or `youtube-dub`: "Machine-translated from <originalLanguageCode>; may
  contain errors."
- If `translationStatus` is `paid-plan-only`, or `errorCode` is `AUDIO_PAID_PLAN_ONLY`: the user's Apify account is on
  the free plan. Say what they got and that audio and AI translation need a paid plan.

## Cost (tell the user before large jobs)

All-in, charged to the user's Apify account:
- $0.003 per transcript;
- $0.01 per started audio minute (videos without captions);
- $0.005 per 10 minutes of AI translation.

Failed videos are free. Platform usage is included: the `usageTotalUsd` in the run info is covered by these prices
and isn't billed on top. Captions work on Apify's free plan. Audio and AI translation need a paid plan.

Worked example (measured): a 94-second Swahili clip with no captions, asked for in English, means 1 transcript + 2
audio minutes + 1 translation block = $0.003 + $0.02 + $0.005 = **$0.028**.

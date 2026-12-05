# YouTube transcripts for scripts, RAG pipelines and LLM prompts: examples

Small, copy-paste examples that get YouTube transcripts (plain text, timestamped segments, SRT) into your code,
using an Apify Actor I built:
[YouTube Transcript API](https://apify.com/luisbendeckdev/youtube-transcript-scraper).

| Example | What it does |
|---|---|
| [`python/get_transcript.py`](python/get_transcript.py) | One video → plain text, optionally in another language |
| [`node/videos_to_srt.mjs`](node/videos_to_srt.mjs) | Videos, a playlist or a channel → one `.srt` file per video (no dependencies) |
| [`curl/run.sh`](curl/run.sh) | The raw API call, JSON out |

**Using an AI assistant instead of code?** Add `https://mcp.apify.com?tools=luisbendeckdev/youtube-transcript-scraper` as an MCP server
(Claude: Settings → Connectors → Add custom connector; Claude Code:
`claude mcp add --transport http youtube-transcript "https://mcp.apify.com?tools=luisbendeckdev/youtube-transcript-scraper"`), sign in with Apify, and ask: "Get the
transcript of https://youtu.be/... and summarize it". Details below in [Use from an AI agent](#use-from-an-ai-agent).

You need an Apify account (the free plan works) and its API token in `APIFY_TOKEN`
([Console → Settings → API & Integrations](https://console.apify.com/settings/integrations)).

```bash
pip install apify-client
python python/get_transcript.py https://www.youtube.com/watch?v=jNQXAC9IVRw
# # Me at the zoo [en, from captions]
# All right, so here we are, in front of the elephants ...

node node/videos_to_srt.mjs https://www.youtube.com/watch?v=jNQXAC9IVRw
# jNQXAC9IVRw.en.srt  Me at the zoo  (captions, 39 words)
```

## What the Actor does when YouTube says no

- **No captions at all:** it transcribes the audio (Whisper large-v3-turbo), with timestamps.
- **No captions in your language:** it uses YouTube's translation, and when YouTube refuses, translates with AI
  line by line so every timestamp is kept.
- **Every result says how it was made** (`transcriptSource`: `captions` or `audio`; `translationStatus`), and a
  failed video comes back with an `errorCode` instead of a silent wrong answer.

Audio transcription and AI translation need a paid Apify plan; captions and YouTube's own translations work on the
free plan.

## Cost

Pay per result: **$0.003 per transcript** ($3 per 1,000), AI translation $0.005 per 10 minutes of video, audio
transcription $0.01 per minute. Failed videos are free. That's the whole price: Apify's platform usage is
included. The run's status message says what it charged. Full table:
[pricing](https://apify.com/luisbendeckdev/youtube-transcript-scraper/pricing).

**Getting `RequestBlocked` / `IpBlocked` from youtube-transcript-api on a server?** See
[3 fixes, cheapest first](fix-youtube-transcript-api-blocked.html).
**Getting `TranscriptsDisabled`?** The video has no captions:
[transcribe the audio instead](fix-youtube-transcript-api-transcripts-disabled.html).
**`translate()` failing with `IpBlocked` or `NotTranslatable`?** YouTube refuses the translation, not your IP:
[translate the original yourself, timestamps kept](fix-youtube-transcript-api-translate.html).
**`NoTranscriptFound` for your language?** The video has captions, just not in that language:
[fall back, pick the best track, or translate](fix-youtube-transcript-api-no-transcript-found.html).

## Not using a hosted service?

[youtube-transcript-api](https://github.com/jdepoix/youtube-transcript-api) is the open-source Python library for
captions. It doesn't transcribe audio or fall back to AI translation, and from cloud servers YouTube often blocks it
unless you add proxies.

## Use from an AI agent

The Actor is also a tool for AI agents through Apify's MCP server. This URL gives the agent just this tool:

```
https://mcp.apify.com?tools=luisbendeckdev/youtube-transcript-scraper
```

- **Claude (claude.ai, Desktop):** Settings → Connectors → Add custom connector → paste the URL → sign in with Apify.
- **Claude Code:** `claude mcp add --transport http youtube-transcript "https://mcp.apify.com?tools=luisbendeckdev/youtube-transcript-scraper"`
- **Cursor / VS Code / other clients:** `{"mcpServers": {"youtube-transcript": {"url": "https://mcp.apify.com?tools=luisbendeckdev/youtube-transcript-scraper"}}}`. If the client
  can't sign in, send an Apify API token as `Authorization: Bearer <token>`.
- **Claude Code plugin** (MCP server + a skill that teaches Claude when and how to use it):
  `/plugin marketplace add luisholguindev0/youtube-transcript-examples`, then
  `/plugin install youtube-transcripts@transcript-tools`.
- **Already have Apify's MCP server?** Ask the agent to use `luisbendeckdev/youtube-transcript-scraper` by name.
- **Agents with no Apify account:** Apify's [x402 prepaid tokens](https://docs.apify.com/integrations/x402)
  (USDC on Base or Solana, from $1) authenticate the same API. We've checked the payment endpoint but haven't
  paid for a run that way ourselves yet.

Prompts that work:

- "Get the transcript of https://youtu.be/... and summarize it in 5 bullets, with timestamps."
- "This video has no captions. Transcribe the audio and give me English subtitles as SRT: ..."
- "Get the transcripts of the last 10 videos on youtube.com/@... and list the topics."

The transcript comes back in `text`, in paragraphs. `language` and `translationStatus` say where the words came from
(for example `youtube-dub` when the captions are of YouTube's AI voice-over).

MIT licensed. Issues and questions welcome.

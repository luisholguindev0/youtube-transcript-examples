#!/bin/sh
# One video in, JSON out. Needs APIFY_TOKEN (https://console.apify.com/settings/integrations).
# languages: ["en"] returns English even if the video is in another language (YouTube's translation, or AI
# translation with timestamps kept on paid Apify plans).
curl -s -X POST \
  "https://api.apify.com/v2/acts/luisbendeckdev~youtube-transcript-scraper/run-sync-get-dataset-items" \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"videos": ["https://www.youtube.com/watch?v=jNQXAC9IVRw"], "languages": ["en"], "includeSegments": false}'

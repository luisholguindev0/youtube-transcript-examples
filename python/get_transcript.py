"""Print the transcript of one YouTube video.

    pip install apify-client
    export APIFY_TOKEN=...   # https://console.apify.com/settings/integrations
    python get_transcript.py https://www.youtube.com/watch?v=jNQXAC9IVRw [language]
"""
import os
import sys

from apify_client import ApifyClient

ACTOR = "luisbendeckdev/youtube-transcript-scraper"

url = sys.argv[1] if len(sys.argv) > 1 else "https://www.youtube.com/watch?v=jNQXAC9IVRw"
languages = [sys.argv[2]] if len(sys.argv) > 2 else []  # empty = the video's own language

client = ApifyClient(os.environ["APIFY_TOKEN"])
run = client.actor(ACTOR).call(run_input={"videos": [url], "languages": languages}, logger=None)

# apify-client 1.x/2.x return a dict, 3.x a Run object.
dataset_id = run["defaultDatasetId"] if isinstance(run, dict) else run.default_dataset_id
for item in client.dataset(dataset_id).iterate_items():
    if item["status"] == "success":
        # transcriptSource says whether it came from captions or from the audio;
        # translationStatus says whether (and how) it was translated.
        print(f"# {item.get('title')} [{item['languageCode']}, from {item['transcriptSource']}]\n")
        print(item["text"])
    else:
        print(f"{item.get('errorCode')}: {item.get('error')}", file=sys.stderr)

// Save an .srt subtitle file for each video (or every video of a playlist or channel).
// Node 18+, no dependencies.
//
//   export APIFY_TOKEN=...   # https://console.apify.com/settings/integrations
//   node videos_to_srt.mjs https://www.youtube.com/watch?v=jNQXAC9IVRw https://youtu.be/dQw4w9WgXcQ
//   node videos_to_srt.mjs "https://www.youtube.com/playlist?list=..."   # up to 5 videos from it
import { writeFile } from 'node:fs/promises';

const ACTOR = 'luisbendeckdev~youtube-transcript-scraper';
const videos = process.argv.slice(2);
if (!videos.length) throw new Error('Pass one or more YouTube links.');

// run-sync-get-dataset-items: start a run, wait for it (up to 5 minutes), get the results in one call.
const res = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.APIFY_TOKEN}` },
    body: JSON.stringify({ videos, maxVideosPerSource: 5, includeSrt: true, includeSegments: false }),
});
if (!res.ok) throw new Error(`Apify API: ${res.status} ${await res.text()}`);

for (const item of await res.json()) {
    if (item.status !== 'success') {
        console.error(`skipped ${item.videoId ?? item.input}: ${item.errorCode} ${item.error}`);
        continue;
    }
    const file = `${item.videoId}.${item.languageCode}.srt`;
    await writeFile(file, item.srt);
    console.log(`${file}  ${item.title}  (${item.transcriptSource}, ${item.wordCount} words)`);
}

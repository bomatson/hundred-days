# Hundred Days

Three people, 100 days, one post each per day.

- **Bobby** posts a melodic hook (made in Ableton).
- **Jason** posts a bass line (voice memo from the phone is fine).
- **Drew** posts a vocal take (voice memo from the phone is fine).

Site: **https://bomatson.github.io/hundred-days/**
One day, to share: **https://bomatson.github.io/hundred-days/day/9/** (any day number 1 to 100; every day on the site has a Share button)
Post from a phone: **https://bomatson.github.io/hundred-days/upload/**
Start date: **2026-10-20** (day 1). Day 100 is 2027-01-27.

## Rules

1. Post one new thing every day, made that day. Rough is fine. 15 to 60 seconds.
2. Post by midnight your local time.
3. A missed day is a gap, not a reset. The count keeps going. Do not miss two in a row.
4. Listen to the other person's post and leave a comment on it (GitHub Discussions, text, whatever).
5. The site shows a 100-cell grid per person: posted, missed, upcoming. Keep the grid full.

## Listen to everything (Shuffle all)

On the home page, tap **Shuffle all**. The site picks a random post and plays it, then the next one, with no end: every post plays once in a random order, then a new random order starts. A bar at the bottom of the page shows the track and has Previous, Play/Pause, Next, and Stop shuffle. Tap any post while the shuffle is on and it plays next, then the shuffle goes on.

It keeps playing with the phone locked, and the lock screen, the car display, and the steering-wheel or headset buttons can skip tracks. Keep the page open: the shuffle stops if you leave the home page or close the tab. Each track loads from the network when it starts.

## Bookmarks

Each post has a bookmark button next to its download button. Tap it to keep the post; tap it again to let it go. The shuffle bar has the same button for the track that plays.

On the home page, tap **Bookmarks** to see only the posts you bookmarked. In that view the shuffle button reads **Shuffle bookmarks** and plays only those posts. Tap **Bookmarks** again to see all posts.

The list stays in the browser of that device. Nobody else sees it, and a bookmark made on the phone does not show on the Mac. If you clear the browser's site data, the list goes with it.

## How to post from your phone (Jason and Drew)

Open **https://bomatson.github.io/hundred-days/upload/** on your phone. Add it to your home screen if you like.

1. Type your passcode (Bobby gives you one). The page says "Posting as Jason" or "Posting as Drew". It remembers the passcode on that phone.
2. Tap **Choose a voice memo** and pick the recording. In Voice Memos: tap the memo, tap share, then **Save to Files** first if the picker does not show it.
3. Check the day. It defaults to today.
4. Add a one-line note if you want. Tap **Post day N as ...**.

The file lands in the repo under your name and the site updates about a minute later. A post for a later day shows up on that day. If you already posted that day, the page asks whether to replace it.

Formats that work: `.m4a` (Voice Memos default), `.mp3`, `.wav`, `.caf`, `.ogg`, `.aif`. Max 25 MB. No conversion needed.

### Manual way (no passcode)

Upload straight to GitHub at **https://github.com/bomatson/hundred-days/upload/main/audio**. Name the file `day-NNN-jason.m4a` or `day-NNN-drew.m4a` first, where `NNN` is the day number with three digits (`day-001`, `day-012`, `day-100`). The site header says which day it is.

## How to post from the Mac (Bobby)

Export the hook from Ableton to the Desktop (WAV or MP3). Then in Claude Code, from this repo:

```
/post            # stages the newest audio file on the Desktop as today's post
/post --note "F minor, 140, pluck + sub"
```

Or run the script directly:

```
python3 scripts/post.py stage ~/Desktop/hook.wav --note "F minor, 140"
python3 scripts/post.py send
```

`stage` converts WAV to 192 kbps MP3, names it `audio/day-NNN-bobby.mp3`, writes the note, and commits on a branch `post/day-NNN-bobby`. Nothing leaves the machine yet. Without `--note` it reads a sidecar note next to the audio file (`hook.wav` + `hook.md` or `hook.txt`), if there is one.
`send` pushes the branch, opens a PR, and sets it to auto-merge once the build check passes. The site updates about a minute after the merge (a post for a later day shows up on that day). It also prints the day page link (`.../day/N/`) to send to the others.
`status` shows today's day number, what is staged, which posts are held for later days, and the next open day when today is taken. `undo` drops a staged post.

Made two hooks in one sitting? Post the second one for the next open day with `--day N` (`status` prints N). It merges right away, but the site holds it until that day: not on the grid, not in the feed, not on its day page, and its audio is not served. It shows up just after midnight New York time on its day. Share its day link on that day, not before: a link shared early gets an empty preview in Messages. The repo itself is public, so the file and the PR title (with the note) are on GitHub from the merge on; to keep a hook a surprise, stage it now and send it on its day. The same hold applies to a phone upload made for a later day.

## File naming

```
audio/day-NNN-<who>.<ext>    the audio   (NNN = 001..100, who = bobby | jason | drew)
audio/day-NNN-<who>.md       optional one-line note
```

Files that do not match the pattern are ignored by the build and listed as warnings in the Action log.

## How the site works

- `challenge.json` holds the start date, the `timezone` that says when a day begins (New York), the day count, participants, and the public `site_url`.
- `scripts/build.py` scans `audio/`, runs ffmpeg once per file to compute a 160-bar waveform (cached in `.peaks-cache/`), writes `posts.json`, and copies `site/` plus `audio/` into `_site/`. The page draws waveforms from `posts.json`, so visitors download audio only when they press play.
- A post for a day that has not come yet is held: the build leaves it out of `posts.json`, out of `_site/audio/`, and out of its day page, so the site shows nothing about it early. Only the files of released posts are copied into `_site/audio/`. `python3 scripts/build.py --today 2026-11-11` builds as if it were that date, to preview a held post locally. The pages count "today" on the viewer's own calendar, while the build counts it in New York, so a viewer west of New York sees a new day's post a few hours before their own midnight.
- The build also writes one page per day, `day/N/index.html` for N = 1 to 100, from the template `site/day.html`. Each page carries its own title and link preview text (the day's notes), so a shared link shows what was posted. The page itself reads `posts.json` and renders the players like the index does.
- `site/site.css` and `site/player.js` are shared by the index and the day pages: the styles, the post rows, the waveform players, and the Share button (share sheet on a phone, copy link on a desktop).
- `site/streaks.js` computes current streak, longest streak, and the grid in the browser from `posts.json` and today's date.
- `.github/workflows/pages.yml` runs the tests, builds, and deploys to GitHub Pages on every push to `main`, and again on a schedule at 00:07 and 01:07 New York time (the schedule names its own `timezone`, so this holds across daylight saving changes). The scheduled run is what releases a held post on its day. If it has not run by 01:30, start one by hand from the Actions tab (Run workflow). PRs run the tests and build as a check. The schedule can go once day 100 has passed.
- `site/upload/` is the phone upload page. It posts to the Cloudflare Worker in `worker/`, which checks the passcode, works out who is posting, and commits the file to `audio/` through the GitHub API. The Worker URL lives in `challenge.json` as `upload_endpoint`.

## Upload Worker (one-time setup)

The Worker runs on Cloudflare's free plan. From `worker/`:

```
npx wrangler login                       # opens the browser once
npx wrangler secret put GITHUB_TOKEN     # fine-grained PAT: this repo only, Contents: read and write
npx wrangler secret put PASSCODES        # {"bobby":"...","jason":"...","drew":"..."}
npx wrangler deploy                      # prints the Worker URL
```

Then put the Worker URL in `challenge.json` as `upload_endpoint`, commit, and the page switches on. Give each person their own passcode; the passcode is what tells the Worker who posted.

Make the PAT at https://github.com/settings/personal-access-tokens/new: repository access = only `hundred-days`, permission = Contents: read and write, expiry = after day 100.

Run the Worker tests with `node --test worker/test.mjs`. Run it locally with `npx wrangler dev` in `worker/`.

Run it locally:

```
python3 -m unittest discover -s scripts -p "test_*.py"
node --test site/streaks.test.js site/bookmarks.test.js site/player.test.js worker/test.mjs
python3 scripts/build.py && python3 -m http.server -d _site 8000
```

Then open http://localhost:8000.

## Sizes

A 30-second MP3 at 192 kbps is about 0.7 MB; a 2.5-minute one is about 3.6 MB. A 30-second voice memo is about 0.3 MB. 300 posts fit in well under 300 MB, under GitHub's 1 GB repo guidance. Keep WAVs out of the repo (the `.gitignore` blocks them outside `audio/`).

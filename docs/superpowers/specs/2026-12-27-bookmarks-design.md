# Bookmarks: design

Date: 2026-12-27. Size: a small change (site only). Approved by Bobby in conversation on 2026-12-27.

## Intent

A listener marks the posts they want to hear again (for Bobby: the hooks that could become songs) and gets back to them fast. Today the only ways to find a post again are to scroll the feed or to remember its day number.

## Goals

- One tap on a post sets a bookmark. A second tap removes it.
- The home page can show only the bookmarked posts, and can shuffle only those.
- A post can be bookmarked while it plays in the shuffle bar, without a scroll to its row.

## Non-goals

- No shared bookmarks. Nobody sees another person's list.
- No sync between devices, no accounts, no passcode on the listen pages.
- No Worker change, no build change, no change to `posts.json`.
- No live sync between two open tabs.

## Anti-goals

- The bookmark must not break playback. One `<audio>` element plays everything, and Shuffle all must keep going with the phone locked.
- A browser that blocks storage (private mode) must still load the page and play.

## Approaches

1. **On the device (picked).** The browser keeps the list in `localStorage`. No server work, no login, works today on GitHub Pages. Trade-off: a bookmark made on the phone does not show on the Mac, and clearing browser data clears the list.
2. **Shared through the upload Worker.** Each person's bookmarks live in Worker storage and show for all three, on every device. Trade-off: needs the passcode on the listen pages, new storage (KV or D1), new Worker routes, and a Worker deploy. Much more work, and a failure mode on the pages that play audio.
3. **Bookmarks in the repo** (a JSON file committed through the Worker). Dropped: every tap would be a commit and a site rebuild, about a minute per bookmark.

Bobby picked 1.

## What the listener sees

```
Day 71 · Bobby   ▶ ▂▅▇▅▂▃▆▇▅▂   0:31  [↓] [bookmark]
```

- **Post row** (home page and day pages): a bookmark button in the row's meta line, after the download link. Outline when off, filled in the person's color when on. `aria-pressed` carries the state; the label is "Bookmark Bobby, day 71" / "Remove bookmark, Bobby, day 71".
- **Home page**: a **Bookmarks** button next to Shuffle all, with the count ("Bookmarks 4"). It toggles a view that shows only bookmarked posts, grouped by day, newest first, without the "did not post" rows. The feed title reads "4 bookmarks". A second tap shows all posts again.
- While the Bookmarks view is on, the shuffle button reads **Shuffle bookmarks** and plays only the bookmarked posts, with the same no-end, no-repeat-until-all-played order as Shuffle all.
- **Shuffle bar**: a bookmark button for the track that plays now, between the clock and the close button. It and the track's row stay in step.
- **No bookmarks yet**: the Bookmarks view says "No bookmarks yet. Tap the bookmark on a post to keep it here." The shuffle button is hidden in that state.

## Rules

- A bookmark belongs to one post: one day and one person. Its key is `<day>-<who>` (for example `71-bobby`), not the file name, so a re-upload in another format keeps the bookmark.
- Storage: `localStorage` key `hd.bookmarks`, a JSON array of keys. Bad or missing data reads as an empty list. If storage throws, bookmarks live in memory for that page view.
- The count shows only bookmarks that match a post on the site now. Keys for posts that are gone or held stay in storage and are ignored.
- A bookmark removed while the Bookmarks view is on: the row stays in place with the button off until the view is toggled. Rows do not jump under the finger, and a wrong tap can be undone. The count updates at once.
- A shuffle of bookmarks plays the set that was bookmarked when the shuffle started. Later changes apply to the next shuffle.
- While a bookmarks shuffle is on, a tap on a post outside the set plays that post now; the shuffle then goes on with the set.
- The Bookmarks view is not remembered across page loads. The page opens on all posts.

## The how (builder's calls, not Bobby's)

- New `site/bookmarks.js` in the style of `site/streaks.js`: a small store (`key`, `has`, `toggle`, `list`, `onChange`) with the storage object passed in, so `node --test` covers it without a browser. New `site/bookmarks.test.js`, added to the test command in `.github/workflows/pages.yml` and the README.
- `site/player.js`: `renderPost` gains the button; `mountPlayers` wires it; `shuffle` takes an optional list of tracks; the queue runs over that list; the bar gains its button. `site/index.html` and `site/day.html` load `bookmarks.js` before `player.js`. The build copies `site/` whole, so it needs no change.
- `site/site.css`: styles for the row button, the bar button, and the Bookmarks toggle, light and dark.
- README: a short "Bookmarks" section next to "Listen to everything".

## Left to the builder

The icon drawing, exact spacing, and the internal names.

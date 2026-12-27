# Bookmarks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A listener can bookmark any post, see only the bookmarked posts on the home page, and shuffle only those.

**Architecture:** A small store in a new `site/bookmarks.js` keeps a list of post keys in `localStorage`. `site/player.js` draws and wires the bookmark buttons (post rows and the shuffle bar) and learns to shuffle a list of tracks instead of the whole library. `site/index.html` adds the Bookmarks view. No build, Worker, or `posts.json` change.

**Tech Stack:** Plain browser JavaScript (no bundler, no dependencies), `node --test` for unit tests, static files on GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-27-bookmarks-design.md`

## Global Constraints

- Branch `bookmarks`. Never commit on `main`. Run the full test command before every commit:
  `python3 -m unittest discover -s scripts -p "test_*.py" && node --test site/streaks.test.js site/bookmarks.test.js site/player.test.js worker/test.mjs`
- Storage: `localStorage` key `hd.bookmarks`, a JSON array of keys. A key is `<day>-<who>`, for example `71-bobby`.
- One `<audio>` element plays everything. Do not add a second one. Do not change `start`, `engine`, or the media-session code except where a task says so.
- No new dependencies. No emoji in the UI: icons are inline SVG in the style of the ones in `player.js` (16 x 16 viewBox).
- Exact copy: button text `Bookmarks` plus the count; `Shuffle bookmarks`; feed title `N bookmarks` (`1 bookmark`); empty state `<b>No bookmarks yet.</b> Tap the bookmark on a post to keep it here.`; labels `Bookmark <Name>, day <N>` and `Remove bookmark, <Name>, day <N>`.
- Light and dark must both work: use the CSS variables in `site/site.css`, no fixed colors.

## Review Focus

1. Storage that throws on read or write (Safari private mode, blocked cookies): the page loads, plays, and bookmarks work in memory for that page view. Test in Task 1.
2. Stored value that is not a JSON array of strings (`"{"`, `"null"`, `"{\"a\":1}"`, `[1, null, "71-bobby"]`): reads as the valid string keys only, never throws. Test in Task 1.
3. Keys for posts that are not on the site now (held, removed): not counted, not shuffled, kept in storage. Test in Task 3.
4. Exactly one bookmark, then Shuffle bookmarks: the one track plays again and again; a load failure does not skip in a loop. Test in Task 3.
5. A tap on a row outside the set while a bookmarks shuffle is on: that post plays now, and Next returns to the set. Test in Task 3.

---

### Task 1: The bookmark store

**Files:**
- Create: `site/bookmarks.js`, `site/bookmarks.test.js`
- Modify: `.github/workflows/pages.yml` (line 73 test command), `README.md` (line 108 test command): add `site/bookmarks.test.js` after `site/streaks.test.js`

**Interfaces:**
- Produces (browser: `window.Bookmarks`; node: `module.exports`; same wrapper as `site/streaks.js`):
  - `STORAGE_KEY = "hd.bookmarks"`
  - `key(day: number, who: string) -> string`
  - `makeStore(storage) -> { has(key) -> boolean, toggle(key) -> boolean /* the new state */, list() -> string[] /* oldest first */, onChange(fn: (key, on) => void) -> void }`. `storage` is anything with `getItem` / `setItem`, or `null` for memory only.
  - `store()`: one shared store on `localStorage`, made on first call. A `localStorage` access that throws gives a memory-only store.

- [ ] **Step 1: Write the failing tests** in `site/bookmarks.test.js` (`const B = require("./bookmarks.js")`, a `fake(initial)` storage helper with a `data` field):

```js
test("key: day and person", () => assert.strictEqual(B.key(71, "bobby"), "71-bobby"));

test("toggle: sets, removes, and writes the JSON array under hd.bookmarks", () => {
  const st = fake(), s = B.makeStore(st);
  assert.strictEqual(s.toggle("71-bobby"), true);
  assert.strictEqual(s.toggle("70-jason"), true);
  assert.deepStrictEqual(JSON.parse(st.data["hd.bookmarks"]), ["71-bobby", "70-jason"]);
  assert.strictEqual(s.toggle("71-bobby"), false);
  assert.strictEqual(s.has("71-bobby"), false);
  assert.deepStrictEqual(s.list(), ["70-jason"]);
});

test("a second store on the same storage reads what the first one wrote", () => {
  const st = fake(); B.makeStore(st).toggle("9-drew");
  assert.strictEqual(B.makeStore(st).has("9-drew"), true);
});

test("bad stored data reads as the valid keys only", () => {
  for (const raw of ["{", "null", '{"a":1}', "7"]) assert.deepStrictEqual(B.makeStore(fake({ "hd.bookmarks": raw })).list(), []);
  assert.deepStrictEqual(B.makeStore(fake({ "hd.bookmarks": '[1,null,"71-bobby","71-bobby"]' })).list(), ["71-bobby"]);
});

test("storage that throws: bookmarks still work in memory", () => {
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  const s = B.makeStore(broken);
  assert.strictEqual(s.toggle("1-bobby"), true);
  assert.strictEqual(s.has("1-bobby"), true);
  assert.strictEqual(B.makeStore(null).toggle("1-bobby"), true);
});

test("onChange: every listener hears the key and the new state", () => {
  const s = B.makeStore(fake()), seen = [];
  s.onChange((k, on) => seen.push([k, on]));
  s.toggle("5-drew"); s.toggle("5-drew");
  assert.deepStrictEqual(seen, [["5-drew", true], ["5-drew", false]]);
});
```

- [ ] **Step 2: Run** `node --test site/bookmarks.test.js`. Expected: FAIL, cannot find module `./bookmarks.js`.
- [ ] **Step 3: Implement `site/bookmarks.js`** to the interface above. Read storage once in `makeStore`; write the whole array on each toggle; wrap both in `try`.
- [ ] **Step 4: Add the test file to the two test commands.** Run the full test command. Expected: all pass.
- [ ] **Step 5: Commit** `Bookmarks: store on the device`.

---

### Task 2: Bookmark buttons on post rows and on the shuffle bar

**Files:**
- Modify: `site/player.js`, `site/player.test.js`, `site/site.css`, `site/index.html` and `site/day.html` (script tag for `bookmarks.js` between `streaks.js` and `player.js`; `../../bookmarks.js` on the day page)

**Interfaces:**
- Consumes: `Bookmarks.key`, `Bookmarks.store()` from Task 1.
- Produces:
  - `HD.tracks(data)` items gain `key` (`Bookmarks.key(post.day, post.who)`) and `name` (the participant's name).
  - `HD.renderPost(p, post, day, color, on)`: fifth argument, bookmark state, default `false`. The row carries `data-key`. The meta line gains, after the `.dl` link: `<button class="bm" type="button" aria-pressed="true|false" aria-label="...">` with one SVG ribbon.
  - `HD.renderDay(...)` passes the real state from `Bookmarks.store()`.
  - `HD.bmLabel(name, day, on) -> string`.
  - Shuffle bar: `<button class="np-btn np-bm">` between `.np-time` and `.np-close`, for the track that plays.

- [ ] **Step 1: Write the failing tests** in `site/player.test.js`. At the top, before `require("./player.js")`, add `globalThis.window.Bookmarks = require("./bookmarks.js");` (after the `window` stub). Update the existing `tracks` test: each expected track gains `key: "34-jason", name: "Jason"` / `key: "35-bobby", name: "Bobby"`. New tests:

```js
test("renderPost: a bookmark button that carries the post key and its state", () => {
  const p = { id: "bobby", name: "Bobby", makes: "a hook" }, post = { file: "audio/day-071-bobby.mp3", who: "bobby", day: 71 };
  const off = HD.renderPost(p, post, 71, "#ff4d1c");
  assert.match(off, /data-key="71-bobby"/);
  assert.match(off, /<button class="bm" type="button" aria-pressed="false" aria-label="Bookmark Bobby, day 71"/);
  const on = HD.renderPost(p, post, 71, "#ff4d1c", true);
  assert.match(on, /aria-pressed="true" aria-label="Remove bookmark, Bobby, day 71"/);
});

test("bmLabel", () => {
  assert.strictEqual(HD.bmLabel("Drew", 9, false), "Bookmark Drew, day 9");
  assert.strictEqual(HD.bmLabel("Drew", 9, true), "Remove bookmark, Drew, day 9");
});
```

The two older `renderPost` tests pass posts without `who` / `day`: give them `who` and `day` fields so the key is real.

- [ ] **Step 2: Run** `node --test site/player.test.js`. Expected: the new tests and the `tracks` test FAIL.
- [ ] **Step 3: Implement in `site/player.js`.**
  - `renderPost` / `renderDay` / `tracks` / `bmLabel` as in Interfaces.
  - `makePlayer`: a click on `.bm` calls `Bookmarks.store().toggle(el.dataset.key)`. It must not start playback.
  - One `Bookmarks.store().onChange` listener (registered once, at load) sets `aria-pressed` and the label on every mounted row with that key, and on the bar button when `now.key` matches. This is the only code that paints button state after the first render.
  - `makeBar`: the `.np-bm` button toggles `now.key`; `bar.show(track)` paints its state and label for the new track. Hide it when the track has no `key`.
- [ ] **Step 4: CSS in `site/site.css`.** `.post .meta .bm`: same box as `.dl` (20 x 20, `--ink-2`, hover tint from `--c`), no border, transparent background; the SVG is an outline (`fill: none; stroke: currentColor`) and at `[aria-pressed="true"]` it is filled with `var(--c)`. Give the button a tap area of at least 32 px on `(pointer: coarse)` without a layout shift. `.np-bm`: the `.np-btn` look, filled with `var(--c)` when pressed.
- [ ] **Step 5: Run the full test command.** Expected: all pass.
- [ ] **Step 6: Commit** `Bookmarks: a button on every post and on the shuffle bar`.

---

### Task 3: Shuffle a list of tracks

**Files:**
- Modify: `site/player.js`, `site/player.test.js`

**Interfaces:**
- Consumes: track `key` from Task 2.
- Produces:
  - `HD.bookmarked(tracks, keys: string[]) -> track[]`: the tracks whose `key` is in `keys`, in library order.
  - `HD.shuffle(list?)`: `list` is an array of tracks; default is the whole library. The module keeps it as `pool` while a shuffle is on. `queue` indexes into `pool`. The bar's `aria-label` is `Shuffle bookmarks` when a list was given, else `Shuffle all`.
  - `HD.pickInPool(pool, file) -> number`: index of the track with that file in `pool`, or `-1`.

- [ ] **Step 1: Write the failing tests:**

```js
test("bookmarked: only tracks on the site now, in library order; other keys are ignored", () => {
  const lib = [{ key: "1-bobby", file: "a" }, { key: "1-jason", file: "b" }, { key: "2-bobby", file: "c" }];
  assert.deepStrictEqual(HD.bookmarked(lib, ["2-bobby", "99-drew", "1-bobby"]).map((t) => t.file), ["a", "c"]);
  assert.deepStrictEqual(HD.bookmarked(lib, []), []);
});

test("makeQueue: one track plays again and again", () => {
  const q = HD.makeQueue(1, seeded(1));
  assert.strictEqual(q.current(), 0);
  assert.strictEqual(q.next(), 0);
  assert.strictEqual(q.next(), 0);
  assert.strictEqual(q.prev(), 0);
});

test("pickInPool: a post outside the set is -1, so the shuffle order stays as it is", () => {
  const pool = [{ file: "a" }, { file: "c" }];
  assert.strictEqual(HD.pickInPool(pool, "c"), 1);
  assert.strictEqual(HD.pickInPool(pool, "b"), -1);
});
```

- [ ] **Step 2: Run** `node --test site/player.test.js`. Expected: FAIL on `HD.bookmarked` and `HD.pickInPool`.
- [ ] **Step 3: Implement.** In `shuffle`, `step`, and `failed`, replace `library` with `pool` (`failed` skips only when `pool.length > 1`). In `press`: look the file up in `library` for the track to start; call `queue.jump(i)` only when `pickInPool(pool, file) >= 0`, with that pool index. A press outside the pool starts the track and leaves the queue alone, so `step(1)` returns to the set. `shuffle()` picks `notFirst` from the pool index of `now`. `stopShuffle` clears `pool`.
- [ ] **Step 4: Run the full test command.** Expected: all pass.
- [ ] **Step 5: Commit** `Bookmarks: the shuffle can play a list of tracks`.

---

### Task 4: The Bookmarks view on the home page

**Files:**
- Modify: `site/index.html`, `site/site.css`, `README.md`

**Interfaces:**
- Consumes: `Bookmarks.store()`, `HD.bookmarked`, `HD.shuffle(list)`, `HD.tracks(data)`, `HD.renderPost(..., on)`.

- [ ] **Step 1: Markup.** In `.listen`, after `#shuffle`: `<button class="btn ghost big" id="bookmarks" type="button" aria-pressed="false" hidden>` with the ribbon SVG, the word `Bookmarks`, and `<span class="count"></span>`. Wrap the Shuffle button's text in a `<span>` so the script can change it. `.listen` becomes a wrapping flex row with a 12 px gap.
- [ ] **Step 2: Script in `site/index.html`.** Move the feed loop into `renderFeed(only)`:
  - `only` false: today's behavior, unchanged.
  - `only` true: the days that have a bookmarked post, newest first; in each day only the bookmarked posts, through `HD.renderPost` (no "did not post" rows); feed title `N bookmarks` / `1 bookmark`; with none, the empty state from Global Constraints.
  - The set shown is the bookmark list at the moment of the toggle. A bookmark removed in the view leaves its row in place.
  - `renderFeed` clears `#feed` first. Rows that are removed from the page must also leave `player.js`'s `rows` map and `players` list: add `HD.unmount(container)` to `player.js` for that, and call it before the clear. A row of the track that plays keeps playing audio; the new row for the same file must pick up the `playing` class and progress on the next `paint` (add a `HD.repaint()` that calls `setPlaying` with the current state and `paint`).
  - `#bookmarks` toggles `aria-pressed`, calls `renderFeed`, and sets the Shuffle text: `Shuffle bookmarks` in the view, `Shuffle all` out of it. In the view, Shuffle calls `HD.shuffle(HD.bookmarked(HD.tracks(data), store.list()))` and is hidden when that list is empty.
  - The count next to `Bookmarks` is `HD.bookmarked(tracks, store.list()).length`, updated from `store.onChange`. Hide the count span at 0. The button shows whenever the site has posts.
- [ ] **Step 3: CSS.** `.btn[aria-pressed="true"]` for the ghost button: `box-shadow: inset 0 0 0 1.5px var(--ink)`. `.btn .count`: `--ink-2`, tabular numbers.
- [ ] **Step 4: README.** After the "Listen to everything" section, a "Bookmarks" section of about five lines: how to set one, the Bookmarks button, Shuffle bookmarks, and that the list stays on that device and browser.
- [ ] **Step 5: Run the full test command.** Expected: all pass. (`unmount` and `repaint` touch the DOM; Step 6 covers them.)
- [ ] **Step 6: Check in a real browser.** `python3 scripts/build.py && python3 -m http.server -d _site 8000`, then at `http://localhost:8000`:
  1. Bookmark two posts on the home page; the count reads 2; reload; both stay on.
  2. Open a day page for one of them; its button is on; turn it off; back on the home page the count reads 1.
  3. Bookmarks view: only the bookmarked posts show; the title reads `1 bookmark`; Shuffle bookmarks plays it, then plays it again.
  4. Bookmark a second post from the shuffle bar after a tap on a row outside the set (leave the view, tap a row, use the bar button); the row's button turns on at the same moment.
  5. Start Shuffle all, then toggle the Bookmarks view on and off: audio does not stop, and the row of the track that plays shows as playing.
  6. Empty the list: the view shows the empty state and no shuffle button.
  7. Narrow window (390 px) and dark mode: nothing overlaps; the bar still fits.
  8. Console: no errors.
- [ ] **Step 7: Run the full test command, then commit** `Bookmarks: a view of the bookmarked posts, and Shuffle bookmarks`.

---

### Task 5: Pull request

- [ ] Push `bookmarks`, open a PR against `main` with a summary and the browser checklist results. Do not merge until the checks are green and Bobby says so.

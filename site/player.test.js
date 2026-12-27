const test = require("node:test");
const assert = require("node:assert");

// player.js is a browser IIFE: give it the two globals it touches at load, then read window.HD.
globalThis.document = { documentElement: { getAttribute: (name) => (name === "data-root" ? "../../" : null) } };
globalThis.window = { addEventListener() {} };
globalThis.window.Bookmarks = require("./bookmarks.js");
require("./player.js");
const HD = globalThis.window.HD;

test("renderPost: every track gets a same-origin download link under its own file name", () => {
  const html = HD.renderPost({ name: "Bobby", makes: "a hook" }, { file: "audio/day-010-bobby.mp3", who: "bobby", day: 10, note: "hi" }, 10, "#ff4d1c");
  assert.match(html, /<a class="dl" href="\.\.\/\.\.\/audio\/day-010-bobby\.mp3" download /);
  assert.match(html, /aria-label="Download Bobby, day 10"/);
});

// a seeded random source, so a failed test repeats
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

test("shuffled: every track one time, in an order that is not the library order", () => {
  const order = HD.shuffled(54, seeded(1));
  assert.deepStrictEqual([...order].sort((a, b) => a - b), Array.from({ length: 54 }, (_, i) => i));
  assert.notDeepStrictEqual(order, Array.from({ length: 54 }, (_, i) => i));
});

test("shuffled: the index in notFirst never comes first", () => {
  for (let seed = 1; seed <= 200; seed++) {
    assert.notStrictEqual(HD.shuffled(3, seeded(seed), 1)[0], 1, `seed ${seed}`);
  }
  assert.deepStrictEqual(HD.shuffled(1, seeded(1), 0), [0]);   // one track: there is no other choice
});

test("makeQueue: plays the whole library before a track repeats, and has no end", () => {
  const n = 10, q = HD.makeQueue(n, seeded(7));
  const played = [q.current()];
  for (let i = 1; i < n * 5; i++) played.push(q.next());
  for (let round = 0; round < 5; round++) {
    assert.strictEqual(new Set(played.slice(round * n, (round + 1) * n)).size, n, `round ${round}`);
  }
  for (let i = 1; i < played.length; i++) assert.notStrictEqual(played[i], played[i - 1], `same track two times at ${i}`);
});

test("makeQueue: prev goes back through what played and stops at the first track", () => {
  const q = HD.makeQueue(5, seeded(3));
  const a = q.current(), b = q.next();
  q.next();
  assert.strictEqual(q.prev(), b);
  assert.strictEqual(q.prev(), a);
  assert.strictEqual(q.prev(), a);
  assert.strictEqual(q.next(), b);
});

test("makeQueue: a track picked by hand plays now and the order goes on after it", () => {
  const q = HD.makeQueue(5, seeded(3));
  const first = q.current();
  const pick = (first + 2) % 5;
  assert.strictEqual(q.jump(pick), pick);
  assert.strictEqual(q.current(), pick);
  assert.strictEqual(q.prev(), first);
  assert.strictEqual(q.next(), pick);
});

test("makeQueue: does not start with the track that plays now", () => {
  for (let seed = 1; seed <= 200; seed++) {
    assert.notStrictEqual(HD.makeQueue(4, seeded(seed), 2).current(), 2, `seed ${seed}`);
  }
});

test("tracks: one per post, with a title, the note on one line, and the person's color", () => {
  const data = {
    participants: [{ id: "bobby", name: "Bobby", makes: "a melodic hook" }, { id: "jason", name: "Jason", makes: "a bass line" }],
    posts: [
      { day: 34, who: "jason", file: "audio/day-034-jason.m4a", note: "", duration: 25.47 },
      { day: 35, who: "bobby", file: "audio/day-035-bobby.mp3", note: "knock.\n150 bpm, e.", duration: 52.8 },
      { day: 35, who: "nobody", file: "audio/day-035-nobody.mp3", note: "" },
    ],
  };
  assert.deepStrictEqual(HD.tracks(data), [
    { file: "audio/day-034-jason.m4a", day: 34, who: "jason", color: "var(--bass)", duration: 25.47, title: "Day 34 · Jason", sub: "a bass line", key: "34-jason", name: "Jason" },
    { file: "audio/day-035-bobby.mp3", day: 35, who: "bobby", color: "var(--hook)", duration: 52.8, title: "Day 35 · Bobby", sub: "knock. 150 bpm, e.", key: "35-bobby", name: "Bobby" },
  ]);
});

test("renderPost: the file path is escaped in the link", () => {
  const html = HD.renderPost({ name: "A", makes: "x" }, { file: 'audio/a"b.mp3', who: "a", day: 1 }, 1, "#000");
  assert.ok(html.includes('href="../../audio/a&quot;b.mp3"'));
});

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

test("renderDay: a post that is in the store renders with its bookmark on", () => {
  const data = { participants: [{ id: "bobby", name: "Bobby", makes: "a hook" }, { id: "jason", name: "Jason", makes: "a bass line" }] };
  const posts = [{ day: 3, who: "bobby", file: "audio/day-003-bobby.mp3" }, { day: 3, who: "jason", file: "audio/day-003-jason.m4a" }];
  const store = globalThis.window.Bookmarks.store();
  store.toggle("3-jason");
  const html = HD.renderDay(data, { bobby: "#f00", jason: "#00f" }, posts, 3, 3);
  store.toggle("3-jason");
  assert.match(html, /aria-pressed="false" aria-label="Bookmark Bobby, day 3"/);
  assert.match(html, /aria-pressed="true" aria-label="Remove bookmark, Jason, day 3"/);
});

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

const test = require("node:test");
const assert = require("node:assert");
const B = require("./bookmarks.js");

// a stand-in for localStorage; data holds what was written
function fake(initial) {
  const data = { ...(initial || {}) };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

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

test("list: a copy, so a caller cannot change the store through it", () => {
  const s = B.makeStore(fake());
  s.toggle("5-drew");
  s.list().push("6-drew");
  assert.deepStrictEqual(s.list(), ["5-drew"]);
});

// Two views of one list: a second tab, or a page that the browser brings back from its
// back/forward cache after a bookmark was made on another page.
test("two stores on one storage: a toggle in each keeps both bookmarks", () => {
  const st = fake(), a = B.makeStore(st), b = B.makeStore(st);
  a.toggle("68-bobby");
  b.toggle("67-bobby");
  assert.deepStrictEqual(JSON.parse(st.data["hd.bookmarks"]), ["68-bobby", "67-bobby"]);
  assert.deepStrictEqual(b.list(), ["68-bobby", "67-bobby"]);
});

test("a store that is out of date: a tap gives the state that the listener asked for", () => {
  const st = fake(), old = B.makeStore(st);
  B.makeStore(st).toggle("68-bobby");            // set on another page; `old` still shows it off
  assert.strictEqual(old.toggle("68-bobby"), true);
  assert.deepStrictEqual(JSON.parse(st.data["hd.bookmarks"]), ["68-bobby"]);
});

test("a toggle in a store that is out of date tells listeners about the other changes too", () => {
  const st = fake(), old = B.makeStore(st), seen = [];
  old.onChange((k, on) => seen.push([k, on]));
  B.makeStore(st).toggle("68-bobby");
  old.toggle("67-bobby");
  assert.deepStrictEqual(seen.sort(), [["67-bobby", true], ["68-bobby", true]]);
});

test("sync: reads the storage again and tells listeners what changed", () => {
  const st = fake({ "hd.bookmarks": '["1-drew"]' }), s = B.makeStore(st), seen = [];
  s.onChange((k, on) => seen.push([k, on]));
  st.data["hd.bookmarks"] = '["68-bobby"]';
  s.sync();
  assert.deepStrictEqual(s.list(), ["68-bobby"]);
  assert.deepStrictEqual(seen.sort(), [["1-drew", false], ["68-bobby", true]]);
});

test("storage that reads but cannot write: the list stays in memory across toggles", () => {
  const st = { getItem: () => null, setItem() { throw new Error("quota"); } };
  const s = B.makeStore(st);
  s.toggle("1-bobby"); s.toggle("2-bobby");
  assert.deepStrictEqual(s.list(), ["1-bobby", "2-bobby"]);
  s.sync();
  assert.deepStrictEqual(s.list(), ["1-bobby", "2-bobby"]);
});

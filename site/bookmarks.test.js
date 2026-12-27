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

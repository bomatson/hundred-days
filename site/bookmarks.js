// Bookmarks: the posts a listener wants to hear again. The list stays on this device,
// in localStorage. Runs in the browser (window.Bookmarks) and in node (module.exports).
(function (root) {
  const STORAGE_KEY = "hd.bookmarks";

  // One post = one day and one person. Not the file name: a new upload in another
  // format keeps its bookmark.
  const key = (day, who) => `${day}-${who}`;

  // storage: anything with getItem / setItem (localStorage), or null for memory only.
  // Storage that throws (private mode, blocked) is the same as none: the list lives
  // in memory for this page view.
  function makeStore(storage) {
    let keys = [];
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY));
      if (Array.isArray(saved)) keys = [...new Set(saved.filter((k) => typeof k === "string"))];
    } catch (e) { /* nothing saved, bad data, or no storage: start empty */ }
    const listeners = [];

    return {
      has: (k) => keys.includes(k),
      list: () => [...keys],   // oldest first
      // set or remove one bookmark; returns the new state
      toggle(k) {
        const on = !keys.includes(k);
        keys = on ? [...keys, k] : keys.filter((x) => x !== k);
        try { storage.setItem(STORAGE_KEY, JSON.stringify(keys)); } catch (e) { /* memory only */ }
        listeners.forEach((fn) => fn(k, on));
        return on;
      },
      onChange(fn) { listeners.push(fn); },
    };
  }

  // the one store of this page, on localStorage
  let shared = null;
  function store() {
    if (!shared) {
      let storage = null;
      try { storage = root.localStorage; } catch (e) { /* blocked */ }
      shared = makeStore(storage || null);
    }
    return shared;
  }

  const api = { STORAGE_KEY, key, makeStore, store };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Bookmarks = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

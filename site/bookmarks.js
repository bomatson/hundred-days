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
    let memory = false;   // the storage cannot be used: the list lives in memory only
    const listeners = [];

    // the saved list, or null when the storage cannot be read
    function read() {
      let raw;
      try { raw = storage.getItem(STORAGE_KEY); } catch (e) { memory = true; return null; }
      try {
        const saved = JSON.parse(raw);
        return Array.isArray(saved) ? [...new Set(saved.filter((k) => typeof k === "string"))] : [];
      } catch (e) { return []; }   // bad data: start empty
    }

    let keys = read() || [];

    // take a new list and tell the listeners about each bookmark that changed
    function adopt(next) {
      const before = keys;
      keys = next;
      for (const k of new Set([...before, ...next])) {
        const on = next.includes(k);
        if (on !== before.includes(k)) listeners.forEach((fn) => fn(k, on));
      }
    }

    return {
      has: (k) => keys.includes(k),
      list: () => [...keys],   // oldest first
      // Set or remove one bookmark; returns the new state. The change goes on top of the
      // list that is saved NOW, not the list this page read when it loaded: a second tab,
      // or a page that the browser kept in its back/forward cache, must not erase the
      // bookmarks that were made on other pages in the meantime.
      toggle(k) {
        const on = !keys.includes(k);   // the opposite of what this page shows
        const base = (memory ? null : read()) || keys;
        const next = on ? (base.includes(k) ? base : [...base, k]) : base.filter((x) => x !== k);
        try { storage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (e) { memory = true; }
        adopt(next);
        return on;
      },
      // read the saved list again (the page came back from the back/forward cache)
      sync() {
        const saved = memory ? null : read();
        if (saved) adopt(saved);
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
      // Back to a page that the browser kept as it was: its buttons can be out of date.
      if (root.addEventListener) root.addEventListener("pageshow", (e) => { if (e.persisted) shared.sync(); });
    }
    return shared;
  }

  const api = { STORAGE_KEY, key, makeStore, store };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Bookmarks = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

// LinkedIn sends the hidden words along with the letters and checks each word in the browser.
// Only code running as part of the page can see them, so this file does (see "world" in the manifest).
// page.js asks with a "wend-ask" event on the board, and the "wend-tell" event brings back the words,
// each as the cells it passes through.
document.addEventListener("wend-ask", ({ target }) => {
  const key = Object.keys(target).find((name) => name.startsWith("__reactFiber"));
  const seen = new Set();
  // React keeps what each part of the page was given. The words are a few levels inside it.
  function find(data, depth) {
    if (!data || typeof data !== "object" || data instanceof Node || depth > 5 || seen.has(data)) return null;
    seen.add(data);
    if (Array.isArray(data.solutionWords)) return data.solutionWords;
    for (const [name, value] of Object.entries(data)) {
      const words = name !== "_owner" && find(value, depth + 1);
      if (words) return words;
    }
    return null;
  }
  for (let part = target[key], level = 0; part && level < 40; part = part.return, level++) {
    const words = find(part.memoizedProps, 0);
    if (!words) continue;
    const detail = JSON.stringify(words.map(({ sequencingIndex }) => sequencingIndex));
    target.dispatchEvent(new CustomEvent("wend-tell", { detail }));
    return;
  }
});

// LinkedIn sends each puzzle's words to the page together with the clues. When that comes as a separate
// request, this leaves a copy in a hidden <code> element, where page.js can read it. Signed-in pages
// may already have one. This runs as part of LinkedIn's page, because extensions can't see its requests.
(() => {
  const { open } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (String(url).includes("voyagerIdentityDashGames."))
      this.addEventListener("load", async () => {
        const { response } = this;
        const text = response instanceof Blob ? await response.text() : typeof response === "string" ? response : JSON.stringify(response);
        if (!text?.includes('"rungs"')) return;
        document.documentElement.append(Object.assign(document.createElement("code"), { hidden: true, textContent: text }));
      });
    return open.call(this, method, url, ...rest);
  };
})();

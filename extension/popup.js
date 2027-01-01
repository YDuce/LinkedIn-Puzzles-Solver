// The popup: a list of games with an on/off switch each. Clicking a game shows its settings.
function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const save = (game, key, value) => chrome.storage.local.set({ [`${game.id}.${key}`]: value });

async function showGames() {
  const stored = await chrome.storage.local.get();
  document.body.replaceChildren(
    ...Games.ready().map((game) => {
      const toggle = make("input", { type: "checkbox", checked: Games.isOn(game, stored), ariaLabel: `Solve ${game.name}` });
      toggle.onchange = () => save(game, "on", toggle.checked);
      return make("div", { className: "row" }, make("button", { className: "name", textContent: game.name, onclick: () => showSettings(game) }), toggle);
    }),
  );
}

async function showSettings(game) {
  const values = Games.settingsOf(game, await chrome.storage.local.get());
  const settings = game.settings.map(({ key, label, choices }) => {
    const select = make("select", {}, ...choices.map(([value, text]) => make("option", { textContent: text, selected: value === values[key] })));
    select.onchange = () => save(game, key, choices[select.selectedIndex][0]);
    return make("label", { className: "row" }, label, select);
  });

  const input = make("textarea", { ariaLabel: "Board", spellcheck: false });
  const result = make("pre");
  const solve = make("button", { textContent: "Solve and save" });
  solve.onclick = async () => {
    try {
      const answer = await Games.solveAhead(game.id, input.value);
      result.textContent = answer ? `${answer}\n\nSaved. It is played when this board appears.` : "This board has no solution.";
    } catch {
      result.textContent = "This board could not be read.";
    }
  };

  document.body.replaceChildren(
    make("button", { textContent: "Back", onclick: showGames }),
    make("h1", { textContent: game.name }),
    ...settings,
    make("div", { textContent: "Solve a board ahead of time" }),
    input,
    solve,
    result,
  );
}

// Load the same game files the page uses, in the same order.
const scripts = chrome.runtime.getManifest().content_scripts[0].js.map((src) => make("script", { src, async: false }));
scripts.at(-1).onload = showGames;
document.head.append(...scripts);

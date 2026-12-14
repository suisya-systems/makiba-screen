# A preview drawn by the screen's own code

`tools/preview.js` makes a picture of the screen, or of one of its parts,
from a model, by running the screen's own code (Issue #223). It loads
`makiba-screen/main.js` under node with a stand-in of herdr-app's modules,
lets the screen read the model as the answer of `makiba screen model`,
renders it once at the width given, and writes what the render built as one
standalone HTML page. Every word, colour, size and box on the page is one
the screen drew; the page adds none of its own. Open the page in a browser
and take the picture there.

Make a picture of a proposed look by running it, not by drawing it: change
the screen's code (or the model) and run the preview again.

From the top of the repository, with node 22 or newer and nothing
installed:

```
node tools/preview.js --model tests/fixtures/model-range-approve-eaa95bb-en.json \
  --part waitingCards --width wide --out card.html
```

draws the card of the recorded range that waits for approval, as the screen
draws it three columns wide.

## Options

- `--model <file>`: a recorded answer of `makiba screen model`, such as the
  files under `tests/fixtures/`, `reference/makiba/` or
  `docs/screenshot/model.json`. The model's words are in the language
  makiba writes them in, and the screen picks its own words by the model's
  language, so the recording chooses the language: `…-en.json` or
  `…-ja.json`.
- `--merge <file or JSON>`: a JSON object merged into the model's answer
  (the whole answer, `{"model": {…}}`): objects key by key, anything else,
  lists too, replaced. Use it to put a sample field into a recording. It may
  be given more than once; later ones win.
- `--part <name>`: a method of the screen (`MakibaScreen` in
  `makiba-screen/main.js`) that draws a part: for example `waitingCards`
  (ranges that wait for approval), `mergeCards`, `setupCards`,
  `renderAnswers`, `renderTop`, `renderRanges`. Only what that method
  returned in this render is shown, at the place and width the screen gives
  it; everything else is left out of its column, or left invisible in a row
  where it holds the part's width. Without `--part`, the whole screen.
- `--having <words>`: with `--part`, only the elements whose words include
  these (one card among several, by its title or `#N`).
- `--width <px>`, or `one`, `two`, `wide`: the screen's width in px at zoom
  1, which decides its layout. `one` is the widest one column, `two` the
  narrowest two columns and `wide` the narrowest three columns, from
  `makiba-screen/layout.js`. Default: `wide`.
- `--theme <file or JSON>`: herdr-app's theme colours, the object
  `theme()` returns (`reference/herdr-app/herdr.d.ts`). The screen puts its
  own colours over them (`look.js` `screenTheme`), so most colours are the
  screen's whatever the theme; a dark `background` picks the screen's dark
  colours. Default: `{"background": "#ffffff"}`.
- `--font <name>`: the mods' font (herdr-app's `ui_font`); default Geist,
  Herdr's own.
- `--out <file>`: where to write the page; default: standard output.

## What the page does not hold

The notes on standard error name what could not be drawn; none is the
usual case.

- A colour the screen takes from herdr-app's theme and the theme given does
  not hold (most often `foreground`, the ink of plain text) is drawn as
  nothing, so the browser's own black shows instead. The notes count each.
  Give the colours with `--theme` to draw them.
- A style call the preview does not know is drawn as nothing and named.
- Hover, focus, clicks and the keyboard's border are not drawn: the picture
  is the screen at rest, with nothing pressed. A control is drawn as the
  screen draws it before any press.
- A scrolling area shows the browser's scroll bar, not herdr-app's.
- The fonts are the browser's: Geist and Geist Mono if installed, its own
  fallback otherwise.

Nothing here runs makiba, reads the person's settings or reaches
herdr-app. Whether a preview matches the screen in herdr-app is
[`host-checks/preview.md`](host-checks/preview.md).

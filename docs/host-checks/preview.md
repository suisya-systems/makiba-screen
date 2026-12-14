# The preview of a card

The preview (`docs/preview.md`, Issue #223) draws a card from the screen's
own code in a browser. These checks compare it with the screen in herdr-app.
Use the stand-in (stand-in.md) with
`tests/fixtures/model-range-approve-eaa95bb-en.json`, whose range 118 is
proposed, and from the top of the repository run:

```
node tools/preview.js --model tests/fixtures/model-range-approve-eaa95bb-en.json \
  --part waitingCards --width wide --out card-en.html
node tools/preview.js --model tests/fixtures/model-range-approve-eaa95bb-ja.json \
  --part waitingCards --width one --out card-ja.html
```

Open each page in a browser at 100% zoom. Press nothing on the screen.

1. With the window wide (three columns) and a light theme, press
   **Refresh** and put `card-en.html` beside the screen. The card of range
   118 has the same words on both, in the same order and places: the
   filled yellow-green tag "needs your approval", "Title 103" in bold,
   "#118 · loom-2 · Would start: 1" in a small monospace line, and at the
   foot, at the right, **Turn it down** outlined and **Approve exactly
   this** filled. The tag's, the buttons' and the card's colours look the
   same on both; the card stands at the same width in the centre column.
2. With the Japanese recording and the window narrowed to one column,
   compare `card-ja.html` in the same way: 承認待ち in the tag, 見送る and
   この内容で承認する as the buttons, and the card across the whole column.
3. Note any difference in size, spacing, rounding or font beside the words
   "preview differs", with both pictures, in the pull request or Issue you
   check for: the preview draws gpui's sizes as gpui-kit.d.ts gives them,
   and a difference means one of them is drawn wrong.

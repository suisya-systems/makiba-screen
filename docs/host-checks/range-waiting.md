# A range that waits for approval

A range that waits for the person's approval (Issue #131): each proposed
range has a card of its own, after the answer and merge cards and above
the ranges, with the range's title, makiba's "needs your approval" in the
filled yellow-green tag, a small line "#N · project · Would start: K", and
**Approve exactly this**. The range's row in the ranges part keeps **Ask
to change it** and its grey state. What the button does is in
range-approve.md.

For checks 1 to 4, use the stand-in (stand-in.md) with
`tests/fixtures/model-range-approve-eaa95bb-en.json`, whose range 118
("Title 103", of loom-2) is proposed; for check 3, with
`tests/fixtures/model-range-approve-eaa95bb-ja.json`. Pressing
**Approve exactly this** runs nothing; do not press **Send approval** here.

1. Press **Refresh** with the window wide (three columns). In the centre
   column, above the ranges, a card has "needs your approval" in a
   filled yellow-green tag on its first line; under it "Title 103" in bold
   and "#118 · loom-2 · Would start: 1"; and at its foot, at the right,
   **Approve exactly this**. No other range has such a card. In the ranges part below,
   range 118 has under it **Ask to change it** and no Approve button. Switch
   herdr-app between a light and a dark theme: the tag is yellow-green with
   black letters in both.
2. In the left sidebar press the pull requests entry. The ranges part goes
   from the centre; the card of range 118 stays on top. Press range 118's
   entry in the sidebar: the ranges part is back under the card. Narrow the
   window to one column: the same card stands above the ranges.
3. With the Japanese recording, press **Refresh**: the tag reads 承認待ち
   and the button この内容で承認する. "Would start: 1" stays in English.
4. With the English recording again, click **Approve exactly this** in the
   card. The confirmation opens inside the card, with the text cursor in
   its empty field, and nowhere else on the screen. Click **Cancel**: it
   closes and the button is back. Nothing ran.
5. With the real `makiba` program, when a range is proposed for you: its
   card is there after **Refresh** (or within 90 seconds). Once you
   approve it, or the secretary ends or replaces it, the card is gone at
   the next read.

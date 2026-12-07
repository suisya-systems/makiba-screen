# A range that waits for approval

A range that waits for the person's approval (Issue #131): each proposed
range has a card of its own, after the answer and merge cards and above
the ranges, with the range's title, makiba's "needs your approval" in the
filled yellow-green tag, a small line "#N · project · what it would start",
and **Approve exactly this**. What it would start is in makiba's own words
(Issue #151), or "Would start: K" with a makiba that does not send them. Until makiba has read the whole range once, the
line says that makiba is still reading it, with no number, and there is no
button (Issue #162). The range's row in the ranges part keeps **Ask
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
   and the button この内容で承認する. "Would start: 1" stays in English: this recording is from
   a makiba that does not send the words.
4. With the English recording again, click **Approve exactly this** in the
   card. The confirmation opens inside the card, with the text cursor in
   its empty field, and nowhere else on the screen. Click **Cancel**: it
   closes and the button is back. Nothing ran.
5. With the real `makiba` program, when a range is proposed for you: its
   card is there after **Refresh** (or within 90 seconds). Once you
   approve it, or the secretary ends or replaces it, the card is gone at
   the next read.
6. Point **makiba program** at a stand-in file holding these two lines,
   which add makiba's words to the Japanese recording, and press
   **Refresh**:

   ```
   #!/bin/sh
   sed 's/"would_start": \[/"would_start_words": "着手予定の Issue 2 件", &/' /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-ja.json
   ```

   The small line of range 118's card reads
   "#118 · loom-2 · 着手予定の Issue 2 件", and "Would start" is not in the
   card. It reads the same with the window wide (three columns) and
   narrowed to one column, in a light and in a dark theme.
7. In the stand-in file of check 6, put `null` in place of
   `"着手予定の Issue 2 件"` (the quotes too) and press **Refresh**: the
   small line reads "#118 · loom-2" and ends there.
8. Set **makiba program** back to the real `makiba`. When a range is next
   proposed for you, its card's small line ends in makiba's words, in the
   language of the rest of the card.
9. Point **makiba program** at a stand-in file holding these two lines,
   which make range 118 of the Japanese recording one that makiba has not
   read yet, and press **Refresh**:

   ```
   #!/bin/sh
   sed -e '/"approve": {/,/^        },/c "approve": null,' -e 's/"read_id": 100629/"read_id": null/' /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-ja.json
   ```

   The small line of range 118's card reads
   "#118 · loom-2 · makiba が読み込み中のため、まだ承認できません", with no
   "Would start" and no button in the card. With the window wide (three
   columns) and narrowed to one column, in a light and in a dark theme, the
   whole line can be read: where it is too long it goes on to a second line.
10. In the stand-in file of check 9, put `-en.json` in place of `-ja.json`
    and press **Refresh**: the small line reads "#118 · loom-2 · makiba is
    still reading it, so it cannot be approved yet".
11. Point **makiba program** at a stand-in file holding these two lines, a
    range that makiba has read and that would start nothing, and press
    **Refresh**: the small line reads "#118 · loom-2 · Would start: 0" and
    **Approve exactly this** is in the card. Do not press **Send approval**.

    ```
    #!/bin/sh
    sed '/"would_start": \[/,/^          \]/c "would_start": []' /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-en.json
    ```
12. Set **makiba program** back to the real `makiba`. When a range is next
    proposed for you, press **Refresh** at once: until makiba has read it,
    its card's small line ends in the words of check 9 or 10, in the language
    of the rest of the card, with no button. After a later read the words
    are gone and the button is there. If makiba has already read the range
    when you look, the words are never seen.

# An answer card's recommendation, outcomes, background and why

Under its question, an answer card says what the secretary recommends and
what yes and what no lead to (the entry's `recommend`, `if_yes` and
`if_no`). Its background and why (`background`, `why`) are behind a
"Background and why ▾" control. A press of that control only opens or
closes it. When you answer, the confirmation also says what the answer you
are sending leads to. The labels are makiba's (`answers.card_words`); a
makiba that does not send them leaves them in English, with no mark.

The checks use a stand-in (stand-in.md says what one is), so nothing is
answered. In a WSL terminal, make the recording, with your own absolute
path in place of each `/abs/path`:

```
python3 - /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json /abs/path <<'EOF'
import json, sys
d = json.load(open(sys.argv[1]))
e = d["model"]["answers"]["entries"][0]
e.update({
    "recommend": "Stand-in recommendation.",
    "if_yes": "Stand-in: what yes leads to.",
    "if_no": "Stand-in: what no leads to.",
    "background": "Stand-in background.",
    "why": "Stand-in why.",
})
json.dump(d, open(sys.argv[2] + "/parts-en.json", "w"), ensure_ascii=False)
d["model"]["answers"]["card_words"] = {
    "recommend": "推奨: {text}",
    "if_yes": "「はい」なら: {text}",
    "if_no": "「いいえ」なら: {text}",
    "background": "背景: {text}",
    "why": "理由: {text}",
    "more": "背景と理由",
}
json.dump(d, open(sys.argv[2] + "/parts-ja.json", "w"), ensure_ascii=False)
EOF
```

Save this as `/abs/path/stand-in-parts` and make it executable
(`chmod +x /abs/path/stand-in-parts`):

```
#!/bin/sh
case "$1" in
  answer) sleep 5; exit 0 ;;
  *) if [ -e /abs/path/parts-ja ]; then cat /abs/path/parts-ja.json; else cat /abs/path/parts-en.json; fi ;;
esac
```

Start with `rm -f /abs/path/parts-ja`. Type the stand-in's absolute path
into **makiba program**, leave **prefix** empty, pick the **wsl** machine and
press **Refresh**.

1. Look at the answer card. Under its question are "Recommendation:
   Stand-in recommendation.", "If yes: Stand-in: what yes leads to." and
   "If no: Stand-in: what no leads to.", then a **Background and why ▾**
   control. "Stand-in background." and "Stand-in why." are not shown. Look in
   one column and in three columns, in a dark and in a light theme.
2. Click **Background and why ▾**. "Background: Stand-in background." and
   "Why: Stand-in why." appear under it. Click it again: they are gone.
   Nothing was answered and no line was sent.
3. Click **Answer yes**. The confirmation shows "If yes: Stand-in: what yes
   leads to." under the question, and not the "If no" line. Click
   **Cancel**, then **Answer no**: the confirmation shows the "If no" line
   instead. Click **Cancel**.
4. `touch /abs/path/parts-ja` and press **Refresh**. The labels read
   「推奨:」, 「「はい」なら:」, 「「いいえ」なら:」 and **背景と理由 ▾**, and no line
   starting "not in the model" or "not readable" is on the card. Then set
   **makiba program** back to the absolute path of `makiba` and remove the
   files made for these checks.

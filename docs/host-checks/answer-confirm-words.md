# The answer confirmation in the person's language

The confirmation of an answer is drawn from the words makiba's model sends
(`answers.confirm_words`, Issue #182). A makiba that does not send them
leaves it in English. What Send runs does not change.

Checks 1 to 4 use a stand-in (stand-in.md says what one is). In a WSL
terminal, make two recordings, with your own absolute path in place of each
`/abs/path`:

```
python3 - /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json /abs/path <<'EOF'
import json, sys
d = json.load(open(sys.argv[1]))
a = d["model"]["answers"]
a["entries"][0]["recommended_answer"] = "yes"
json.dump(d, open(sys.argv[2] + "/confirm-none.json", "w"), ensure_ascii=False)
a["confirm_words"] = {
    "line_yes": "判断待ち {id} に「はい」と回答",
    "line_no": "判断待ち {id} に「いいえ」と回答",
    "recommended_yes": "おすすめ: はい",
    "recommended_no": "おすすめ: いいえ",
    "note": "メモ（任意）",
    "note_sent": "一緒に送るメモ: {text}",
    "note_refused": "このメモは送れません。1 行で書き、先頭を「-」にしないでください。",
    "cancel": "キャンセル",
    "send_yes": "「はい」を送る",
    "send_no": "「いいえ」を送る",
}
json.dump(d, open(sys.argv[2] + "/confirm-ja.json", "w"), ensure_ascii=False)
EOF
```

Save this as `/abs/path/stand-in-confirm` and make it executable
(`chmod +x /abs/path/stand-in-confirm`):

```
#!/bin/sh
case "$1" in
  answer)
    { echo "$# arguments"; for a in "$@"; do printf '[%s]\n' "$a"; done; } >> /abs/path/confirm-args.txt
    exit 0 ;;
  *) if [ -e /abs/path/confirm-old ]; then cat /abs/path/confirm-none.json; else cat /abs/path/confirm-ja.json; fi ;;
esac
```

Type its absolute path into **makiba program**, leave **prefix** empty, pick
the **wsl** machine and press **Refresh**. The one answer card is "A question
· Stand-in title 2." (entry 307); its buttons read **Answer yes** and
**Answer no**, with a "not in the model" line for `card_yes` and `card_no`
under them, since these recordings send only the confirmation's words
(answer-card-words.md). "The log" is what `cat /abs/path/confirm-args.txt`
prints.
Start with `rm -f /abs/path/confirm-args.txt /abs/path/confirm-old`.

1. Click **Answer yes**. The confirmation reads, top to bottom: "判断待ち
   307 に「はい」と回答", "おすすめ: はい", "Stand-in question 5.", "メモ（任意）",
   the empty field, then **キャンセル** and **「はい」を送る**. No English line
   and no line starting "not in the model" or "not readable" is in it. Both
   buttons show their whole words on one line each. Look at this in one
   column and in three columns, in a dark and in a light theme. Click
   **キャンセル**: the confirmation closes and the log does not exist.
2. Click **Answer no**. It reads "判断待ち 307 に「いいえ」と回答", still
   "おすすめ: はい", and its send button **「いいえ」を送る**. Type `-a`: under
   the field, "このメモは送れません。1 行で書き、先頭を「-」にしないでください。",
   the whole sentence readable (wrapped if the column is narrow). Click
   **「いいえ」を送る**: the confirmation stays and the log does not exist.
3. Replace the field's text with `試し $& {id}`. Under the field: "一緒に送る
   メモ: 試し $& {id}", the text exactly as typed. Click **「いいえ」を送る**.
   The log reads "5 arguments", `[answer]`, `[307]`, `[no]`, `[--note]`,
   `[試し $& {id}]`.
4. A makiba that sends no words: `touch /abs/path/confirm-old`, press
   **Refresh**, click **Answer yes**. The confirmation is as before this
   change: "Answer entry 307: yes", "Recommended: yes", "Note (optional)",
   **Cancel**, **Send yes**, and no line starting "not in the model". Click
   **Cancel**, set **makiba program** back to the absolute path of `makiba`
   and remove the files made for these checks.

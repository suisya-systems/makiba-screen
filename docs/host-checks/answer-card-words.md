# An answer card's buttons and outcome in the person's language

An answer card's buttons, the line while the answer runs and the line saying
how it ended are drawn from the words makiba's model sends
(`answers.confirm_words`, Issue #184), as the confirmation is
(answer-confirm-words.md). A makiba that does not send them leaves them in
English. What a press runs does not change.

The checks use a stand-in (stand-in.md says what one is), so nothing is
answered. The Japanese below is the stand-in's own, not makiba's. In a WSL
terminal, make two recordings, with your own absolute path in place of each
`/abs/path`:

```
python3 - /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json /abs/path <<'EOF'
import json, sys
d = json.load(open(sys.argv[1]))
a = d["model"]["answers"]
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
json.dump(d, open(sys.argv[2] + "/card-ten.json", "w"), ensure_ascii=False)
a["confirm_words"].update({
    "card_yes": "「はい」と答える",
    "card_no": "「いいえ」と答える",
    "running": "判断待ち {id} の回答を送っています…",
    "ok_yes": "判断待ち {id} に「はい」と回答しました。",
    "ok_no": "判断待ち {id} に「いいえ」と回答しました。",
    "failed": "回答できませんでした: {text}",
})
json.dump(d, open(sys.argv[2] + "/card-ja.json", "w"), ensure_ascii=False)
EOF
```

Save this as `/abs/path/stand-in-card` and make it executable
(`chmod +x /abs/path/stand-in-card`):

```
#!/bin/sh
case "$1" in
  answer)
    sleep 5
    if [ -e /abs/path/card-fail ]; then echo 'stand-in: denied' >&2; exit 1; fi
    exit 0 ;;
  *) if [ -e /abs/path/card-old ]; then cat /abs/path/card-ten.json; else cat /abs/path/card-ja.json; fi ;;
esac
```

Start with `rm -f /abs/path/card-fail /abs/path/card-old`. Type the
stand-in's absolute path into **makiba program**, leave **prefix** empty, pick
the **wsl** machine and press **Refresh**.

1. Look at the answer card "A question · Stand-in title 2." (entry 307). Its
   buttons read **「はい」と答える** and **「いいえ」と答える**, each whole on one
   line, beside **Discuss it first** or its Japanese. No line starting "not in
   the model" or "not readable" is on the card. Look in one column and in
   three columns, in a dark and in a light theme.
2. Click **「はい」と答える**, then **「はい」を送る**. For about 5 seconds the
   card reads "判断待ち 307 の回答を送っています…" and has neither answer button.
   Then "判断待ち 307 に「はい」と回答しました。" is in the card and by the
   secretary's line (in three columns, at the foot of the centre).
3. `touch /abs/path/card-fail`. Click **「いいえ」と答える**, then **「いいえ」を送る**.
   After the running line, "回答できませんでした: stand-in: denied" is in the
   same two places, in the colour of a failure.
4. A makiba that sends only the confirmation's words: `touch
   /abs/path/card-old` and press **Refresh**. The buttons read **Answer yes**
   and **Answer no**, and under them are "not in the model:
   answers.confirm_words.card_yes" and the same for `card_no`. The failure
   line now reads "Answer failed: stand-in: denied", with "not in the model:
   answers.confirm_words.failed" under it. Then set **makiba program** back to
   the absolute path of `makiba` and remove the files made for these checks.

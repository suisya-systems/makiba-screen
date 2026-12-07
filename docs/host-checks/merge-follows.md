# What approving and refusing do

The confirmation of a pending merge says, in grey, what approving does and
what refusing does, each beside its label (Issue #168). The sentences are
makiba's (`merges[].card.if_yes_words` and `if_no_words`, makiba#1552), and
so are the labels (`merges_words.if_yes` and `if_no`, makiba#1602). A
sentence is shown only with its label. The merge card itself is as before.

Checks 1 to 5 use two written recordings. Make them from the top of the
repository (it writes `follows-en.json` and `follows-ja.json` into the folder
named at the end, which must exist):

```
python3 - /abs/path <<'EOF'
import json, sys
merges = json.load(open("tests/fixtures/model-merges-c51dc2f-en.json"))["model"]["merges"][:2]
for lang, tag, age, ask, gate, warn, reason, approve, typed, yl, nl, yes, no, words in (
    ("en", "Needs you", "3 min", "Merge #{}?", "CI passed at the head", "2 warnings",
     "The gate's full text", "Approve the merge", "Type {} to show its line.",
     "If you approve", "If you refuse", "The pull request goes into main. " * 4,
     "The pull request stays open.",
     ("Pull request", "Head", "Method", "Gate's verdict", "Warnings", "none", "Cancel", "Send approval")),
    ("ja", "判断待ち", "3 分前", "#{} をマージしますか?", "CI は先頭で成功", "警告 2 件",
     "ゲートの全文", "マージを承認する", "{} と入力すると、実行する行を表示します",
     "承認すると", "断ると", "プルリクエストは main に入ります。" * 4,
     "プルリクエストは開いたままです。",
     ("プルリクエスト", "先頭のコミット", "マージ方法", "ゲートの判定", "警告", "なし", "キャンセル", "承認を送る")),
):
    d = json.load(open(f"tests/fixtures/model-interface-2-rows-{lang}.json"))
    for e in merges:
        e["head"] = "0123456789abcdef0123456789abcdef01234567"
        e["row"].update(state_words=tag, age_words=age)
        e["approve"]["words"] = approve
        e["approve"]["confirm"]["type_words"] = typed.format(e["id"])
        e["card"] = {"title": None, "ask_words": ask.format(e["pr"]), "gate_words": gate,
                     "warnings_words": warn if e["warnings"] else None, "reason_words": reason,
                     "if_yes_words": yes.strip(), "if_no_words": no}
    d["model"]["merges"] = merges
    keys = ("pull_request", "head", "method", "verdict", "warnings", "no_warnings", "cancel", "send")
    d["model"]["merges_words"] = {**dict(zip(keys, words)), "if_yes": yl, "if_no": nl}
    json.dump(d, open(f"{sys.argv[1]}/follows-{lang}.json", "w"), ensure_ascii=False)
EOF
```

Then use the stand-in (stand-in.md) with `/abs/path/follows-en.json`. The
stand-in only prints the recording: never press **Send approval** in checks
1 to 5.

1. Press **Refresh** with the window wide (three columns). The two merge
   cards say nothing of "If you approve" or "If you refuse": each ends with
   its gate line, its fold buttons and **Approve the merge**, as before.
2. Click **Approve the merge** on the first card. Under the thin line, after
   the rows from Pull request to the fold buttons and before "Type 512 to
   show its line.", two rows read: "If you approve" at the left and beside
   it, in grey, "The pull request goes into main. …" (four sentences,
   wrapped and not cut); "If you refuse" and beside it, in grey, "The pull
   request stays open." The labels stand in the same column as Pull request
   and Method, each on one line. Click **Cancel**: both rows go. Do the same
   on the second card: the two rows stand under its approval text.
3. With the first card's confirmation open, narrow the window to one column
   and then as far as it goes: both sentences wrap inside the card and
   nothing is cut or squeezed. Switch herdr-app between a light and a dark
   theme: all four texts are readable in both. Click **Cancel**.
4. Point the stand-in at `/abs/path/follows-ja.json`, press **Refresh** and
   click **マージを承認する** on the first card: the rows read 承認すると and
   断ると, each on one line, with the Japanese sentences beside them. Look
   also with the window narrow. Click **キャンセル**.
5. A change closes the confirmation: open the first card's confirmation
   again. In a shell, change one sentence of the recording:
   `sed -i 's/開いたままです/閉じられます/g' /abs/path/follows-ja.json`.
   Press **Refresh**: the confirmation is closed. Open it again: 断ると reads
   the new sentence. Click **キャンセル**.
6. With the real `makiba` program, one that holds makiba#1552 and
   makiba#1602, when a merge entry waits for you (until then this check
   waits): press **Refresh**, open the entry's confirmation and read the two
   rows. They say, in your language, what approving and what refusing that
   entry do. No line begins with "not readable:" or "not in the model:".
   Click **Cancel** unless you mean to approve it. With a makiba that holds
   makiba#1552 but not makiba#1602, neither row is there and the
   confirmation reads as before.

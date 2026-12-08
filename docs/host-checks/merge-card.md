# The merge card in plain words

A pending merge whose entry carries makiba's plain words (Issue #123,
`merges[].card`, makiba#1469): the card's first line asks for the merge and
names the pull request's title; the gate is one line; the warnings are a
count and the gate's raw text a name, each opened and folded by a press; the
confirmation says each thing once. An older makiba sends no such words, and
its cards are drawn as merges.md and merge-approve.md say.

No recording of a makiba with makiba#1469 exists yet, so checks 1 to 7 use
two written ones. Make them from the top of the repository (it writes
`card-en.json` and `card-ja.json` into the folder named at the end, which
must exist):

```
python3 - /abs/path <<'EOF'
import json, sys
merges = json.load(open("tests/fixtures/model-merges-c51dc2f-en.json"))["model"]["merges"][:2]
for lang, tag, ages, ask, long, gate, warn, reason, approve, typed in (
    ("en", "Needs you", ("3 min", "2 min"), "Merge #{}?", "A long title " * 12,
     "CI failed at the test commit, passed at the head · review passed: 0 blockers, 1 major, 2 minors",
     "2 warnings", "The gate's full text", "Approve the merge", "Type {} to show its line."),
    ("ja", "判断待ち", ("3 分前", "2 分前"), "#{} をマージしますか?", "とても長い題名" * 20,
     "CI はテストのコミットで失敗、先頭で成功 · レビュー通過: ブロッカー 0、メジャー 1、マイナー 2",
     "警告 2 件", "ゲートの全文", "マージを承認する", "{} と入力すると、実行する行を表示します"),
):
    d = json.load(open(f"tests/fixtures/model-interface-2-rows-{lang}.json"))
    for e, age, title in zip(merges, ages, (long.strip(), None)):
        e["head"] = "0123456789abcdef0123456789abcdef01234567"
        e["row"].update(state_words=tag, age_words=age)
        e["approve"]["words"] = approve
        e["approve"]["confirm"]["type_words"] = typed.format(e["id"])
        e["card"] = {"title": title, "ask_words": ask.format(e["pr"]), "gate_words": gate,
                     "warnings_words": warn if e["warnings"] else None, "reason_words": reason}
    d["model"]["merges"] = merges
    json.dump(d, open(f"{sys.argv[1]}/card-{lang}.json", "w"))
EOF
```

Then use the stand-in (stand-in.md) with `/abs/path/card-en.json`; for check
6, also with `/abs/path/card-ja.json`. The stand-in only prints the
recording: never press **Send approval** in checks 1 to 7.

For check 9, also make `labels-ja.json` from `card-ja.json`: the same, with
the confirmation's labels that makiba sends as `merges_words` (makiba#1508):

```
python3 - /abs/path <<'EOF'
import json, sys
d = json.load(open(f"{sys.argv[1]}/card-ja.json"))
d["model"]["merges_words"] = {
    "pull_request": "プルリクエスト", "head": "先頭のコミット", "method": "マージ方法",
    "verdict": "ゲートの判定", "warnings": "警告", "no_warnings": "なし",
    "cancel": "キャンセル", "send": "承認を送る"}
json.dump(d, open(f"{sys.argv[1]}/labels-ja.json", "w"))
EOF
```

For check 10, also make `lines-ja.json` and `lines-bad-ja.json` from
`card-ja.json`: the first card's warnings in Japanese, as makiba sends them
in `warning_lines` (makiba#1603), and one line short of them:

```
python3 - /abs/path <<'EOF'
import json, sys
lines = ["一つ目の警告の文です。" * 6, "二つ目の警告の文です。"]
for name, sent in (("lines-ja", lines), ("lines-bad-ja", lines[:1])):
    d = json.load(open(f"{sys.argv[1]}/card-ja.json"))
    d["model"]["merges"][0]["warning_lines"] = sent
    json.dump(d, open(f"{sys.argv[1]}/{name}.json", "w"))
EOF
```

1. Press **Refresh** with the window wide (three columns). In the centre,
   after the answer card, the first merge card reads, from the top: the
   "Needs you" tag and "3 min"; in bold "Merge #1217? A long title A long
   title …", wrapped and not cut; "loom-3 · t3"; "example-org/loom-3#1217 ·
   squash"; the gate line "CI failed at the test commit, passed at the head
   · …"; then a red ▲ with **2 warnings** beside it, and **The gate's full
   text**, both with a faint grey outline; and at the foot, at the right, a
   filled **Approve the merge**. "Text 21", "Text 22" and "Text 23" are not
   in the card. The second card begins "Merge #1219?" under its tag and has
   no warnings button.
2. On the first card click **2 warnings**: "Text 22" and "Text 23" appear in
   red. Click **The gate's full text**: "Gate: Text 21" appears in grey.
   Click each again: its text goes. The second card did not change.
3. With both folded, click **Approve the merge** on the first card. The card
   keeps its tag, its bold title and "loom-3 · t3"; under a thin line come
   Pull request, Head ("0123456789ab", twelve characters), Method and Gate's
   verdict (the gate line), then Warnings with ▲ **2 warnings**, **The gate's
   full text**, "Type 512 to show its line.", the field, and **Cancel** and
   **Send approval** at the right. Nothing is said twice, and both folds are
   folded. Type `512`: `makiba merge approve 512 --yes` appears under the
   field. Click **Cancel**.
4. Click **2 warnings** on the card, then **Approve the merge**: "Text 22"
   and "Text 23" are still open in the confirmation. Fold them there and
   click **Cancel**: they are folded on the card too.
5. The number's field: click **Approve the merge** again. The field is a box
   whose border is plainly visible, bold while the keyboard is in it; press
   **Tab** and it is thin and grey. Switch herdr-app between a light and a
   dark theme: the border shows in both, with the keyboard in it and without.
   Click **Cancel**.
6. A long title at one column: narrow the window to one column and then as
   far as it goes, with `card-en.json` and then (press **Refresh**)
   `card-ja.json`. The long title and the gate line wrap inside the card and
   nothing is cut or squeezed, also with the confirmation open. In Japanese
   the first card begins "#1217 をマージしますか?" and its buttons read
   警告 2 件, ゲートの全文 and マージを承認する; the confirmation's own labels
   stay in English.
7. Point the stand-in at the merges model of merges.md and press
   **Refresh**: the cards read as merges.md, check 1, says.
8. One real merge in Japanese, for when a makiba with makiba#1469 runs, set
   to Japanese, and a merge entry waits for you (`makiba pending` lists it;
   until then this check waits): with the real `makiba` program press
   **Refresh**. The card's first line asks in Japanese for that pull
   request's merge, with its title; the gate line and the card's buttons are
   in Japanese. Open both folds and the confirmation, and compare the head's
   first twelve characters, the method, each warning and the gate's text with
   what `makiba merge approve <id>` prints in your login shell (answer `n`
   there). No line begins with "not readable:" or "not in the model:". To
   approve it, type its number and click **Send approval**, as in
   merge-approve.md, check 12.
9. The confirmation's labels in Japanese (Issue #152). This uses the
   `labels-ja.json` made at the top of this file.
   Point the stand-in at `/abs/path/labels-ja.json`, press **Refresh** with
   the window wide (three columns), and click **マージを承認する** on the first
   merge card. Under the thin line the labels at the left read, from the
   top, プルリクエスト, 先頭のコミット, マージ方法, ゲートの判定 and 警告, each on
   one line and clear of the text at its right; the buttons at the foot read
   **キャンセル** (outlined) and **承認を送る** (filled). Click **キャンセル**:
   the confirmation closes. Click **マージを承認する** on the second merge
   card: beside 警告 it reads なし. Click **キャンセル**. Never press
   **承認を送る**. Look at the first card's confirmation also with the window
   narrow (one column), and in a light and a dark theme. Then point the
   stand-in at `/abs/path/card-ja.json` (no `merges_words`), press
   **Refresh** and open the first card's confirmation: the labels are in
   English, as in check 6, and no line begins with "not in the model:" or
   "not readable:".
10. The warnings in your language (Issue #177). This uses `lines-ja.json`
    and `lines-bad-ja.json` made at the top of this file. Never press
    **Send approval**. Point the stand-in at `/abs/path/lines-ja.json` and
    press **Refresh**. On the first merge card click **警告 2 件**: the two
    Japanese sentences appear in red, the long one wrapped inside the card,
    and "Text 22" and "Text 23" are not there. Click **ゲートの全文**: "Gate:
    Text 21", then "Text 22" and "Text 23", appear in grey. Click
    **マージを承認する**: in the confirmation the same texts are still open
    under the same two buttons, each once. Fold both there and open each
    again, with the window wide and narrow (one column), in a light and a
    dark theme: nothing is cut. Click **Cancel**. Then point the stand-in at
    `/abs/path/lines-bad-ja.json` and press **Refresh**: the first card holds
    the red line "not readable: merges[0].warning_lines", **警告 2 件** opens
    "Text 22" and "Text 23" in red, and **マージを承認する** is still there.
11. A real merge's warnings, for when a makiba with makiba#1603 runs, set to
    Japanese, and a merge entry with warnings waits for you (until then this
    check waits): with the real `makiba` program press **Refresh**. Click the
    card's warnings button: each warning reads in Japanese, as many as the
    button counts. Click the button of the gate's full text: under the gate's
    text the same warnings read in English, as `makiba merge approve <id>`
    prints them in your login shell (answer `n` there). No line begins with
    "not readable:" or "not in the model:". Do not send the approval for this
    check.

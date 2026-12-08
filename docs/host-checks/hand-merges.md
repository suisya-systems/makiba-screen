# A pull request to merge by hand

A pull request the person has to merge on GitHub (Issue #129): each one
makiba lists has a card of its own, after the answer cards. Its first line
has the filled yellow-green tag and the age; under it, in bold, "Please
merge by hand on GitHub: OWNER/NAME#N title" (in Japanese
"GitHub で手動マージしてください: …"), why makiba cannot merge it, then, in
grey, what follows; at its foot, at the right, **Open on GitHub**. The button
only opens the pull request's page; it runs no makiba command. The card leaves
by itself after the merge.

What follows (Issue #173) is what merging does and, on the line under it, what
not merging does, both in makiba's words (`hand_merges[].if_yes_words` and
`if_no_words`, makiba#1552), with no label. Where makiba sends no first
sentence, the screen's own stands in its place: "Once merged, work goes on by
itself." (マージすれば自動で次に進みます).

For checks 1 to 5, first make two recordings, from the top of the
repository (it writes `hand-en.json` and `hand-ja.json` into the folder
named at the end, which must exist):

```
python3 - /abs/path <<'EOF'
import json, sys
for lang, tag, age, why, told in (
    ("en", "Needs you", "12 min", "It edits existing tests.", "One review finding is left."),
    ("ja", "判断待ち", "12 分前", "既存のテストを変更しています。", "レビューの指摘が 1 件残っています。"),
):
    d = json.load(open(f"tests/fixtures/model-interface-2-rows-{lang}.json"))
    row = {"title": "Row", "detail": None, "state": "needs_you", "state_words": tag, "age_words": age, "bar": None}
    base = {"row": row, "project": None, "repo": "example-org/loom", "link": None}
    d["model"]["hand_merges"] = [
        {**base, "id": 701, "pr": 1205, "title": "Title 3", "cause": "tests_edited", "reason": why},
        {**base, "id": 702, "pr": 1211, "title": "A long title " * 12, "cause": "told", "reason": told},
    ]
    json.dump(d, open(f"{sys.argv[1]}/hand-{lang}.json", "w"))
EOF
```

Then use the stand-in (stand-in.md) with `/abs/path/hand-en.json`; for
check 4, with `/abs/path/hand-ja.json`. The pages of `example-org` do not
exist, so the browser shows GitHub's "not found" page, which is enough to
see what was opened.

For checks 7 to 9, make two more recordings the same way (`follow-en.json` and
`follow-ja.json`). Their sentences are written here, not makiba's:

```
python3 - /abs/path <<'EOF'
import json, sys
for lang, tag, why, yes, no in (
    ("en", "Needs you", "It edits existing tests.", "Written: what merging does.", "Written: what not merging does."),
    ("ja", "判断待ち", "既存のテストを変更しています。", "仮の文：マージするとどうなるか。", "仮の文：マージしないとどうなるか。"),
):
    d = json.load(open(f"tests/fixtures/model-interface-2-rows-{lang}.json"))
    row = {"title": "Row", "detail": None, "state": "needs_you", "state_words": tag, "age_words": None, "bar": None}
    base = {"row": row, "project": None, "repo": "example-org/loom", "link": None, "title": None, "cause": "told", "reason": why}
    d["model"]["hand_merges"] = [
        {**base, "id": 701, "pr": 1205, "if_yes_words": yes, "if_no_words": no},
        {**base, "id": 702, "pr": 1211, "if_no_words": (no + " ") * 6},
        {**base, "id": 703, "pr": 1212, "if_yes_words": 5, "if_no_words": no},
    ]
    json.dump(d, open(f"{sys.argv[1]}/follow-{lang}.json", "w"))
EOF
```

1. Press **Refresh** with the window wide (three columns). In the centre,
   under the one answer card and above the ranges, two cards read "Please
   merge by hand on GitHub: example-org/loom#1205 Title 3" and "Please
   merge by hand on GitHub: example-org/loom#1211 A long title …", the
   second wrapped and not cut. The first has "It edits existing tests." and the second "One
   review finding is left."; under each, in grey, "Once merged, work goes
   on by itself." Neither has Answer yes, Answer no or Discuss it first.
2. Click **Open on GitHub** on the first card: the system browser opens
   `https://github.com/example-org/loom/pull/1205` and nothing else. The
   screen does not change. Press **Tab** until the bold border is on the
   second card's **Open on GitHub** and press **Enter**:
   `https://github.com/example-org/loom/pull/1211` opens.
3. Narrow the window to one column: the same two cards stand under the
   answer card. Switch herdr-app between a light and a dark theme: every
   line is readable, and the tag is yellow-green with black letters in both.
4. With the Japanese recording, press **Refresh**: the titles begin
   with "GitHub で手動マージしてください: " and the last lines read
   マージすれば自動で次に進みます. The button stays in English.
5. Point the stand-in at `tests/fixtures/model-interface-2-rows-en.json`
   and press **Refresh**: both cards are gone.
6. With the real `makiba` program (one that sends `hand_merges`,
   makiba#1447), when a pull request needs your merge: its card is there
   after **Refresh** (or within 90 seconds), and **Open on GitHub** opens
   that pull request. Merge it there: the card goes by itself once makiba
   has seen the merge.
7. With the stand-in at `/abs/path/follow-en.json`, press **Refresh**. On the
   card of #1205, under "It edits existing tests.", two grey lines read
   "Written: what merging does." and "Written: what not merging does.", each
   on its own line, and "Once merged, work goes on by itself." is not on that
   card. On #1211 the screen's sentence stands first and the long second
   sentence under it, wrapped and not cut. On #1212 the screen's sentence,
   then "Written: what not merging does.", then in red
   `not readable: hand_merges[2].if_yes_words`.
8. Switch herdr-app between a light and a dark theme and narrow the window to
   one column: the two sentences are the same grey, readable in both themes,
   and read as two sentences.
9. With `/abs/path/follow-ja.json`, press **Refresh**: #1205 reads
   "仮の文：マージするとどうなるか。" and "仮の文：マージしないとどうなるか。",
   and on #1211 and #1212 the first sentence is マージすれば自動で次に進みます.
10. With the real `makiba` program (one with makiba#1552 and makiba#1605), when
    a pull request needs your merge: its card says in grey what merging does
    and, under it, "If you do not want this change in, tell the secretary."
    (この変更を取り込まない場合は、窓口に伝えてください。), both in the
    screen's language and with no red `not readable` line.

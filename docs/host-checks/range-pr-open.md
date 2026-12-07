# Opening a range task's pull request

An open task on the range card opens its pull request's page (Issue #122):
each open task whose task has a pull request in the model has a button
**Open on GitHub** at the right end of its first line, the one of pr-open.md. Its press opens the
page in the system browser; it runs no makiba command and sends nothing.

For checks 1 to 4, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-rows-en.json` (the pages do not exist on
GitHub, so the browser shows GitHub's "not found" page; its address is what
to look at). For check 4, first make, from the top of the repository, a copy
in which one pull request's repo cannot be used:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));m=d.get('model') or d;[r.update(repo='a/b/c') for r in m['pull_requests'] if r['pr']==77];json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-interface-2-rows-en.json /abs/path/range-pr-bad.json
```

and a second stand-in that prints `/abs/path/range-pr-bad.json`. Check 5
uses the real `makiba` program.

1. Narrow window (one column). Press **Refresh**. In the ranges part, the
   card of Range 90 is open: its three tasks (loom#69, loom#70, loom#68)
   have no **Open on GitHub**. Press the line **Range 88** below it. Its card
   shows two tasks, Title 16 (loom#66) and Title 17 (loom#48), each with
   **Open on GitHub** at the right end of its first line. Click the one on Title 16: the browser
   opens `https://github.com/example-org/loom/pull/77`, once. The screen does
   not change and shows no sent or failed line.
2. Still on Range 88's card, press **merged · 3**: its three Issues appear
   and none of them has the button. Press it again to fold them.
3. Widen the window to three columns (about 1440 px); Range 88's card stays
   in the centre (if not, press Range 88 in the sidebar). Click an empty
   part of the screen, then press **Tab** until the bold border is on **Open
   on GitHub** of Title 17 and press **Enter**: the browser opens
   `https://github.com/example-org/loom/pull/76`. Press **Space**: the same
   page opens once more.
4. With the stand-in that prints `range-pr-bad.json`, press **Refresh**, then
   **Range 88**. Title 16 has no button, and under it a line in the blocked
   colour reads `Not opened: repo is not OWNER/NAME · "a/b/c"`. Title 17
   still has its button, which opens pull/76.
5. With the real `makiba` program, press a range with a task in review: its
   **Open on GitHub** opens that task's own pull request (compare with the
   pull requests part). A task that has no pull request yet has no button.

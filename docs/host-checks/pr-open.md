# Opening a pull request's page

Opening a pull request's page from its row (Issue #109): each row of the
pull requests part has a button **Open on GitHub**. Its press hands
`https://github.com/<repo>/pull/<pr>`, built only from the row's `repo`
and `pr`, to whatever the system opens URLs with (gpui-kit's `open_url`).
It runs no makiba command and sends nothing. A row whose `repo` is not
exactly `OWNER/NAME` or whose `pr` is not a positive whole number has no
button, and under it a line in the blocked colour says why ("Not opened:
…"); nothing is opened for it.

For checks 1 to 4, use the stand-in (stand-in.md) with
`tests/fixtures/model-pull-requests-words-en.json` (four pull requests:
loom#1205, loom#1183, loom-screen#37, loom-screen#39 of `example-org`;
these pages do not exist on GitHub, so the browser shows GitHub's
"not found" page, which is enough to see what was opened). For check 3,
first make, from the top of the repository, a copy whose first row has a
malformed repo:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['pull_requests'][0]['repo']='a/b/c';json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-pull-requests-words-en.json /abs/path/pr-bad.json
```

and a second stand-in that prints `/abs/path/pr-bad.json`. Check 5 uses
the real `makiba` program. In columns, press the pull requests entry among
the sidebar's views to show the part in the centre.

1. With the stand-in, press Refresh, with the window narrow (one column).
   Each of the four pull request rows has **Open on GitHub** at the right end of its first line.
   Click the one on loom#1205: the system browser opens
   `https://github.com/example-org/loom/pull/1205`, and nothing else
   opens. The screen does not change and shows no sent or failed line.
2. Widen the window to three columns (about 1440 px) and show the pull
   requests view. Press **Tab** until the bold border is on **Open on
   GitHub** of loom-screen#37 and press **Enter**: the browser opens
   `https://github.com/example-org/loom-screen/pull/37`. Press **Space**
   on the same button: it opens once more, the same page.
3. With the stand-in that prints `pr-bad.json`, press Refresh. loom#1205's
   row has no **Open on GitHub**; under it a line in the blocked colour
   reads `Not opened: repo is not OWNER/NAME · "a/b/c"`. The other three
   rows still have the button, and each opens its own page.
4. Wait half a minute with the screen open (the model is re-read every
   15 s): no page opens by itself.
5. With the real `makiba` program, on a real pull request row (one makiba
   lists in the pull requests part), click **Open on GitHub**: the system
   browser opens that pull request's page on GitHub, the one whose number
   and repository the row's ref names.

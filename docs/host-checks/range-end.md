# Turning down a proposed range

A proposed range can be turned down from its card (Issue #213): left of
**Approve exactly this**, **Turn it down** (見送る) opens a confirmation in the
card, and only its **Turn down now** (今すぐ見送る) runs anything.

For checks 1 to 4, use a stand-in (stand-in.md). Make it an executable file
`/abs/path/stand-in-end`, holding

```
#!/bin/sh
case "$1 $2" in
  "range end") echo "$*" >> /abs/path/end-runs; exit 0 ;;
  *) if [ -e /abs/path/end-runs ]; then cat /abs/path/range-ended.json; else cat /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-en.json; fi ;;
esac
```

and make `range-ended.json` once, from the top of this repository:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));g=[r for r in d['model']['ranges'] if r['id']==118][0];g.update(status='ended',approve=None,proposal=None);json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-range-approve-eaa95bb-en.json /abs/path/range-ended.json
```

Type the stand-in's absolute path into **makiba program**, leave **prefix**
empty and pick the **wsl** machine. Remove `/abs/path/end-runs` before each
check.

1. Press **Refresh**. Range 118's card has **Turn it down** at its foot, left
   of **Approve exactly this**. Press it: under a thin line, "Turn down range
   118", "The proposal ends and stops waiting for you.", the command in
   monospace (`makiba range end 118 --reason
   turned-down-by-the-person-on-the-screen --if-proposed`), then **Cancel** and **Turn down
   now**. `/abs/path/end-runs` does not exist. Press **Cancel**: the
   confirmation closes and nothing ran.
2. In the confirmation, with the window wide (three columns) and narrowed to
   one column, in a light and in a dark theme: the whole command can be read,
   the long reason included, and nothing is cut at the card's right edge.
3. Press **Turn it down**, then **Turn down now**. The card is gone, "Turned
   down range 118." stands at the top of the ranges part and in the foot, and
   `/abs/path/end-runs` holds one line,
   `range end 118 --reason turned-down-by-the-person-on-the-screen
   --if-proposed`.
4. With the keys only: **Tab** to **Turn it down**, **Enter**, then **Enter**
   again: the confirmation closes (the cursor was on **Cancel**) and nothing
   ran.
5. With the real `makiba` program on the **wsl** machine, on a proposed range
   you do not want (this ends it): press **Turn it down**, then **Turn down
   now**. Within a few seconds its card is gone and "Turned down range N."
   stands in the foot.
   This needs a makiba whose `range end` has `--if-proposed`; an older one
   rejects the flag and ends nothing.
   If a line "Could not turn it down: " stands instead, nothing ended: report
   it, and end the range in your login shell if you still mean to.

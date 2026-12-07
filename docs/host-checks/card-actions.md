# The cards' buttons

Every button by one rule (Issue #126): filled with ink for the act the
screen recommends, at most one in a card; an ink outline for a card's other
acts; a faint grey outline for what only changes what the screen shows.
All are rectangles with rounded corners; the round shape is the state
labels' alone. What each button does is in its own part's file.

For checks 1 to 5, first make a recording, from the top of the repository:

```
python3 - /abs/path/actions.json <<'EOF'
import json, sys
load = lambda n: json.load(open(f"tests/fixtures/{n}.json"))
d = load("model-interface-2-rows-en")
m = d["model"]
for e in m["answers"]["entries"]:
    e["lines"] = {a: f"makiba answer {e['id']} {a}" for a in ("yes", "no")}
m["band"] = load("model-interface-2-org-fault")["model"]["band"]
m["merges"] = load("model-merges-c51dc2f-en")["model"]["merges"][:2]
row = {"title": "Row", "detail": None, "state": "needs_you", "state_words": "Needs you", "age_words": "12 min", "bar": None}
m["hand_merges"] = [{"row": row, "id": 701, "project": None, "repo": "example-org/loom", "pr": 1205, "title": "A long title " * 8, "link": None, "cause": "tests_edited", "reason": "It edits existing tests."}]
m["ranges"] += [g for g in load("model-range-approve-eaa95bb-en")["model"]["ranges"] if g["id"] == 118]
m["others"], m["others_more"] = [118, 91, 87], 2
g = next(g for g in m["ranges"] if g["id"] == 90)
g["active"][0]["task_id"] = g["items"][0]["task_id"] = "t2"
json.dump(d, open(sys.argv[1], "w"))
EOF
```

Then use the stand-in (stand-in.md) with `/abs/path/actions.json`. Check 6
uses the real `makiba` program. In checks 1 to 5, press only the buttons
they say to press.

1. Press **Refresh** with the window about 1440 px wide (three columns). In
   the right-hand column, each Issue to start has its grey "Not started"
   label and, at the right end of the same line, **Ask to start** with an
   ink outline; the title stands under them across the whole card. The
   button's letters are as large as the text around it, and it is about as
   tall as the label.
2. In the centre, the question's card has **Discuss it first**, **Answer
   yes** and **Answer no** at its foot, at the right, all outlined. The card
   to merge by hand has a filled **Open on GitHub** at its foot, at the
   right, and each merge card and the card of range 118 a filled **Approve
   exactly this**. Press **Range 90** in the sidebar: its first task has an
   outlined **Open on GitHub** at the right end of its label's line, and
   **Ask to change it** comes last, at the right, after the folded groups.
   **Refresh** and the folded groups have a faint grey outline. Every button
   has the same slightly rounded corners, and only labels are round.
3. Click **Answer yes** in the question's card: **Answer yes** and **Answer
   no** go, and under **Discuss it first** the confirmation opens, with an
   outlined **Cancel** and a filled **Send yes** at the right. Click
   **Cancel**. Click **Restart** in the red band on top: **Cancel** is
   outlined and **Restart now** is filled, at the right. Click **Cancel**.
   In both, the text and the buttons stand clearly apart; nothing touches.
4. Click an empty part of the screen and press **Tab** a few times: the
   border of the button the keys are on is thick and green, on outlined and
   faint buttons alike; on a filled one it is yellow-green.
5. Narrow the window step by step to one column and then as far as it goes:
   no button is cut or squeezed. A button that no longer fits beside its
   label goes to a line of its own, still at the right. Switch herdr-app
   between a light and a dark theme: every button is readable in both.
6. With the real `makiba` program, press **Refresh**: the cards' buttons
   look as in checks 1 and 2, and the ones you use do what they did before.

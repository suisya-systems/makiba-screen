# The Issue on a card

An answer card and a merge card name the Issue their task works on, in one
small line under the detail line: `Issue OWNER/NAME#N · title` (Issue
#117). The title is left out where the card's bold line already says it, and
where makiba shows the title in your language and keeps the English one as
`original`. The word `Issue` is the same in English and in Japanese. The
line presses nothing.

For checks 1 and 2, use the real `makiba` program while a task that works
on an Issue waits for your answer. For checks 3 to 5, use the stand-in
(stand-in.md) with a file made this way, from the top of this repository in
a WSL terminal:

```
node -e '
const fs = require("fs");
const read = (n) => JSON.parse(fs.readFileSync("tests/fixtures/" + n + ".json"));
const d = read("model-interface-2-rows-ja");
const m = read("model-merges-c51dc2f-en").model.merges[0];
const a = d.model.answers.entries[0];
m.project = a.project;
d.model.merges = [m];
a.issue = { repo: "example-org/loom", number: 117, title: "カードに、その質問がどの Issue のものかを長い題名のまま表示して、折り返しを確かめる" };
m.issue = { repo: "example-org/loom", number: "118", title: "Title" };
console.log(JSON.stringify(d));
' > "$HOME/card-issue.json"
```

and a stand-in program that holds `cat <path>`, where `<path>` is what
`ls "$HOME/card-issue.json"` prints.

1. Press **Refresh** with the window wide (1440 px or more). The answer
   card shows, under its detail line, `Issue OWNER/NAME#N` with the number
   of the Issue the question is about, followed by ` · ` and the Issue's
   title only when the bold line above does not already say it.
2. Narrow the window to one column (below 1024 px). The same line is on
   the card, whole.
3. With the stand-in, press **Refresh** with the window wide: the answer
   card reads `Issue example-org/loom#117 · カードに…確かめる`, wrapped
   inside the card, nothing cut or past its edge. The merge card shows no
   Issue line, and in the failure colour
   `not readable: merges[0].issue.number`.
4. Narrow the window to one column: the long line of check 3 wraps inside
   the card, and the answer card's buttons are still under its question.
5. In the command above, write `number: 118` in place of `number: "118"`,
   run it again and press **Refresh**: the merge card reads
   `Issue example-org/loom#118 · Title` and no mark. Press its **Approve
   exactly this**: the confirmation opens and the Issue line stays on the
   card. Press its cancel button.

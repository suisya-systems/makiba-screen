# While Restart runs

While Restart runs, no answer and no approval is offered or run (Issue
#180). **These checks use a stand-in program only: they restart nothing and
send no real answer or approval.** Do not run them with the **makiba
program** field naming the real `makiba`.

Make the stand-in once, in a WSL terminal, from the top of this repository.
Its model holds the fault Restart stands beside, one answer card, one
pending merge, one proposed range, a registration and an update:

```
mkdir -p "$HOME/restart-stand-in"
node -e '
const fs = require("fs");
const read = (f) => JSON.parse(fs.readFileSync(`tests/fixtures/${f}.json`, "utf8"));
const d = read("model-update-ja");
const m = d.model;
m.band = read("model-interface-2-org-fault").model.band;
m.answers = read("model-interface-2-answers-ranges").model.answers;
m.answers.entries = m.answers.entries.slice(0, 1);
m.merges = read("model-merges-c51dc2f-en").model.merges.slice(0, 1);
m.ranges = read("model-range-approve-eaa95bb-ja").model.ranges;
m.setups = read("model-setups-ja").model.setups;
fs.writeFileSync(`${process.argv[1]}/model.json`, JSON.stringify(d));
' "$HOME/restart-stand-in"
cat > "$HOME/restart-stand-in/makiba" <<'END'
#!/bin/sh
dir=$(dirname "$0")
case "$1 $2" in
  "screen model") cat "$dir/model.json" ;;
  "screen confirm")
    if [ -f "$dir/slow-check" ]; then sleep 20; fi
    case "$6" in
      118) echo '{"interface":2,"line":"makiba range approve 118 --read 100629 --mode acceptance"}' ;;
      512) echo '{"interface":2,"line":"makiba merge approve 512"}' ;;
      *) echo '{"interface":2,"line":null}' ;;
    esac ;;
  "restart ") echo "$*" >> "$dir/runs"; sleep 40 ;;
  *) echo "$*" >> "$dir/runs" ;;
esac
END
chmod +x "$HOME/restart-stand-in/makiba"
echo "$HOME/restart-stand-in/makiba"
```

Type the path the last line prints into **makiba program**, leave **prefix**
empty, pick the **wsl** machine and press **Refresh**. What the stand-in was
asked to run is listed in `~/restart-stand-in/runs`.

1. Before pressing anything: the answer card has **Answer yes** and **Answer
   no** (only those the model offers), the merge card and the proposed
   range's card have their approve buttons, the registration has its approve
   button and the band has **Restart** and the update button. Click
   **Restart**, then **Restart now**. For about 40 s "Restarting makibad…"
   stands under the hint and none of those buttons is drawn; the merge card
   still reads its approve words, as plain quiet text. **Discuss it first**
   is still there. Press **Refresh** meanwhile: the buttons stay away. When
   the run ends they are all back, and `runs` holds one line, `restart`.
2. Click **Answer yes** on the answer card and type a note in its field,
   then click **Restart** and **Restart now**: the answer's confirmation
   closes at once. Press **Tab**: the bold border moves over the screen's
   controls (the keys are not left in the gone field). When the run ends,
   **Answer yes** is back and its confirmation is not open; `runs` gained
   one line, `restart`, and no `answer` line.
3. Click **Restart** first, then open the proposed range's confirmation and
   type `118`, then click **Restart now**: the confirmation closes and no
   field is left. Do the same with the merge card and `512`. Each time
   `runs` gains only `restart`.
4. `touch ~/restart-stand-in/slow-check`. Click **Restart**, open the
   range's confirmation, type `118` and click its send, then at once click
   **Restart now**. After about 20 s the check ends while Restart still
   runs: the confirmation comes back, and `runs` has no `range approve`
   line. Clicking its send now does nothing. After the run ends nothing runs
   by itself. Click **Cancel**. Do the same once with the merge and `512`
   (no `merge approve` line). Then `rm ~/restart-stand-in/slow-check`.

What no check here shows: a real restart with a real answer or approval
waiting, and an answer or approval that was already running when "Restart
now" was pressed (it goes on; the screen does not hold Restart back for it).
Afterwards, set **makiba program** back to the real `makiba`.

# Starting a paused range again

The control on the answer card of a paused range (Issue #183). **These checks
use a stand-in program only: they resume nothing.** Do not press the send
(**着手を再開する** in the confirmation) while the **makiba program** field
names the real `makiba`.

Make the stand-in's files once, in a WSL terminal, from the top of this
repository. They are the recorded Japanese model with one answer card that
offers it (`offer.json`), the same card without what a resume replaces
(`plain.json`) and the model after the resume (`after.json`):

```
mkdir -p "$HOME/resume-stand-in"
node -e '
const fs = require("fs");
const out = process.argv[1];
const write = (name, change) => {
  const d = JSON.parse(fs.readFileSync("reference/makiba/model-ja.json", "utf8"));
  const e = d.model.answers.entries[0];
  d.model.answers.entries = [e];
  Object.assign(e, { id: 307, range_id: 68, lines: { yes: "makiba answer 307 yes", no: "makiba answer 307 no" } });
  e.resume = { words: "着手を再開する", line: null, confirm: { act: "resume", id: "68", type_words: "68 と入力すると、実行する行を表示します。" }, replaces_words: ["（確認用の文）再開で置き換わるものはここに出ます。"] };
  change(d.model, e);
  fs.writeFileSync(`${out}/${name}`, JSON.stringify(d));
};
write("offer.json", () => {});
write("plain.json", (m, e) => { delete e.resume.replaces_words; });
write("after.json", (m) => { m.answers.entries = []; });
' "$HOME/resume-stand-in"
cat > "$HOME/resume-stand-in/makiba" <<'END'
#!/bin/sh
dir=$(dirname "$0")
case "$1 $2" in
  "screen model") cat "$dir/model.json" ;;
  "screen confirm")
    if [ "$6" = 68 ]; then echo '{"interface":2,"line":"makiba range resume 68"}'
    else echo '{"interface":2,"line":null}'; fi ;;
  "range resume")
    echo "$*" >> "$dir/runs"
    sleep 20
    if [ -f "$dir/fails" ]; then echo "makiba: stand-in: the resume was made to fail" >&2; exit 1; fi
    cp "$dir/after.json" "$dir/model.json" ;;
  *) echo "stand-in: not answered: $*" >&2; exit 2 ;;
esac
END
chmod +x "$HOME/resume-stand-in/makiba"
cp "$HOME/resume-stand-in/offer.json" "$HOME/resume-stand-in/model.json"
rm -f "$HOME/resume-stand-in/runs" "$HOME/resume-stand-in/fails"
echo "$HOME/resume-stand-in/makiba"
```

Type the path the last line prints into **makiba program**, leave **prefix**
empty, pick the **wsl** machine and press **Refresh**. To start over, copy
`offer.json` over `model.json` and press **Refresh**.

1. At full width (about 1440 px or more): the answer card ends with, at the
   right, **先に相談する** and **着手を再開する**. It has no yes and no no
   button. `cat ~/resume-stand-in/runs` finds no file.
2. Make the window narrow (one column): the same two buttons; nothing is cut
   off at the right.
3. Click **着手を再開する**: under a dividing line stand the "（確認用の文）…"
   line, "68 と入力すると、実行する行を表示します。", a field, **キャンセル** and
   **着手を再開する**. The field has the keyboard: typing goes into it. Type
   `6`: no command line shows. Type `8`: `makiba range resume 68 --yes`
   appears under the field, not cut off in one column. `runs` does not exist.
4. Click **キャンセル**: the two buttons of check 1 are back. Open it again:
   the field is empty and has the keyboard. Press **Tab** until the bold
   border is on **キャンセル**, press **Enter**: the confirmation closes and the
   keys still move the border. Nothing ran.
5. Open it, type `70`, click the confirmation's **着手を再開する**: it stays,
   with "入力が 68 と違うため、何もしていません。" in red. `runs` does not exist.
6. Type `68` over it and click **着手を再開する**: "確認中…" may flash, then
   "着手を再開しています…" stands in the card for about 20 s, with no approve or
   "Answer" button on any card.
7. When it ends: the card is gone, and "#68 の着手を再開しました。" stands at
   the top of the answer cards and under the secretary's line (or in the
   foot). `cat ~/resume-stand-in/runs` shows one line,
   `range resume 68 --yes`. Wait two minutes: `runs` still has one line.
8. Copy `offer.json` over `model.json`, `touch ~/resume-stand-in/fails`,
   press **Refresh**, and resume again with `68`: after about 20 s
   "着手を再開できませんでした: makiba: stand-in: the resume was made to fail"
   stands in red in the card; the button is back; `runs` gained one line
   only. Then `rm ~/resume-stand-in/fails`.
9. Copy `plain.json` over `model.json` and press **Refresh**: the card has
   **Answer yes** and **Answer no** as before, and no **着手を再開する**.
   Press neither.
10. With `offer.json`, open the confirmation, then change the **makiba
    program** field: the confirmation closes. Nothing ran.

Set **makiba program** back to the real `makiba` afterwards.

What no check here shows: a real resume of a paused range. It needs a makiba
that sends `resume` and `resume.replaces_words`; none was recorded.

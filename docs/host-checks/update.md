# Updating makiba

The "Update to the latest release" control (Issue #111). **These checks use a
stand-in program only: they run no real update.** Do not press
**今すぐ更新** / **Update now** while the **makiba program** field names the
real `makiba`.

Make the stand-in's files once, in a WSL terminal, from the top of this
repository. They are the recorded Japanese model with an offered update
(`offer.json`), the same with the fault Restart stands beside
(`faulted.json`) and the model after the update (`after.json`):

```
mkdir -p "$HOME/update-stand-in"
node -e '
const fs = require("fs");
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const out = process.argv[1];
const offer = read("tests/fixtures/model-update-ja.json").model;
const base = () => read("reference/makiba/model-ja.json");
const write = (name, change) => { const d = base(); change(d.model); fs.writeFileSync(`${out}/${name}`, JSON.stringify(d)); };
const offered = (m) => { m.update = offer.update; m.build_words = offer.build_words; };
write("offer.json", offered);
write("faulted.json", (m) => { offered(m); m.band = read("tests/fixtures/model-interface-2-org-fault.json").model.band; });
write("after.json", (m) => { m.update = null; m.build_words = "実行中のビルド 0.4.0"; });
' "$HOME/update-stand-in"
cat > "$HOME/update-stand-in/makiba" <<'END'
#!/bin/sh
dir=$(dirname "$0")
case "$1 $2" in
  "screen model") cat "$dir/model.json" ;;
  "screen confirm")
    if [ "$6" = 0.4.0 ]; then echo '{"interface":2,"line":"makiba upgrade --version 0.4.0"}'
    else echo '{"interface":2,"line":null}'; fi ;;
  "upgrade --version")
    echo "$*" >> "$dir/runs"
    sleep 20
    if [ -f "$dir/fails" ]; then echo "makiba: stand-in: the update was made to fail" >&2; exit 1; fi
    cp "$dir/after.json" "$dir/model.json" ;;
  *) echo "stand-in: not answered: $*" >&2; exit 2 ;;
esac
END
chmod +x "$HOME/update-stand-in/makiba"
cp "$HOME/update-stand-in/offer.json" "$HOME/update-stand-in/model.json"
echo "$HOME/update-stand-in/makiba"
```

Type the path the last line prints into **makiba program**, leave **prefix**
empty, pick the **wsl** machine and press **Refresh**. To start over, copy
`offer.json` (or `faulted.json`) over `model.json` and press **Refresh**.

1. With `offer.json`, at full width (about 1440 px or more): above the
   columns a card of its own, not red, reads "現在のバージョン: 0.3.0",
   "新しいバージョン: 0.4.0" and, at the right, a **最新リリースに更新** button.
   The rest of the screen still shows; the card takes only the height of its
   lines and button.
2. Make the window narrow (one column): the same card stands at the top,
   under the project dropdown; its lines wrap and nothing is cut off at the
   right.
3. Copy `faulted.json` over `model.json` and press **Refresh**: there is no
   card of its own. In the red band, under the hint to restart, **Restart**
   and then **最新リリースに更新** stand side by side at the right, at full width
   and in one column (they may wrap to two lines; neither is cut off).
4. Click **最新リリースに更新**: both buttons are replaced by the confirmation
   ("makiba はいったん終了して起動し直します。…", both versions,
   "更新するには 0.4.0 と入力してください。", a field, **キャンセル**,
   **今すぐ更新**). The field has the keyboard: typing goes into it. Type `0.4`:
   no command line shows. Type the last characters to make `0.4.0`:
   `makiba upgrade --version 0.4.0` appears under the field, not cut off in
   one column. Nothing has run: `cat ~/update-stand-in/runs` finds no file.
5. Click **キャンセル**: both buttons are back. Click **最新リリースに更新** again:
   the field is empty and has the keyboard. Press **Tab** until the bold
   border is on **キャンセル**, press **Enter**: the confirmation closes and the
   keys still move the border. Nothing ran.
6. Open it, type `9.9.9`, click **今すぐ更新**: the confirmation stays with
   "入力が 0.4.0 と違うため、何もしていません。" in red. `runs` still does not
   exist.
7. Type `0.4.0` over it and click **今すぐ更新**: "確認中…" may flash, then
   "makiba を更新しています…" stands under the secretary's line for about 20 s,
   with no **Restart** and no **最新リリースに更新** button, and no "Answer" or
   approve button on any card. Press **Refresh** meanwhile: the line stays.
8. When it ends: "更新が完了しました。" and "実行中のビルド 0.4.0" stand at the
   same place; the band's Restart and the update button are gone.
   `cat ~/update-stand-in/runs` shows one line, `upgrade --version 0.4.0`.
   Press **Refresh** once more: the two lines are gone, and `runs` still has
   one line.
9. Copy `offer.json` over `model.json`, `touch ~/update-stand-in/fails`,
   press **Refresh**, and update again with `0.4.0`: after about 20 s
   "更新できませんでした: makiba: stand-in: the update was made to fail" stands
   in red; the button is back; nothing runs again by itself (wait two
   minutes: `runs` gained one line only). Then
   `rm ~/update-stand-in/fails`.
10. With `offer.json`, open the confirmation, then change the **makiba
    program** field: the confirmation closes. Nothing ran.
11. With the real `makiba` program again: when makiba offers no newer release,
    there is no update card or button. If it offers one, the button shows;
    **do not press 今すぐ更新**.

What no check here shows: a real update from the screen, how long it takes,
and what the screen shows if it takes longer than the 600 s herdr-app lets a
program run (the line then says the run did not complete, though makiba may
still finish). `makiba screen confirm` does not look at the update offered
at that moment: if the offer went stale while the confirmation was open, only
`makiba upgrade` itself refuses.

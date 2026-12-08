# Registering a new repository

Approving a new repository's registration from the screen (Issue #112).
When makiba has a prepared proposal, a card stands with the cards that wait
for you: "New repository to register", then **Repository**, **Project**,
**Owner** with its reason, **Network hosts** each with its reason, makiba's
**Notes**, and makiba's **Approve this repository**. Its press opens a
confirmation in the card; only **Register** runs anything: first `makiba
screen confirm` (it changes nothing), then, only when makiba answers with
the line for exactly what the card showed, that line with `--yes`, once,
never retried.

No recording of makiba holds a proposal yet, so checks 1 to 10 use a
stand-in (stand-in.md). From the top of the repository, with `/abs/path` a
folder of your own, make the models: the proposal beside the organization's
fault (for Restart), the same with one note more, and the same with no
proposal:

```
python3 -c "
import json, sys
def load(p): return json.load(open(p, encoding='utf-8'))
def save(d, p): json.dump(d, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
for lang in ('en', 'ja'):
    d = load('tests/fixtures/model-setups-%s.json' % lang)
    d['model']['band'] = load('tests/fixtures/model-interface-2-org-fault.json')['model']['band']
    save(d, sys.argv[1] + '/setup-%s.json' % lang)
    d['model']['setups'][0]['notes'].append('one note more')
    save(d, sys.argv[1] + '/setup-changed-%s.json' % lang)
    del d['model']['setups']
    save(d, sys.argv[1] + '/setup-gone-%s.json' % lang)
" /abs/path
```

Then make an executable file `/abs/path/stand-in-setup` holding

```
#!/bin/sh
DIR=/abs/path
LANG_=en
if [ "$1 $2" != "screen model" ]; then echo "$*" >> "$DIR/setup-calls.log"; fi
case "$1 $2" in
  "screen confirm") echo '{"interface":2,"line":"makiba setup example-org/loom-new --slug loom-new --read 7"}' ;;
  "setup example-org/loom-new") sleep 5; if [ -e "$DIR/setup-fail" ]; then echo "stale: read the repository again" >&2; exit 1; fi; touch "$DIR/setup-done" ;;
  "restart ") exit 0 ;;
  *) if [ -e "$DIR/setup-done" ]; then cat "$DIR/setup-gone-$LANG_.json"; elif [ -e "$DIR/setup-changed" ]; then cat "$DIR/setup-changed-$LANG_.json"; else cat "$DIR/setup-$LANG_.json"; fi ;;
esac
```

Before each check, remove `/abs/path/setup-done`, `setup-fail`,
`setup-changed` and `setup-calls.log`, and press **Refresh**. Type the
stand-in's absolute path into **makiba program**, leave **prefix** empty
and pick the **wsl** machine.

1. Press **Refresh**. In the centre, among the cards that wait for you, one
   card has on its first line the filled yellow-green tag "Needs you"
   (「判断待ち」 in Japanese), as the other cards that wait, then reads "New
   repository to register" with **Repository**
   `example-org/loom-new`, **Project** `loom-new`, **Owner** `example-org`
   and its reason under it, **Network hosts** `index.crates.io` and
   `static.crates.io` each with its reason under it, **Notes** with its one
   note, then **Approve this repository** at the right, a compact filled
   button as on the other cards. Every line is read in
   full: nothing is folded or in a scroll box of its own, and the labels do
   not run into the values. There is no `setup-calls.log`.
2. Make the window narrower until the screen is one column, then wide again
   (about 1440 px). The card is there at both widths, with the same lines.
   Pick another project in the project dropdown: the card stays. Pick
   **All repositories** again.
3. Press **Approve this repository**. The same lines stay, and under a
   dividing line: "Register this repository as shown above?", **Cancel**,
   **Register**; the bold border is on **Cancel**. Press **Enter**: the
   confirmation closes. There is no `setup-calls.log`.
4. Press **Approve this repository**, then **Register**. "Checking…", then
   "Registering…" for about five seconds, with no button in the card and no
   **Restart** button under the organization's fault. Then the card is gone
   and "Registered example-org/loom-new." stands among the cards and in the
   foot under the secretary's line. `setup-calls.log` holds exactly two
   lines: `screen confirm --control
   {"key":"setup.approve","confirm":{"act":"setup","id":"loom-new","read_id":7}}`
   and `setup example-org/loom-new --slug loom-new --read 7 --yes`. Press
   **Refresh** twice: the line goes, and the log does not grow.
5. `touch /abs/path/setup-fail`. Press **Approve this repository**, then
   **Register**. Under the card and in the foot, in the blocked colour:
   "Registration failed: stale: read the repository again". Wait two
   minutes: nothing runs again (the log holds two lines).
6. Press **Approve this repository**, then `touch
   /abs/path/setup-changed` and press **Refresh**. The confirmation is gone,
   the card shows the new note, and there is no `setup-calls.log`.
7. Press **Approve this repository**, then **Restart** under the fault: the
   card's confirmation closes. Press **Approve this repository**: the
   Restart confirmation closes. Press **Cancel**.
8. In the stand-in, replace the `"screen confirm")` line's JSON with
   `{"interface":2,"line":null}`. Approve, then Register: under the card and
   in the foot, "This can no longer be applied. Nothing was run.", and the
   log holds only the `screen confirm` line. Put the line back.
9. Set `LANG_=ja` in the stand-in and press **Refresh**. The card reads
   「新しいリポジトリの登録」 with **リポジトリ**, **プロジェクト**,
   **オーナー**, **接続先ホスト**, **補足** and
   「このリポジトリを承認する」; its confirmation
   「上の内容でこのリポジトリを登録しますか？」, **キャンセル**,
   **登録する**. No label is cut or wraps badly.
10. Switch herdr-app between a light and a dark theme with the card shown:
    every line of it is readable in both.
11. With the real `makiba` program on the **wsl** machine and no prepared
    proposal: no such card is shown, and the screen is as before.
12. Only when makiba shows a card for a repository you do want to register
    (a press here registers it): Approve, then Register. Within two minutes
    the screen reads "Registered OWNER/NAME.", not a refusal naming
    HC_SCOPE or a missing key, and the project is in the project dropdown.

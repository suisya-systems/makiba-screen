# Taking the README's screenshot again

The picture in the top README shows the screen on made-up data, so that no
real project, task, path or window title is published. Two files make the data:

- `model.json`: an answer of `makiba screen model` in the shape of
  `reference/makiba/model-en.json`, with made-up English names (owner
  `example-org`; projects `loom`, `kite`, `harbor`): two answer cards, a
  range waiting for approval, a range in work with its tasks, an ended
  range, pull requests and Issues ready to start, and the English words of
  the **Settings** button and dialog (without them the screen would keep the
  words it last read from the real `makiba`, in that `makiba`'s language);
- `stand-in`: a stand-in for `makiba` that prints that file
  ([the stand-in](../host-checks/stand-in.md)).

Do the steps in order, with the screen installed from the same copy of this
repository ([Install](../../README.md#install)).

- In a terminal on the computer where `makiba` runs (the WSL terminal on
  Windows), from the top of this repository, print the stand-in's full path
  and see that it runs:

  ```
  echo "$PWD/docs/screenshot/stand-in"
  docs/screenshot/stand-in | head -n 3
  ```

  The second command prints the first lines of `model.json`.
- Open the screen in herdr-app, press **Settings** (then **Other settings**
  when it is there), note what **makiba program** holds, and type the
  stand-in's full path there instead. Leave the **machine** and the
  **prefix** as they are.
- Close the screen's tab and open the screen again, so that nothing read
  from the real `makiba` stays on it. Press **Refresh** if the screen has
  not read the stand-in yet; the **Settings** button then reads "Settings".
  Leave the conversation closed: it would show the real secretary's
  terminal.
- Make the window wide enough for three columns (about 1600 px).
- Take a picture of the screen's own area only (on Windows:
  **Windows+Shift+S**, the rectangle mode), from the **Refresh** button's
  line down. Leave out herdr-app's title bar, sidebar, tab bar and bottom
  bar, every other window, and notifications: they hold your own space, tab
  and window names.
- Press none of the screen's controls while the stand-in is set: it would
  answer with the model again, and the screen would show that as makiba's
  answer.
- Set **makiba program** back to what it held, close the screen's tab and
  open the screen again.

The committed picture is `screen.png` here. Crop a larger shot to the
screen's own pane, and look at the picture before it is committed: this
repository is public.

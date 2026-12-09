# Settings

The **Settings** button and its dialog (Issue #197): the settings of makiba
a person may change, and the screen's own program, prefix and machine. A
press of **Set** in it changes a setting of makiba, so checks 5 to 9 use the
real `makiba` program (one whose model has settings, makiba#1729) and put
back what they change.

1. At about 1440 px, **Settings** stands at the bottom of the left column, in
   place of the program, prefix and machine fields. Below 1024 px it stands
   in the first card. With makiba in Japanese it reads 「設定」.
2. Press it. A dialog opens over the middle of the whole window, the window
   behind it dimmed, with "Settings" and **Close** on top. A click beside it
   does not close it. **Close** closes it; open it again: **Esc** closes it.
3. The dialog shows "Settings you may want to change", then "All projects"
   with **Workers at once**, the language makiba talks to you in and
   **Notification**, then each project with its language and **How much you
   are asked**, whose levels are numbered and read in full, the one in force
   highlighted. Nothing is cut off at the right, in English and in Japanese,
   in a light and a dark theme; a list longer than the dialog scrolls.
4. Press **Other settings**: the rest unfolds, and under it **makiba
   program**, **prefix** and **machine**, as they are set. Press it again: it
   folds.
5. Under **How much you are asked** of a project, press a level other than
   the first and not in force: under a line, the level again, in red what
   can then land without asking you, **Cancel** and **Set**. Nothing has
   changed (`makiba config get` or a second look in the terminal says the
   same). Press **Cancel**: it closes.
6. Change the language makiba talks to you in: press the other language, then
   **Set**. Within a few seconds, with the dialog still open, the other
   language is highlighted. Set it back the same way.
7. Press **Change** at **Notification**: a field with the path, with the
   keyboard in it. Type a path that is no program and press **Set**:
   "Checking…", then makiba's refusal in red, or the new value. Set the old
   path again.
8. Press **Set** on a change and at once **Esc**: the dialog closes. Open it
   again: the new value stands there.
9. Keyboard: in the open dialog, **Tab** moves the bold border among the
   dialog's buttons only; **Enter** on a level opens its confirmation with
   the border on **Cancel**, and **Enter** again cancels it.
10. With a text in **makiba program** changed by one character: the screen
    behind asks for Refresh, the dialog now shows only the three fields, and
    you can go on typing. Put it back, close the dialog and press
    **Refresh**. Close the screen's tab and open it again: the three are as
    you left them.
11. With **makiba program** empty (a first run), the screen shows the read
    error and **Settings**; its dialog shows the three fields at once.
12. Open the dialog and close the screen's tab from the keyboard, if
    herdr-app lets you: the dialog goes with it.

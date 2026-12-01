# Host checks

What only the person can check: what to look at after installing the
screen in herdr-app (the repository's README, Install), to be sure it shows
makiba's state truly and does nothing on its own. Each check says what you
should see.

Every Markdown file in this folder other than this one and `stand-in.md`
is one part of the screen, with its own heading and its own numbered
checks, starting at 1. Go through all of them. Some checks need recorded
data: `stand-in.md` says how to show a recording, and each part's first
paragraph names the recording it uses.

Adding a check:

- A check goes into the file of the part it checks, at the end of that
  file's list. A new part gets a new file. Never add checks to this file,
  to `stand-in.md` or to the repository's README, and never start a list
  that several parts share: two pull requests for different parts then
  never edit the same lines. `tests/host-checks.test.js` checks this form.
- Refer to a check by its file and number, for example
  "send.md, check 1"; within one file, by its number alone.

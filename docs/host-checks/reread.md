# Re-reading the model by itself, in place

While the screen is open, it reads `makiba screen model` by itself once
every 15 seconds (Issues #101, #220), with the same program, machine and
prefix as Refresh. It does not read while its window is hidden; a read held
back by that, or by an act or a confirmation, is made as soon as it ends.
The read after an answer, a restart or a range approval is drawn the same way
(Issue #104): the last drawing stays while the read is out, and the new one
replaces it in place, with no "Loading…", the columns kept, the scroll kept
and the keyboard cursor on the same control. An answer that is the same as
the one drawn redraws nothing. A tick only reads: it never sends, answers,
restarts or opens anything, and it does not read while a confirmation is
open, an answer, a restart or a range approval runs, a message is being sent, a read is out,
or the settings changed (press Refresh then). With today's makiba most
reads differ (the "updated N s ago" words and the ages count up), so most
ticks redraw those words in place.

Checks 1, 4 and 5 can use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-answers-ranges.json`; checks 2, 3 and 6
use the real makiba.

1. Open the screen at three columns, scroll the centre column down, and
   press **Tab** until the bold border is on a control in it. Leave it for
   three minutes. "Loading…" never shows, the columns stay, the scroll
   stays where you left it and the bold border stays on the same control.
   Refresh still shows "Loading…" when you press it.
2. With the screen open on the real makiba, rebuild makiba so that its
   binary is replaced. Do not press Refresh. Within 15 seconds (and the
   time of one read) the band of the whole organization shows the
   binary_replaced row with its **Restart** button.
3. On the real makiba, with a pending entry whose card offers **Answer
   yes**, scroll the screen so the card is in view and answer it (**Answer
   yes**, then **Send yes**). The outcome line shows; "Loading…" never
   shows, the scroll stays, and the card goes when the read after the
   answer is drawn. The bold border is then on a control near where the
   card was, not on the first control of the screen.
4. Click **Answer yes** on a card (or **Restart** under a binary_replaced
   row) and leave the confirmation open for three minutes. It stays open
   and unchanged, and nothing runs. Cancel closes it.
5. Type one character into the program field ("Settings changed: press
   Refresh to read makiba with them."). Leave it for three minutes: the
   screen still says that, and nothing is read until you press Refresh.
6. On the real makiba, watch the top line's "updated N s ago" for three
   minutes without pressing anything: it changes about every 15 seconds,
   in place, without "Loading…" and without the screen scrolling.
7. The 15 seconds were chosen without measuring a read. In a terminal on
   this computer, run this three times, with the screen's makiba program
   (and its prefix, when one is set) in place of `/absolute/path/to/makiba`:
   `time /absolute/path/to/makiba screen model > /dev/null`. When the screen
   reads from a remote machine (`on`), also run this three times, with that
   machine's SSH host in place of `HOST`:
   `time ssh HOST /absolute/path/to/makiba screen model > /dev/null`
   (it includes opening the SSH connection). Tell the secretary the times;
   a read that takes more than a second or two calls for a longer interval.
8. On the real makiba, open a confirmation on a card (**Answer yes**),
   leave it for a minute, then click **Cancel**: the top line's "updated N s
   ago" is read again at once, not up to 15 seconds later.
9. Minimize the herdr-app window for a minute and restore it: the top line
   is read again at once.
10. A read may take up to 60 seconds (Issue #252). With the screen open on
   the real makiba, stop makiba's base (or make the machine unreachable) for
   about 20 seconds and start it again. The screen keeps the last model
   under a muted line "Could not refresh since HH:MM:SS · showing the last
   read · failed reads: 1 of 3, then the error page · …", and the line goes
   with the next read that completes. Leave the base stopped for more than
   a minute: after 3 failed reads in a row the error page "Could not read
   makiba screen model" shows.

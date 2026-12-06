# Re-reading the model by itself, in place

While the screen is open, it reads `makiba screen model` by itself once
every 90 seconds (Issue #101), with the same program, machine and prefix as
Refresh. The read after an answer, a restart or a range approval is drawn the same way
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
   binary is replaced. Do not press Refresh. Within 90 seconds (and the
   time of one read) the band of the whole organization shows the
   binary_replaced row with its **Restart** button.
3. On the real makiba, with a pending entry whose card offers **Answer
   yes**, scroll the screen so the card is in view and answer it (**Answer
   yes**, then **Send yes**). The outcome line shows; "Loading…" never
   shows, the scroll stays, and the card goes when the read after the
   answer is drawn. The bold border is then on a control near where the
   card was, not on the first control of the screen.
4. Click **Answer yes** on a card (or **Restart** beside a binary_replaced
   row) and leave the confirmation open for three minutes. It stays open
   and unchanged, and nothing runs. Cancel closes it.
5. Type one character into the program field ("Settings changed: press
   Refresh to read makiba with them."). Leave it for three minutes: the
   screen still says that, and nothing is read until you press Refresh.
6. On the real makiba, watch the top line's "updated N s ago" for three
   minutes without pressing anything: it changes about every 90 seconds,
   in place, without "Loading…" and without the screen scrolling.

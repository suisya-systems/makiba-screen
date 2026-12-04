# A range's total of tasks

A range's total of tasks beside its budget (Issue #73). These checks need
the real `makiba` at or after makiba #1216, which says "budget: N of M
used" and sends each range's total ("K tasks in all"); no stand-in. Open
the screen from the palette in its own tab, and have at least one range
approved in some project.

1. With the screen at its opening size, look at the selected range's row
   in the range band (the row with "Ask to change it" on a range that has
   not ended). It reads the range's heading, its state, its budget and then
   its total, for example "Approved work #84 · in progress · budget: 3 of
   3 used · 5 tasks in all" (in Japanese the total is in makiba's
   Japanese words). No line starting "range 84 · not in the model:
   total_words" is shown above it.
2. Make the herdr-app window 1024 px wide or wider, so the sidebar is
   shown. Under "Approved work" in the sidebar, the button of each range
   reads the same words as in check 1, ending with the range's total.
3. Look at the projects part (in the sidebar when the window is 1024 px
   wide or wider, else in the column). The line of each project that has a
   range reads its name, its repository, the range's words, state, budget
   and then the total in the same muted colour, for example "loom
   example-org/loom Approved work #84 in progress budget: 3 of 3 used 5
   tasks in all". No "not in the model" text naming total_words is shown.
4. Press a project's button in the sidebar (1024 px or wider). The range
   band shows only that project's ranges, as before this change; the
   selected range's row still ends with its total. Press "All
   repositories" to show every project again.
5. A project whose range has no task yet (if you have one) shows nothing
   after its budget words, and no mark.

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
6. Wherever a budget is drawn, the total follows it (Issue #83). With at
   least two ranges approved, look at the other ranges' lines under the
   selected range in the range band (the lines that are buttons). Each
   reads the range's heading, its project, its state, its budget and
   then its total, for example "Approved work #85 · loom · in progress ·
   budget: 2 of 3 used · 4 tasks in all". No line ends with "not in the
   model: total_words".
7. With more than three other ranges, press the last line ("and N
   more"). In the box that opens, each line reads the range's heading,
   project, state, budget, then its total, then its tasks not closed when
   it has some, for example "Approved work #86 · kiln · ended · budget: 3
   of 3 used · 3 tasks in all · 1 task not closed". Press a line in the
   box to close it.
8. Make the window 1024 px wide or wider, press a project's button in the
   sidebar that has two or more ranges, and look at the range band: the
   other lines still end with their totals as in check 6. Press "All
   repositories" to show every project again.
9. A project's proposal line (the line starting "↳" under a project in
   the projects part, if you have one) is drawn as before: the proposed
   range's words and state, with no budget and no total.

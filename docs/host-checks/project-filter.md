# Project filter

The project entries filter the screen to one repository (Issue #69), with
the real `makiba` program. Make the screen about 1440 px wide first, as
layout.md says. Since Issue #108 the entries are in the list of the project
dropdown (project-menu.md): open it before each press of a project or of
"All repositories" below. Nothing in this part sends anything or runs a
makiba verb other than the Refresh you press.

1. The left column starts with the dropdown, reading "All repositories" (in
   Japanese "すべてのリポジトリ"). Its list has "All repositories" and one
   button per project, each with the project's name and its repository (or
   the words for a project with no repository). "All repositories" is
   highlighted; nothing is filtered.
2. Press the button of a project that has ranges and pull requests: the
   dropdown reads its name, and in the list its button is highlighted and
   "All repositories" is not. On top of the
   middle column a line in the accent colour shows that project's name and
   repository. The range entries in the left column and the range part in
   the middle column show only that project's ranges, all of them, with no
   "1 more" line; the range the model selects is shown as selected only if
   it is of that project. No line appears under the secretary's line
   (nothing was sent).
3. Still filtered: the band of the whole organization (red, at the top,
   when anything of the organization has failed), the top line and the
   secretary's line are exactly as with "All repositories". Compare with
   `makiba screen model` in a terminal: the top line's counts are the
   organization's.
4. Press "Pull requests": only the pull requests of that project are
   listed (compare the repository of each with the project's). Press
   "Issues to start": only that project's Issues are listed, and the line
   "N more entries not listed" ends with " · All repositories" (the count
   is the whole organization's). Under "Views" in the left column a muted
   line "All repositories" stands above the views' counts, which are the
   same numbers as without a filter.
5. Press a range entry of that project: the middle column shows that range
   as selected, as sidebar.md, check 2 says, and the filter stays. Only
   if you mean to ask the secretary for real: press "Ask to start" on a
   listed Issue; the line shown under the secretary's line names that
   Issue (the row pressed is the row sent), as send.md says.
6. Press "All repositories": everything is shown again as in check 1.
7. Filter to a project again, then press Refresh: the same project stays
   filtered after the read. Change the program field: the screen asks for
   a Refresh; after it, the dropdown reads "All
   repositories" again.
8. Filter to a project, then make the window narrower than 1024 px: the
   one column shows the same project's parts (project-menu.md, check 13).
   Make it wide again: the same project is filtered.
9. Keyboard: the dropdown's keys are project-menu.md, checks 6 to 9.

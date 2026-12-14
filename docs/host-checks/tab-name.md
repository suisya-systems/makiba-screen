# The screen's tab name

The name of the tab the screen is in (Issue #217), with the makiba base
running and the conversation able to open (conversation.md).

1. Open the screen from the command palette: the new tab is named **makiba
   screen**, not a number.
2. Open the conversation below the screen, then click into the secretary's
   terminal and give it a task, so that its title changes: the tab still
   reads **makiba screen**. Do the same with the conversation beside the
   screen, then close it.
3. Name the tab yourself (double-click it), then open and close the
   conversation and reopen the mod: your name stays.
4. Open the screen with no name, from a terminal:
   `herdr-app do tab.new --mod makiba-screen`. The tab is named **makiba
   screen**, at once or when you open the conversation in it; note which.
5. Split the screen into a tab that holds a shell (`pane.split` with
   `mod: "makiba-screen"`): that tab is not renamed.

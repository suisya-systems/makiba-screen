// makiba screen: the frame base (Issue #3), the organization band and the
// secretary's line (Issue #2).
//
// A read-only herdr-app view. On open and on Refresh it runs
// `makiba screen model` once (no overlap, no retry) with the program, machine
// and prefix the person set, checks the interface, and draws the band of the
// whole organization, the secretary's line, the `top` entries and the other
// model parts as placeholders. It never runs a makiba verb that changes
// state, never builds a shell line and never types into a terminal. The
// reading and checking of the answer is in answer.js and frame.js.
//
// The conversation panel (Issue #1): on the person's press only, it runs
// herdr-app's layout commands (conversation.js PANEL_COMMANDS: pane.split,
// terminal.show, pane.focus, pane.zoom, pane.close) to split the panel's own
// pane below the screen's pane and show the secretary's terminal there. The
// secretary's own pane is never touched. Nothing opens the panel by itself,
// and the frame handles no key of that pane.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextView, InputState, Input } from "gpui-base";
import { exec, machines, theme, checking, run, terminals, panes } from "herdr";
import {
  EXPECTED_INTERFACE,
  parsePrefix,
  createRefresher,
  loadSettings,
  saveSettings,
} from "./answer.js";
import { frameView } from "./frame.js";
import {
  PANEL_COMMANDS,
  PANEL_CLOSED,
  findTerminal,
  findPanelPane,
  splitTick,
  SPLIT_LOOK_MS,
  isPaneListed,
  panelStep,
  panelPlan,
  showPlan,
  panelLine,
} from "./conversation.js";

// Whether this herdr-app gives the panel's commands: without them the line
// says where the conversation is and the rest of the screen works as before.
function panelAvailable() {
  return typeof run === "function" && typeof terminals === "function" && typeof panes === "function";
}

// The only place the panel reaches herdr-app's layout. Each step is checked
// against PANEL_COMMANDS again; nothing else is run, nothing is typed.
async function runPanel(steps) {
  for (const step of steps) {
    if (!PANEL_COMMANDS.includes(step.name)) throw new Error(`not a panel command: ${step.name}`);
    await run(step.name, step.args);
  }
}

function listTerminals() {
  try {
    return terminals();
  } catch {
    return undefined;
  }
}

function listPanes() {
  try {
    return panes();
  } catch {
    return undefined;
  }
}

function storage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

// Text from the verb's answer is shown as text, not read as markdown.
function plain(text) {
  return String(text).replace(/[\\`*_{}\[\]()#+\-.!|<>~]/g, (c) => `\\${c}`);
}

// "this computer" first, then herdr's machines, as the probe lists them.
function machineList() {
  let list = [];
  try {
    const got = machines();
    if (Array.isArray(got)) list = got.filter((m) => m && typeof m.name === "string" && m.name !== "");
  } catch {
    list = [];
  }
  return [{ name: null, layout: "ready" }, ...list];
}

export default class MakibaScreen extends View {
  init(_props, cx) {
    this.settings = loadSettings(storage());
    this.programInput = InputState.new({ placeholder: "/absolute/path/to/makiba", value: this.settings.program });
    this.prefixInput = InputState.new({ placeholder: '["wsl.exe", "-e"] or empty', value: this.settings.prefixText });
    this.programInput.on("change", (_e, cx) => this.keepFields(cx));
    this.prefixInput.on("change", (_e, cx) => this.keepFields(cx));
    this.runSettings = { program: this.settings.program, on: this.settings.on, prefix: [] };
    this.refresher = createRefresher({ exec, settings: () => this.runSettings });
    this.state = { phase: "idle" };
    // The panel: closed until the person opens it; panelError is the last
    // failure of a panel press, shown on the panel line.
    this.panel = PANEL_CLOSED;
    // What the open panel made: {address, pane}; Half/Whole/Close act only on it.
    this.owned = null;
    this.panelError = null;
    this.panelBusy = false;
    // A split waiting for its new pane to be listed (lookForSplit).
    this.splitWait = null;
    // herdr-app mods have no setTimeout: the looks for the split's new pane
    // ride on one cx.timer.every, which does nothing while no split waits.
    if (!checking()) cx.timer.every(SPLIT_LOOK_MS, (cx) => this.lookForSplit(cx));
    // Counts settings changes: a run started before a change is not drawn after it.
    this.revision = 0;
    this.refresh(cx);
  }

  keepFields(cx) {
    this.settings = {
      program: String(this.programInput.value() ?? ""),
      on: this.settings.on,
      prefixText: String(this.prefixInput.value() ?? ""),
    };
    this.settingsChanged(cx);
  }

  // What is shown was read with the old settings: drop it, and drop a run still out.
  settingsChanged(cx) {
    saveSettings(storage(), this.settings);
    this.revision += 1;
    this.state = { phase: "changed" };
    this.dropPanel();
    cx.notify();
  }

  // Read the fields and run the verb once; a run already out is not doubled.
  refresh(cx) {
    if (checking()) {
      this.state = { phase: "checking" };
      this.dropPanel();
      cx.notify();
      return;
    }
    if (this.refresher.running) return;
    const program = String(this.programInput.value() ?? "").trim();
    const prefix = parsePrefix(String(this.prefixInput.value() ?? ""));
    if (!prefix.ok) {
      this.state = { phase: "error", message: prefix.error, ran: null };
      this.dropPanel();
      cx.notify();
      return;
    }
    this.runSettings = { program, on: this.settings.on, prefix: prefix.prefix };
    // Drop what was shown before: nothing old is drawn as current while a run is out.
    // The panel's state is kept through a Refresh (a read never opens or
    // closes it); its controls are hidden while the run is out.
    this.state = { phase: "loading" };
    cx.notify();
    const revision = this.revision;
    cx.spawn(async (cx) => {
      const out = await this.refresher.refresh();
      if (revision !== this.revision) return;
      this.state = out.answer.ok
        ? { phase: "ok", view: frameView(out.answer), ran: out.ran }
        : { phase: "error", message: out.answer.message, ran: out.ran };
      if (out.answer.ok) this.reconcilePanel();
      else this.dropPanel();
      cx.notify();
    });
  }

  // With nothing current to read the secretary from, the controls go and the
  // panel is taken as closed; herdr-app's pane is left as it is (a later open
  // finds it and only moves the input to it).
  dropPanel() {
    this.panel = PANEL_CLOSED;
    this.owned = null;
    this.panelError = null;
  }

  // The secretary's terminal for the panel, from the shown model and herdr-app.
  panelTerminal() {
    const s = this.state;
    if (s.phase !== "ok" || !s.view.conversation || s.view.conversation.ok !== true) return null;
    if (!panelAvailable()) return { ok: true, found: false };
    return findTerminal(listTerminals(), s.view.conversation.name, this.runSettings.on);
  }

  // Whether the open panel's own pane is still listed: true, false, or null
  // when panes() cannot be read (then nothing is concluded).
  ownListed() {
    if (!this.owned) return false;
    return isPaneListed(listPanes(), this.owned.pane);
  }

  // The panel's pane is no longer listed: closed, with no command run.
  disown() {
    this.panel = panelStep(this.panel, { type: "gone" });
    this.owned = null;
  }

  // Runs steps one by one, stopping before any step once the settings have
  // changed since the press. Returns false when it stopped.
  async runSteps(steps, revision) {
    for (const step of steps) {
      if (revision !== this.revision) return false;
      await runPanel([step]);
    }
    return revision === this.revision;
  }

  // The person's press on the panel line: open, half, whole or close.
  // Open splits the panel's own pane below the screen's pane (in the
  // screen's tab), tells the new pane by reading panes() before and after,
  // shows the secretary's terminal there and moves the input to it. Half,
  // Whole and Close act only on that pane; the secretary's own pane is never
  // touched.
  pressPanel(id, cx) {
    if (this.panelBusy || checking() || !panelAvailable()) return;
    const terminal = this.panelTerminal();
    if (!terminal || terminal.ok !== true || terminal.found !== true) return;
    const address = terminal.address;
    const before = this.panel;
    if (before.size !== "closed") {
      const listed = this.ownListed();
      if (listed === null) {
        this.panelError = "herdr-app's panes could not be read";
        cx.notify();
        return;
      }
      if (!listed) {
        this.disown();
        this.panelError = null;
        cx.notify();
        return;
      }
    }
    const event = id === "open" ? { type: "open" } : id === "close" ? { type: "close" } : { type: "size", size: id };
    const after = panelStep(before, event);
    let panesBefore = null;
    let screen = null;
    if (event.type === "open" && before.size === "closed") {
      panesBefore = listPanes();
      screen = findPanelPane(panesBefore);
      if (!screen.ok) {
        this.panelError = screen.error;
        cx.notify();
        return;
      }
    }
    const steps = panelPlan({
      before,
      after,
      event,
      address,
      pane: this.owned ? this.owned.pane : null,
      panelPane: screen ? screen.pane : null,
    });
    if (steps.length === 0) return;
    this.panelBusy = true;
    this.panelError = null;
    const revision = this.revision;
    cx.spawn(async (cx) => {
      let waiting = false;
      try {
        if (!(await this.runSteps(steps, revision))) return;
        if (event.type === "open") {
          // run() answers nothing and herdr-app lists the split's pane only
          // later: the timer's ticks look for it (lookForSplit). The panel
          // stays busy until they see it or give up.
          this.splitWait = { address, before: panesBefore, tab: screen.tab, looks: 0, revision, after };
          waiting = true;
          return;
        }
        this.panel = after;
        if (after.size === "closed") this.owned = null;
      } catch (err) {
        this.panelError = `herdr-app refused: ${err && typeof err.message === "string" ? err.message : String(err)}`;
      } finally {
        if (!waiting) this.panelBusy = false;
        cx.notify();
      }
    });
  }

  // One tick of the timer: while a split waits, look once for its new pane
  // (conversation.js splitTick decides wait, seen, give up or stopped). Once
  // seen, the panel owns that pane, even if showing fails (Close removes
  // it), shows the secretary there and moves the input to it.
  lookForSplit(cx) {
    const w = this.splitWait;
    if (!w) return;
    const seen = splitTick(w, listPanes(), this.revision);
    this.splitWait = seen.wait;
    if (seen.state === "wait") return;
    if (seen.state !== "seen") {
      if (seen.state === "give_up") this.panelError = seen.error;
      this.panelBusy = false;
      cx.notify();
      return;
    }
    this.panel = w.after;
    this.owned = { address: w.address, pane: seen.pane };
    cx.spawn(async (cx) => {
      try {
        await this.runSteps(showPlan(w.address, seen.pane), w.revision);
      } catch (err) {
        this.panelError = `herdr-app refused: ${err && typeof err.message === "string" ? err.message : String(err)}`;
      } finally {
        this.panelBusy = false;
        cx.notify();
      }
    });
  }

  // On a new read, an open panel whose own pane is no longer listed (closed
  // with herdr-app's own controls) is closed.
  reconcilePanel() {
    if (this.panel.size === "closed" || this.panelBusy) return;
    if (this.ownListed() === false) this.disown();
  }

  pickMachine(name, cx) {
    if (name === this.settings.on) return;
    this.settings = { ...this.settings, on: name };
    this.settingsChanged(cx);
  }

  text(id, md) {
    return TextView.markdown(id, md).raw_html(false).selectable(true);
  }

  button(id, label, onClick, selected) {
    const t = theme();
    return div()
      .id(id)
      .px(8)
      .py(4)
      .rounded(4)
      .border(1)
      .border_color(t.border)
      .bg(selected ? t.hover : t.surface)
      .hover((s) => s.bg(t.hover))
      .child(label)
      .on_click((_e, cx) => onClick(cx));
  }

  label(text) {
    return div().text_color(theme().muted).text_size(12).child(text);
  }

  renderSettings() {
    return v_flex()
      .gap(4)
      .child(this.label("makiba program (absolute path)"))
      .child(Input.new(this.programInput))
      .child(this.label("prefix (JSON array, or empty)"))
      .child(Input.new(this.prefixInput))
      .child(this.label("machine"))
      .child(
        h_flex()
          .gap(4)
          .flex_wrap()
          .children(
            machineList().map((m, i) =>
              this.button(
                `machine-${i}`,
                `${m.name ?? "this computer"}${m.layout === "unavailable" ? " (unavailable)" : ""}`,
                (cx) => this.pickMachine(m.name ?? null, cx),
                (m.name ?? null) === this.settings.on,
              ),
            ),
          ),
      );
  }

  renderBody() {
    const t = theme();
    const s = this.state;
    if (s.phase === "checking") return div().text_color(t.muted).child("herdr-app check: makiba is not run.");
    if (s.phase === "changed") {
      return div().text_color(t.muted).child("Settings changed: press Refresh to read makiba with them.");
    }
    if (s.phase === "idle" || s.phase === "loading") return div().text_color(t.muted).child("Loading…");
    if (s.phase === "error") {
      return v_flex()
        .gap(4)
        .child(div().text_color(t.blocked).font_semibold().child("Could not read makiba screen model"))
        .child(this.text("error-message", plain(s.message)))
        .when(s.ran !== null, (el) => el.child(this.text("error-ran", `Ran: ${plain(s.ran)}`)));
    }
    const view = s.view;
    const top = view.topPresent
      ? view.top.map(([k, v], i) => this.text(`top-${i}`, `**${plain(k)}**: ${plain(v)}`))
      : [div().text_color(t.blocked).child("top is absent from the answer")];
    const parts = view.parts
      .filter((p) => !p.drawn)
      .map((p) =>
        div().text_color(t.muted).child(`${p.name} — ${p.present ? "not drawn yet" : "absent from the answer"}`),
      );
    return v_flex()
      .gap(8)
      .when(this.bandShown(view.band), (el) => el.child(this.renderBand(view.band)))
      .child(this.renderSecretaryLine(view.secretary))
      .child(this.renderPanelLine(view.conversation))
      .child(v_flex().gap(4).children(top))
      .child(v_flex().gap(2).children(parts))
      .child(this.text("ran", `interface ${EXPECTED_INTERFACE} · ran: ${plain(s.ran)}`));
  }

  // With no fault of the whole organization there is no band; an unreadable band is shown.
  bandShown(band) {
    return !(band.ok && band.hidden);
  }

  // The band of the whole organization: heading, the shown rows, "and N more". No controls.
  renderBand(band) {
    const t = theme();
    if (!band.ok) return this.line(`Band unreadable: ${band.error}`, t.blocked);
    return v_flex()
      .gap(2)
      .p(6)
      .rounded(4)
      .border(1)
      .border_color(t.blocked)
      .child(div().font_semibold().text_color(t.blocked).child(String(band.heading)))
      .children(band.rows.map((r) => this.line(r.text, t.blocked)))
      .when(band.moreWords !== null, (el) => el.child(this.line(band.moreWords, t.blocked)));
  }

  // The secretary's line: waiting for input and no secretary stand out, ordinary is quiet.
  renderSecretaryLine(line) {
    const t = theme();
    if (!line.ok) return this.line(`Secretary's line unreadable: ${line.error}`, t.blocked);
    return this.line(line.text, line.attention ? t.blocked : t.muted);
  }

  // The panel's line under the secretary's: Open, Half/Whole/Close, or where
  // the conversation is when there is no terminal to show.
  renderPanelLine(conversation) {
    const t = theme();
    const line = panelLine({
      conversation,
      terminal: this.panelTerminal(),
      state: this.panel,
      available: panelAvailable(),
    });
    if (line.kind === "none") return div();
    if (line.kind === "in_terminal") return this.line(line.text, t.muted);
    return v_flex()
      .gap(4)
      .child(
        h_flex()
          .gap(4)
          .flex_wrap()
          .children(
            line.controls.map((c) => this.button(`panel-${c.id}`, c.label, (cx) => this.pressPanel(c.id, cx), c.selected)),
          ),
      )
      .when(this.panelError !== null, (el) => el.child(this.line(this.panelError, t.blocked)));
  }

  // Model text as plain text (never markdown), wrapping in the panel's width.
  line(text, color) {
    return div().text_color(color).child(String(text));
  }

  render(_cx) {
    const t = theme();
    return v_flex()
      .size_full()
      .p(8)
      .gap(8)
      .bg(t.surface)
      .text_color(t.foreground)
      .overflow_y_scrollbar()
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .child(div().font_semibold().child("makiba screen"))
          .child(
            this.button("refresh", this.state.phase === "loading" ? "Refreshing…" : "Refresh", (cx) => this.refresh(cx), false),
          ),
      )
      .child(this.renderSettings())
      .child(this.renderBody());
  }
}

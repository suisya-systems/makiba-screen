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
// herdr-app's layout commands (conversation.js PANEL_COMMANDS: terminal.park,
// terminal.keep, pane.focus, pane.resize) to show the secretary's terminal
// right below the screen's pane; the secretary has no tab of its own. Close
// parks it (it keeps running). Nothing opens the panel by itself, and the
// frame handles no key of that pane.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextView, InputState, Input } from "gpui-base";
import { exec, machines, theme, checking, run, terminals, panes, settings } from "herdr";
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
  findPane,
  openTick,
  OPEN_LOOK_MS,
  panelStep,
  panelPlan,
  sizePlan,
  keepPlan,
  focusPlan,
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

// The person's app zoom: size reports are window px, divided by it to give
// the px of zoom 1 that pane.resize and KEEP_PX use.
function appZoom() {
  try {
    const z = Number(settings().zoom);
    return Number.isFinite(z) && z > 0 ? z : 1;
  } catch {
    return 1;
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
    // How far Whole moved the border up (px), for Half to move it back.
    this.moved = 0;
    // The screen's height at zoom 1 (the root's on_size_change over the app zoom), for Whole.
    this.screenHeight = null;
    this.panelError = null;
    this.panelBusy = false;
    // An open that waits for park and keep to finish (followOpen).
    this.openWait = null;
    // Counts dropPanel calls: a press or an open from before a drop does nothing after it.
    this.panelEpoch = 0;
    // herdr-app mods have no setTimeout: an open is followed on one
    // cx.timer.every, which does nothing while no open waits.
    if (!checking()) cx.timer.every(OPEN_LOOK_MS, (cx) => this.followOpen(cx));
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
    // Whole left the screen small: move the border back before the panel's
    // controls go, so the screen is never left without a way back.
    if (this.owned && this.moved > 0) {
      const back = sizePlan({ from: "whole", to: "half", pane: this.owned.pane, screenHeight: null, moved: this.moved });
      runPanel(back.steps).catch(() => {});
    }
    this.panel = PANEL_CLOSED;
    this.owned = null;
    this.moved = 0;
    this.panelError = null;
    // An open still under way is dropped too: its later steps and ticks see
    // the new epoch and stop.
    this.panelEpoch += 1;
    this.openWait = null;
    this.panelBusy = false;
  }

  // The secretary's terminal for the panel, from the shown model and herdr-app.
  panelTerminal() {
    const s = this.state;
    if (s.phase !== "ok" || !s.view.conversation || s.view.conversation.ok !== true) return null;
    if (!panelAvailable()) return { ok: true, found: false };
    return findTerminal(listTerminals(), s.view.conversation.name, this.runSettings.on);
  }

  // Whether the open panel's pane is still listed: the secretary's terminal
  // in the same pane the open kept it in. true, false, or null when panes()
  // cannot be read (then nothing is concluded).
  ownListed() {
    if (!this.owned) return false;
    const got = findPane(listPanes(), this.owned.address);
    if (!got.ok) return Array.isArray(listPanes()) ? false : null;
    return got.pane === this.owned.pane;
  }

  // The panel's pane is no longer listed: closed, with no command run.
  disown() {
    this.panel = panelStep(this.panel, { type: "gone" });
    this.owned = null;
    this.moved = 0;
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
  // Open parks the secretary's own pane, if it has one, then keeps the
  // terminal right below the screen (terminal.keep, place down) and moves
  // the input to it; herdr-app finishes park and keep in the background, so
  // the timer's ticks follow them (followOpen). Half and Whole zoom that
  // pane; Close parks the terminal again (it keeps running).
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
      if (!listed || this.owned.address !== address) {
        this.disown();
        this.panelError = null;
        cx.notify();
        return;
      }
    }
    const event = id === "open" ? { type: "open" } : id === "close" ? { type: "close" } : { type: "size", size: id };
    const after = panelStep(before, event);
    let pane = this.owned ? this.owned.pane : null;
    if (event.type === "open") {
      const own = findPane(listPanes(), address);
      if (!own.ok) {
        this.panelError = own.error;
        cx.notify();
        return;
      }
      pane = own.pane;
    }
    let sized = null;
    if (event.type === "size") {
      sized = sizePlan({ from: before.size, to: after.size, pane, screenHeight: this.screenHeight, moved: this.moved });
      if (!sized.ok) {
        this.panelError = sized.error;
        cx.notify();
        return;
      }
      if (sized.steps.length === 0) {
        this.panel = after;
        this.moved = sized.moved;
        cx.notify();
        return;
      }
    }
    const steps = sized ? sized.steps : panelPlan({ before, after, event, address, pane });
    if (steps.length === 0) return;
    this.panelBusy = true;
    this.panelError = null;
    const revision = this.revision;
    const epoch = this.panelEpoch;
    cx.spawn(async (cx) => {
      let waiting = false;
      try {
        if (!(await this.runSteps(steps, revision))) return;
        if (epoch !== this.panelEpoch) return;
        if (event.type === "open") {
          const stage = pane === null ? "keeping" : "parking";
          this.openWait = { address, stage, looks: 0, revision, after, epoch };
          this.moved = 0;
          waiting = true;
          return;
        }
        this.panel = after;
        if (sized) this.moved = sized.moved;
        if (after.size === "closed") {
          this.owned = null;
          this.moved = 0;
        }
      } catch (err) {
        this.panelError = `herdr-app refused: ${err && typeof err.message === "string" ? err.message : String(err)}`;
      } finally {
        if (!waiting && epoch === this.panelEpoch) this.panelBusy = false;
        cx.notify();
      }
    });
  }

  // One tick of the timer: while an open waits, look once (conversation.js
  // openTick). Once the secretary's own pane is gone, keep the terminal
  // below the screen; once its pane there is listed, the panel owns that
  // pane and moves the input to it.
  followOpen(cx) {
    const w = this.openWait;
    if (!w) return;
    if (w.epoch !== this.panelEpoch) {
      this.openWait = null;
      return;
    }
    const got = openTick(w, listPanes(), this.revision);
    this.openWait = got.wait;
    if (got.state === "wait") return;
    if (got.state === "keep" || got.state === "seen") {
      const steps = got.state === "keep" ? keepPlan(w.address) : focusPlan(got.pane);
      if (got.state === "seen") {
        this.panel = w.after;
        this.owned = { address: w.address, pane: got.pane };
      }
      cx.spawn(async (cx) => {
        try {
          await this.runSteps(steps, w.revision);
        } catch (err) {
          // Only this open's own failure ends the wait: an older open's late
          // rejection leaves a newer open alone.
          if (w.epoch === this.panelEpoch) {
            this.openWait = null;
            this.panelError = `herdr-app refused: ${err && typeof err.message === "string" ? err.message : String(err)}`;
          }
        } finally {
          if (w.epoch === this.panelEpoch && !this.openWait) this.panelBusy = false;
          cx.notify();
        }
      });
      return;
    }
    if (got.state === "give_up") this.panelError = got.error;
    this.panelBusy = false;
    cx.notify();
  }

  // On a new read, an open panel whose pane is no longer listed (closed or
  // moved with herdr-app's own controls) is closed.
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
      .when(this.panel.size === "closed", (el) => el.child(this.renderPanelLine(view.conversation)))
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
    // While the panel is open its line (Half, Whole, Close) is drawn first,
    // so it stays on screen when Whole leaves the screen KEEP_PX tall.
    const s = this.state;
    const panelOnTop = this.panel.size !== "closed" && s.phase === "ok" ? this.renderPanelLine(s.view.conversation) : null;
    return v_flex()
      .id("root")
      .on_size_change((size, cx) => {
        this.screenHeight = size && typeof size.height === "number" ? size.height / appZoom() : null;
        cx.notify();
      })
      .size_full()
      .p(8)
      .gap(8)
      .bg(t.surface)
      .text_color(t.foreground)
      .overflow_y_scrollbar()
      .when(panelOnTop !== null, (el) => el.child(panelOnTop))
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

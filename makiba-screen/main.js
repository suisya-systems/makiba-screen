// makiba screen: the frame base (Issue #3), the organization band and the
// secretary's line (Issue #2).
//
// A read-only herdr-app view. On open and on Refresh it runs
// `makiba screen model` once (no overlap, no retry) with the program, machine
// and prefix the person set, checks the interface, and draws the band of the
// whole organization, the secretary's line, the `top` entries and the other
// model parts as placeholders. It never runs a verb that changes state,
// never builds a shell line and never types into a terminal. The reading
// and checking of the answer is in answer.js and frame.js.
import { View, div } from "gpui-kit";
import { v_flex, h_flex, TextView, InputState, Input } from "gpui-base";
import { exec, machines, theme, checking } from "herdr";
import {
  EXPECTED_INTERFACE,
  parsePrefix,
  createRefresher,
  loadSettings,
  saveSettings,
} from "./answer.js";
import { frameView } from "./frame.js";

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
    cx.notify();
  }

  // Read the fields and run the verb once; a run already out is not doubled.
  refresh(cx) {
    if (checking()) {
      this.state = { phase: "checking" };
      cx.notify();
      return;
    }
    if (this.refresher.running) return;
    const program = String(this.programInput.value() ?? "").trim();
    const prefix = parsePrefix(String(this.prefixInput.value() ?? ""));
    if (!prefix.ok) {
      this.state = { phase: "error", message: prefix.error, ran: null };
      cx.notify();
      return;
    }
    this.runSettings = { program, on: this.settings.on, prefix: prefix.prefix };
    // Drop what was shown before: nothing old is drawn as current while a run is out.
    this.state = { phase: "loading" };
    cx.notify();
    const revision = this.revision;
    cx.spawn(async (cx) => {
      const out = await this.refresher.refresh();
      if (revision !== this.revision) return;
      this.state = out.answer.ok
        ? { phase: "ok", view: frameView(out.answer), ran: out.ran }
        : { phase: "error", message: out.answer.message, ran: out.ran };
      cx.notify();
    });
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

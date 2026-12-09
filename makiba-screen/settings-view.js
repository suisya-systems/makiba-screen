// The Settings dialog (Issue #197): a second copy of this mod in a herdr-app
// overlay (herdr.d.ts openOverlay). It keeps only its fields, its fold and
// its keys' cursor, and draws the screen that opened it (settings.js
// screenOf): its settings read, its memory, its program, prefix and machine.
//
// herdr-app lets no view own another's task. What the dialog asks of the
// screen is done in a task of the screen's (main.js dialogLoop), so it
// redraws the screen and outlives the dialog; the dialog redraws itself in a
// task of its own, which the screen wakes (dialogsRedraw). This module
// imports nothing of herdr-app: main.js passes its parts in `ui`.
import { SCREEN_KEY_CONTEXT, TAB_NEXT, TAB_PREV, screenKey, tabKey } from "./conversation.js";
import { confirmUnderRule } from "./confirm-space.js";
import { controlLook, groundColor } from "./look.js";
import { SPACE, card } from "./parts.js";
import { SETTINGS_WORDS, changeId, choiceId, createWaker, findEntry, screenOf, settingAction, settingDraw } from "./settings.js";

export class SettingsDialog {
  /**
   * @param {object} view the dialog's copy of the mod (its button, field, label and line)
   * @param {{settings: string, overlay: string}} props the overlay's props
   * @param {object} ui herdr-app's parts
   */
  constructor(view, props, ui, cx) {
    this.view = view;
    this.ui = ui;
    this.overlay = props.overlay;
    this.screen = screenOf(props.settings);
    this.closed = false;
    this.restOpen = false;
    this.controls = [];
    this.cursor = 0;
    // The control the keys' cursor goes to once it is drawn.
    this.aim = null;
    view.focus = cx.focus_handle();
    if (this.screen === null) {
      this.closed = true;
      ui.closeOverlay(this.overlay);
      return;
    }
    this.screen.dialogs.push(this);
    this.waker = createWaker();
    cx.spawn(async (cx) => {
      for (;;) {
        await this.waker.wait();
        if (this.closed) return;
        cx.notify();
      }
    });
    this.fields = {
      program: this.input(this.screen.settings.program, '/absolute/path/to/makiba'),
      prefix: this.input(this.screen.settings.prefixText, '["wsl.exe", "-e"] or empty'),
      value: this.input("", ""),
    };
    for (const which of ["program", "prefix"]) {
      this.fields[which].state.on("change", () => {
        const text = String(this.fields[which].state.value() ?? "");
        this.onScreen((scx) => this.screen.connectionTyped(which, text, scx));
      });
    }
    view.focus.focus();
  }

  // A field, and whether it holds the keyboard.
  input(value, placeholder) {
    const field = { state: this.ui.InputState.new({ placeholder, value }), keys: false };
    field.state.on("focus", (_e, cx) => {
      field.keys = true;
      cx.notify();
    });
    field.state.on("blur", (_e, cx) => {
      field.keys = false;
      cx.notify();
    });
    return field;
  }

  // f(cx) is called by the screen, in its own task.
  onScreen(f) {
    if (!this.closed && !this.screen.closed) this.screen.dialogAsk(f);
  }

  // The copy goes: an open confirmation goes with it; a run goes on.
  close() {
    if (this.closed) return;
    this.closed = true;
    this.waker.wake();
    this.screen.dialogs = this.screen.dialogs.filter((d) => d !== this);
    this.screen.dialogLeft();
  }

  press(id, cx) {
    if (id === "settings-close") {
      this.ui.closeOverlay(this.ui.props()?.overlay ?? this.overlay);
      return;
    }
    if (id === "settings-rest") {
      this.restOpen = !this.restOpen;
      cx.notify();
      return;
    }
    const machine = /^machine-(\d+)$/.exec(id);
    if (machine !== null) {
      const m = this.ui.machineList()[Number(machine[1])];
      if (m !== undefined) this.onScreen((scx) => this.screen.pickMachine(m.name ?? null, scx));
      return;
    }
    const event = settingAction(id);
    if (event === null) return;
    if (event.type === "open" && event.choice === null) {
      const entry = findEntry(this.screen.settingsRead, event.id);
      if (entry === null || !entry.typed) return;
      this.fields.value.state.set_value(entry.value);
      this.fields.value.state.focus();
    } else if (this.fields.value.keys) this.view.focus.focus();
    // A doubled Enter cancels, opens the same again, or closes the dialog; it
    // never sends and never reaches a control that moved up.
    const edit = this.screen.settingsState.edit;
    if (event.type === "open") this.aim = "setting-cancel";
    else if (event.type === "cancel" && edit !== null) this.aim = edit.choice === null ? changeId(edit.entry) : choiceId(edit.entry, { value: edit.choice });
    else if (event.type === "send") this.aim = "settings-close";
    const text = String(this.fields.value.state.value() ?? "");
    this.onScreen((scx) => this.screen.settingsEvent(event.type === "send" ? { ...event, text } : event, scx));
  }

  key(e, cx) {
    const got = screenKey({ focused: this.view.focus.is_focused(), controls: this.controls, cursor: this.cursor, key: e && typeof e.key === "string" ? e.key : "" });
    if (!got.handled) return;
    cx.stop_propagation();
    this.cursor = got.cursor;
    this.aim = null;
    if (got.press !== null) this.press(got.press, cx);
    cx.notify();
  }

  tab(back, cx) {
    const got = tabKey({ focused: this.view.focus.is_focused(), controls: this.controls, cursor: this.cursor, back });
    this.cursor = got.cursor;
    this.aim = null;
    if (got.focusScreen) this.view.focus.focus();
    cx.notify();
  }

  // A control the keys reach. Its words wrap: a level's are a sentence.
  control(id, label, selected = false) {
    const i = this.controls.length;
    this.controls.push({ id });
    if (this.aim === id) {
      this.cursor = i;
      this.aim = null;
    }
    const cursor = this.view.focus.is_focused() && i === this.cursor;
    return this.view.button(id, label, (cx) => this.press(id, cx), selected, cursor, true, controlLook(id));
  }

  // The screen's own three fields.
  connection() {
    const { v_flex, h_flex, machineList } = this.ui;
    const v = this.view;
    const at = this.screen.settings;
    return card(v_flex(), this.t)
      .gap(SPACE.rows)
      .child(v.label("makiba program (absolute path)"))
      .child(v.field("field-program", this.fields.program.state, this.fields.program.keys))
      .child(v.label("prefix (JSON array, or empty)"))
      .child(v.field("field-prefix", this.fields.prefix.state, this.fields.prefix.keys))
      .child(v.label("machine"))
      .child(
        h_flex()
          .gap(SPACE.rows)
          .flex_wrap()
          .children(machineList().map((m, i) => this.control(`machine-${i}`, `${m.name ?? "this computer"}${m.layout === "unavailable" ? " (unavailable)" : ""}`, (m.name ?? null) === at.on))),
      );
  }

  entry(e, words) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    const v = this.view;
    const marks = e.marks.map((m) => v.line(m, t.blocked));
    if (e.id === null) return v_flex().gap(SPACE.rows).children(marks);
    const d = settingDraw(this.screen.settingsState, e, this.screen.seenHeld());
    const values =
      e.kind === "choice"
        ? e.choices.map((c) => (d.controls && (c.now || c.args !== null) ? h_flex().min_w(0).child(this.control(choiceId(e, c), c.label, c.now)) : v.line(c.label, c.now ? t.foreground : t.muted)))
        : [h_flex().min_w(0).gap(SPACE.pieces).items_center().children([...(e.valueWords === null ? [] : [v.line(e.valueWords, t.foreground)]), ...(e.typed && d.controls && d.confirm === null ? [this.control(changeId(e), words.change)] : [])])];
    const confirm = d.confirm;
    return v_flex()
      .min_w(0)
      .gap(SPACE.rows)
      .child(div().font_semibold().child(e.name))
      .children(e.does === null ? [] : [v.line(e.does, t.muted)])
      .children(values)
      .children(e.hint !== null && confirm === null ? [v.line(e.hint, t.muted)] : [])
      .children(marks)
      .children(
        confirm === null
          ? []
          : [
              confirmUnderRule(v_flex, t.border, SPACE.rows, [
                [
                  ...(confirm.words === null ? [v.field("field-setting", this.fields.value.state, this.fields.value.keys)] : [v.line(confirm.words, t.foreground)]),
                  ...(confirm.hint === null ? [] : [v.line(confirm.hint, t.muted)]),
                  ...(confirm.warn === null ? [] : [v.line(confirm.warn, t.blocked)]),
                ],
                v.confirmButtons([this.control("setting-cancel", words.cancel), ...(confirm.send ? [this.control("setting-send", words.send)] : [])]),
              ]),
            ],
      )
      .children(d.note === null ? [] : [v.line(d.note.text, d.note.failed ? t.blocked : t.muted)]);
  }

  // The groups that have entries in `part` ("main" or "rest"), a card each.
  groups(read, part) {
    const { div, v_flex } = this.ui;
    return read.groups
      .filter((g) => g[part].length > 0)
      .map((g) =>
        card(v_flex(), this.t)
          .min_w(0)
          .gap(SPACE.cards)
          .child(div().text_color(this.t.muted).font_semibold().child(g.name))
          .children(g[part].map((e) => this.entry(e, read.words))),
      );
  }

  body() {
    const { div } = this.ui;
    const read = this.screen.settingsRead;
    if (read === null || read.ok !== true) return [...(read === null ? [] : [this.view.line(read.mark, this.t.blocked)]), this.connection()];
    return [
      div().font_semibold().child(read.words.main),
      ...this.groups(read, "main"),
      this.ui.h_flex().child(this.control("settings-rest", `${this.restOpen ? "▾" : "▸"} ${read.words.rest}`)),
      ...(this.restOpen ? [...this.groups(read, "rest"), this.connection()] : []),
    ];
  }

  render() {
    const { div, v_flex, h_flex, scrollWithBar } = this.ui;
    const t = this.ui.theme();
    this.t = t;
    this.controls = [];
    if (this.screen === null) return div();
    const words = this.screen.settingsWords ?? SETTINGS_WORDS;
    const root = v_flex()
      .id("settings-root")
      .track_focus(this.view.focus)
      .tab_index(0)
      .key_context(SCREEN_KEY_CONTEXT)
      .on_action(TAB_NEXT, (_e, cx) => this.tab(false, cx))
      .on_action(TAB_PREV, (_e, cx) => this.tab(true, cx))
      .on_key_down((e, cx) => this.key(e, cx))
      .size_full()
      .p(SPACE.cards)
      .gap(SPACE.cards)
      .bg(groundColor(t))
      .text_color(t.foreground)
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .child(div().font_semibold().child(words.open))
          .child(this.control("settings-close", words.close)),
      )
      .child(scrollWithBar("settings-scroll", v_flex().id("settings-scroll").flex_1().min_h_0().gap(SPACE.cards).overflow_y_scroll().children(this.body())));
    if (!(this.cursor < this.controls.length)) this.cursor = 0;
    return root;
  }
}

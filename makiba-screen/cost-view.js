// The cost window (Issue #274): a second copy of this mod in a herdr-app
// overlay (herdr.d.ts openOverlay), as the Settings dialog is one. It draws
// the model the screen that opened it has read (cost.js) and keeps only its
// own view: by day or by task, what is open, how far back. It asks nothing of
// the screen and runs nothing; the screen wakes it after a read.
//
// This module imports nothing of herdr-app: main.js passes its parts in `ui`.
import { SCREEN_KEY_CONTEXT, TAB_NEXT, TAB_PREV, screenKey, tabKey } from "./conversation.js";
import { COST_START, COST_WIDE_FROM, DAYS_NARROW, DAYS_WIDE, TASKS_STEP, barPieces, costReduce, costTask, costWords, dayPage, dayTable, indexCostTasks, legendOf, readCostRounds, readCostTask, readDays } from "./cost.js";
import { costColor, groundColor, pagerPaint } from "./look.js";
import { SPACE, card, emptyBox, pressable } from "./parts.js";
import { createWaker, screenOf } from "./settings.js";
import { staleWords } from "./stale.js";

/** The height of the largest day's bar, in px. */
const BAR_HIGH = 180;
const BAR_WIDE = 28;
/** The empty box's height where nothing says how much is missing, and the least that is seen as a box. */
const BOX_HIGH = 14;
const BOX_LOW = 4;

export class CostWindow {
  constructor(view, props, ui, cx) {
    this.view = view;
    this.ui = ui;
    this.overlay = props.overlay;
    this.screen = screenOf(props.cost);
    this.closed = false;
    this.width = null;
    this.at = COST_START;
    this.controls = [];
    this.cursor = 0;
    this.aim = null;
    // What was read of the model drawn (kept()).
    this.memory = null;
    view.focus = cx.focus_handle();
    if (this.screen === null) {
      this.closed = true;
      ui.closeOverlay(this.overlay);
      return;
    }
    this.screen.costWindows.push(this);
    this.waker = createWaker();
    cx.spawn(async (cx) => {
      for (;;) {
        await this.waker.wait();
        if (this.closed) return;
        cx.notify();
      }
    });
    view.focus.focus();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.waker.wake();
    this.screen.costWindows = this.screen.costWindows.filter((d) => d !== this);
  }

  shut() {
    this.ui.closeOverlay(this.ui.props()?.overlay ?? this.overlay);
  }

  press(id, cx) {
    if (id === "cost-close") return this.shut();
    const next = costReduce(this.at, id);
    if (next === null) return;
    this.at = next;
    // The keys' border stays on the control pressed, wherever it is now.
    this.aim = id;
    cx.notify();
  }

  key(e, cx) {
    const name = e && typeof e.key === "string" ? e.key : "";
    if (name === "escape") {
      cx.stop_propagation();
      return this.shut();
    }
    const got = screenKey({ focused: this.view.focus.is_focused(), controls: this.controls, cursor: this.cursor, key: name });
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

  // A control the keys reach.
  control(id, label, selected = false) {
    const i = this.controls.length;
    this.controls.push({ id });
    if (this.aim === id) {
      this.cursor = i;
      this.aim = null;
    }
    const cursor = this.view.focus.is_focused() && i === this.cursor;
    return this.view.button(id, label, (cx) => this.press(id, cx), selected, cursor, true);
  }

  // A control that is as large with the keys' border as without it, so that
  // nothing beside or below it moves when the keys come or go.
  steady(id, label, selected = false) {
    const i = this.controls.length;
    const el = this.control(id, label, selected);
    const paint = pagerPaint(this.t, true, this.view.focus.is_focused() && i === this.cursor);
    return el.px(paint.px).py(paint.py);
  }

  // One of the two buttons that move the period. With no further days it is
  // drawn faint in its place: no id, no press, and the keys pass it by.
  pager(id, label, live) {
    if (live) return this.steady(id, label);
    const paint = pagerPaint(this.t, false);
    return pressable(this.ui.div(), paint).min_w(0).px(paint.px).py(paint.py).text_color(paint.text).child(label);
  }

  // An amount: red where it cannot be read, grey for none, else the ink.
  amount(s) {
    const t = this.t;
    return this.ui.div().flex_none().text_color(s.mark !== null ? t.blocked : s.none ? t.muted : t.foreground).child(s.text);
  }

  // The square of a colour of the bar beside its name.
  named(color, words) {
    const { div, h_flex } = this.ui;
    return h_flex().min_w(0).gap(SPACE.label).items_center().child(div().flex_none().w(10).h(10).bg(costColor(color, this.t))).child(div().min_w(0).child(words));
  }

  // An entry under a thin line.
  ruled(el) {
    const { div, v_flex } = this.ui;
    return v_flex().w_full().gap(SPACE.rows).child(div().w_full().h(1).bg(this.t.border)).child(el);
  }

  notes(s) {
    return s.notes.map((n) => this.view.line(n, this.t.muted));
  }

  // What has been read of the model drawn, so that no draw reads it again.
  // Every read of makiba's gives a new model object, which starts with nothing.
  kept() {
    const model = this.screen.state.model;
    if (this.memory === null || this.memory.model !== model) this.memory = { model, cards: new Map(), rounds: new Map() };
    return this.memory;
  }

  // ---- By day.

  column(day, top) {
    const { div, v_flex } = this.ui;
    const t = this.t;
    const s = day.total;
    const small = (words, color) => div().text_size(11).text_color(color).child(words);
    // From the top down: the box of what is not known, the rest, reviews,
    // the secretary, the workers. The three pieces of the rest touch.
    const got = barPieces(day, top, BAR_HIGH);
    const pieces = got.pieces.reverse();
    // The empty box: of one height for what has no number; for the part of a
    // known amount that cannot be read, as high as that part.
    const box = s.partial ? Math.max(BOX_HIGH, got.rest) : day.gap ? Math.max(BOX_LOW, got.rest) : 0;
    const groups = [];
    for (const p of pieces) {
      const last = groups[groups.length - 1];
      if (last !== undefined && last.color === p.color) last.pieces.push(p);
      else groups.push({ color: p.color, pieces: [p] });
    }
    const bar = v_flex()
      .h(BAR_HIGH + 72)
      .w_full()
      .justify_end()
      .items_center()
      .gap(SPACE.lines)
      .child(small(s.none ? this.w.noCalls : s.amount ?? this.w.unknown, s.none ? t.muted : t.foreground))
      .children(s.partial && s.drawn !== null ? [small(this.w.plus, t.muted)] : [])
      .child(
        v_flex().children(box > 0 ? [emptyBox(div(), t).w(BAR_WIDE).h(box)] : []).children(
          groups.map((g, i) =>
            v_flex().children(
              g.pieces.map((p, k) =>
                div()
                  .w(BAR_WIDE)
                  .h(p.h)
                  .bg(costColor(g.color, t))
                  // The line between two colours is cut out of the lower one,
                  // so that it adds no height; a low piece goes without.
                  .when(i > 0 && k === 0 && p.h > 2 * SPACE.lines, (el) => el.child(div().w_full().h(SPACE.lines).bg(t.background ?? t.surface))),
              ),
            ),
          ),
        ),
      );
    return this.control(`cost-day:${day.key}`, v_flex().w_full().items_center().gap(SPACE.rows).child(bar).child(div().w_full().h(1).bg(t.muted)).child(small(day.short, t.muted)), this.at.day === day.key)
      .flex_1()
      .min_w(0)
      .px(SPACE.hair);
  }

  opened(day) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    return v_flex()
      .w_full()
      .gap(SPACE.pieces)
      .child(
        h_flex().justify_between().gap(SPACE.blocks).child(div().font_semibold().child(day.label)).child(div().font_semibold().child(this.amount(day.total))),
      )
      .children(this.notes(day.total))
      .children(
        day.total.none
          ? []
          : day.parts.map((p) =>
              v_flex()
                .gap(SPACE.lines)
                .child(h_flex().justify_between().gap(SPACE.blocks).child(this.named(p.color, p.label)).child(this.amount(p)))
                .children(this.notes(p).map((n) => div().pl(SPACE.cards).child(n))),
            ),
      );
  }

  // The same numbers: a row a day, the newest first, all six parts by name.
  table(days) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    const { heads, rows } = dayTable(days, this.w);
    if (!this.wide) {
      return v_flex()
        .gap(SPACE.pieces)
        .children(
          rows.map((d) =>
            this.ruled(
              v_flex()
                .gap(SPACE.lines)
                .child(h_flex().justify_between().gap(SPACE.blocks).child(d.label).child(this.amount(d.total)))
                .children(
                  d.total.none
                    ? []
                    : [
                        h_flex()
                          .flex_wrap()
                          .gap_x(SPACE.blocks)
                          .gap_y(SPACE.lines)
                          .text_size(12)
                          .text_color(t.muted)
                          .children(d.parts.map((p) => h_flex().flex_none().gap(SPACE.rows).child(p.label).child(this.amount(p)))),
                      ],
                ),
            ),
          ),
        );
    }
    const cell = (x, last = false) => h_flex().flex_1().min_w(0).justify_end().items_start().when(last, (el) => el.font_semibold()).child(x);
    const row = (first, cells) => h_flex().items_start().gap(SPACE.pieces).child(div().w(92).flex_none().child(first)).children(cells);
    return v_flex()
      .gap(SPACE.rows)
      .text_size(12)
      .child(row(this.w.day, [cell(this.w.total, true), ...heads.map((x) => cell(div().min_w(0).child(x)))]).text_color(t.muted))
      .children(rows.map((d) => this.ruled(row(d.label, [cell(this.wrapped(d.total), true), ...d.parts.map((p) => cell(this.wrapped(p)))]))));
  }

  // An amount in a narrow cell: what marks it stands under it.
  wrapped(s) {
    const { v_flex, div } = this.ui;
    if (!s.partial || s.drawn === null) return this.amount(s);
    return v_flex().items_end().child(div().child(s.amount)).child(div().text_size(11).text_color(this.t.muted).child(this.w.plus));
  }

  byDay(usage) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    const w = this.w;
    const memory = this.kept();
    if (memory.days === undefined) {
      memory.days = readDays(usage, w);
      memory.legend = memory.days === null ? [] : legendOf(memory.days.days, w);
    }
    const read = memory.days;
    if (read === null) return [card(v_flex(), t).child(w.noDays)];
    const marks = read.marks.map((m) => this.view.line(m, t.blocked));
    // An empty list: no day has a call. With marks alone, they say what is wrong.
    if (read.days.length === 0) return marks.length > 0 ? marks : [card(v_flex(), t).child(w.noCalls)];
    const page = dayPage(read.days, this.at.back, this.wide ? DAYS_WIDE : DAYS_NARROW);
    this.at = { ...this.at, back: page.back };
    // A press that reached an end leaves the keys' border on the other button.
    if (this.aim === "cost-older" && !page.older) this.aim = "cost-newer";
    else if (this.aim === "cost-newer" && !page.newer) this.aim = "cost-older";
    const top = Math.max(0, ...page.days.map((d) => d.total.drawn ?? 0));
    const open = page.days.find((d) => d.key === this.at.day) ?? null;
    // Said only of calls makiba left out; a total that cannot be read has its mark above.
    const partial = page.days.some((d) => d.total.left > 0);
    return [
      ...marks,
      card(v_flex(), t)
        .gap(SPACE.blocks)
        .child(
          h_flex()
            .flex_wrap()
            .justify_between()
            .gap(SPACE.pieces)
            .child(div().font_semibold().child(w.span(page.days[0].label, page.days[page.days.length - 1].label)))
            .child(
              h_flex()
                .gap(SPACE.label)
                .child(this.pager("cost-older", `‹ ${w.older}`, page.older))
                .child(this.pager("cost-newer", `${w.newer} ›`, page.newer)),
            ),
        )
        .child(h_flex().flex_wrap().gap_x(SPACE.cards).gap_y(SPACE.rows).children(memory.legend.map((x) => this.named(x.color, x.words))))
        .child(h_flex().w_full().items_end().gap(SPACE.lines).children(page.days.map((d) => this.column(d, top))))
        .children(partial ? [this.view.line(w.markMeans, t.muted)] : [])
        .children(page.days.some((d) => d.gap && !d.total.partial) ? [this.view.line(w.gapMeans, t.muted)] : []),
      ...(open === null ? [] : [card(v_flex(), t).child(this.opened(open))]),
      card(v_flex(), t)
        .gap(SPACE.blocks)
        .child(h_flex().child(this.control("cost-table", `${this.at.table ? "▾" : "▸"} ${w.table}`)))
        .children(this.at.table ? [this.table(page.days)] : []),
    ];
  }

  // ---- By task.

  // "words amount".
  piece(words, s) {
    const { h_flex, div } = this.ui;
    return h_flex().flex_none().gap(SPACE.label).child(div().text_color(this.t.muted).child(words)).child(this.amount(s));
  }

  // Pieces side by side, wrapping.
  row(list) {
    return this.ui.h_flex().flex_wrap().gap_x(SPACE.cards).gap_y(SPACE.lines).children(list);
  }

  pieces(list) {
    return this.row(list.map(([words, s]) => this.piece(words, s)));
  }

  rounds(task) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    const w = this.w;
    if (task.rounds === null) return [this.view.line(w.noRoles, t.muted)];
    const line = (head, state, list) =>
      this.ruled(
        v_flex()
          .gap(SPACE.lines)
          .child(h_flex().gap(SPACE.pieces).child(div().child(head)).children(state === null ? [] : [div().text_color(t.muted).child(state)]))
          .children(list.length === 0 ? [] : [this.pieces(list)]),
      );
    const { first } = task;
    return [
      this.ruled(this.firstWork(first)),
      ...task.rounds.map((r) => line(r.name, r.running ? `● ${r.state}` : r.state, [...(r.spent === null ? [] : [[r.spent, r.before]]), [r.reviewed, r.review]])),
      ...(task.since === null ? [] : [line(w.after, null, [[w.work, task.since]])]),
      ...(task.other === null ? [] : [this.ruled(this.piece(w.other, task.other))]),
      ...this.off(task),
    ];
  }

  // That the amounts drawn do not add up to the task's, and by how much.
  off(task) {
    return task.off === null ? [] : [this.view.line(task.off, this.t.blocked)];
  }

  // The work up to the first review; with no review yet, one phrase that says
  // so and holds the work so far.
  firstWork(first) {
    const { div } = this.ui;
    if (first.reviewed) return this.piece(this.w.first, first.sum);
    return div().text_color(first.sum.mark !== null ? this.t.blocked : this.t.foreground).child(this.w.noRounds(first.sum.text));
  }

  // A task's amounts by what they were spent on. They add up to the task's, so
  // none of them is a part of another. An open task has its rounds instead, if
  // makiba gives them.
  split(task) {
    if (task.rounds !== null) return [];
    const w = this.w;
    const piece = (words, s) => (s === null ? [] : [this.piece(words, s)]);
    const list = [
      ...(task.first === null ? [] : [this.firstWork(task.first)]),
      ...piece(w.work, task.work),
      ...piece(w.later, task.later),
      ...piece(w.reviews, task.reviews),
      ...piece(w.other, task.other),
    ];
    return list.length === 0 ? [] : [this.row(list), ...this.off(task)];
  }

  // What cannot be read on a task's card, each once: the first work's mark
  // may be among those of the rounds already.
  marks(task) {
    const own = task.first?.sum.mark ?? null;
    return own === null || task.marks.includes(own) ? task.marks : [...task.marks, own];
  }

  byTask(usage) {
    const { div, v_flex, h_flex } = this.ui;
    const t = this.t;
    const w = this.w;
    const memory = this.kept();
    if (memory.tasks === undefined) memory.tasks = indexCostTasks(usage, memory.model);
    const read = memory.tasks;
    if (read === null) return [card(v_flex(), t).child(w.noTasks)];
    const shown = read.tasks.slice(0, this.at.tasks);
    const left = read.tasks.length - shown.length;
    const once = (map, task, reader) => map.get(task.key) ?? map.set(task.key, reader(task, w)).get(task.key);
    return [
      ...read.marks.map((m) => this.view.line(m, t.blocked)),
      this.view.line(w.tasksShown(shown.length, read.tasks.length), t.muted),
      ...shown.map((task) => {
        const open = this.at.task === task.key;
        // The rounds, and what cannot be read in them, of the open task alone.
        const k = costTask(task, once(memory.cards, task, readCostTask), open ? once(memory.rounds, task, readCostRounds) : null, w);
        const head = h_flex()
          .w_full()
          .items_start()
          .gap(SPACE.blocks)
          .child(div().flex_none().text_color(t.muted).child(open ? "▾" : "▸"))
          .child(div().flex_1().min_w(0).font_semibold().child(k.title))
          .child(div().flex_none().font_semibold().child(this.amount(k.total)));
        return card(v_flex(), t)
          .gap(SPACE.label)
          .child(this.control(`cost-task:${k.key}`, head, open).w_full())
          .children(k.detail === null ? [] : [div().text_size(12).text_color(t.muted).child(k.detail)])
          .children(this.split(k))
          .children(this.marks(k).map((m) => this.view.line(m, t.blocked)))
          .children(this.notes(k.total))
          .children(open ? this.rounds(k) : []);
      }),
      ...(left > 0 ? [h_flex().child(this.control("cost-more", w.moreTasks(Math.min(left, TASKS_STEP))))] : []),
    ];
  }

  body() {
    const { v_flex } = this.ui;
    const s = this.screen.state;
    if (s.phase !== "ok") {
      this.memory = null;
      return [card(v_flex(), this.t).child(this.w.notRead)];
    }
    const usage = s.model.usage;
    if (usage === undefined || usage === null) return [card(v_flex(), this.t).child(this.w.absent)];
    return this.at.view === "day" ? this.byDay(usage) : this.byTask(usage);
  }

  // Which place the control just pressed has now is known only once the
  // controls are counted, and the ones before it are drawn by then: so a
  // render after a press draws again, with the keys' border on that one alone.
  render() {
    const pressed = this.aim !== null;
    const root = this.draw();
    if (!pressed) return root;
    this.aim = null;
    return this.draw();
  }

  draw() {
    const { div, v_flex, h_flex, scrollWithBar } = this.ui;
    const t = this.ui.theme();
    this.t = t;
    this.controls = [];
    if (this.screen === null) return div();
    const s = this.screen.state;
    const w = costWords(s.model ?? this.screen.lastShown?.model);
    this.w = w;
    this.wide = (this.width ?? COST_WIDE_FROM) >= COST_WIDE_FROM;
    const held = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
    const given = s.phase === "ok" && s.model.usage != null;
    const root = v_flex()
      .id("cost-root")
      .track_focus(this.view.focus)
      .tab_index(0)
      .key_context(SCREEN_KEY_CONTEXT)
      .on_action(TAB_NEXT, (_e, cx) => this.tab(false, cx))
      .on_action(TAB_PREV, (_e, cx) => this.tab(true, cx))
      .on_key_down((e, cx) => this.key(e, cx))
      .on_size_change((size, cx) => {
        this.width = size && typeof size.width === "number" ? size.width / this.ui.zoom() : null;
        cx.notify();
      })
      .size_full()
      .p(SPACE.cards)
      .gap(SPACE.cards)
      .bg(groundColor(t))
      .text_color(t.foreground)
      // The head drags the window; its buttons do not.
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .gap(SPACE.pieces)
          .child(div().font_semibold().child(w.title))
          .child(held(h_flex()).child(this.steady("cost-close", w.close))),
      )
      .children(
        given
          ? [
              h_flex()
                .flex_wrap()
                .items_center()
                .gap(SPACE.blocks)
                .child(held(h_flex()).gap(SPACE.label).child(this.steady("cost-by-day", w.byDay, this.at.view === "day")).child(this.steady("cost-by-task",w.byTask, this.at.view === "task")))
                .child(this.view.line(this.basis(s.model.usage, w), t.foreground)),
            ]
          : [],
      )
      .children(s.phase === "ok" && s.stale ? [this.view.line(staleWords(s.stale), t.muted)] : [])
      .child(
        held(v_flex())
          .flex_1()
          .min_h_0()
          .child(scrollWithBar("cost-scroll", v_flex().id("cost-scroll").flex_1().min_h_0().gap(SPACE.cards).overflow_y_scroll().children(this.body()))),
      );
    if (!(this.cursor < this.controls.length)) this.cursor = 0;
    return root;
  }

  // What the amounts are: makiba's words on the first sum that has them.
  basis(usage, w) {
    const memory = this.kept();
    if (memory.basis === undefined) {
      const has = (x) => typeof x?.price_basis_words === "string" && x.price_basis_words !== "";
      const first = (list) => (Array.isArray(list) ? list.find(has) : undefined);
      memory.basis = (first(usage.days) ?? first(usage.tasks))?.price_basis_words ?? w.basis;
    }
    return memory.basis;
  }
}

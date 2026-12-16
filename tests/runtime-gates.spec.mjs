/**
 * Gates and walks (v0.92.0) — the three runtime rules W-E1 settled, before
 * the exported page becomes the conformance oracle (E3.1 step 0).
 *
 *   SHOWN IS SHOWN — conditional text is asked once, when the walk down
 *   the scene reaches it. A line said in a conversation below does not take
 *   back, or bring in, text already read above it.
 *
 *   EVERY GATE COUNTS — a Conditional nested in another Conditional, a
 *   callout or a list is asked like any other. It used to reach the reader
 *   through the static HTML pass, which never read its conditions.
 *
 *   SELF-LOOP — a choice that leads back into the same scene keeps the
 *   VISIT (what was said, which conversations closed: the store keeps the
 *   same scene id, so Play Mode never reset it, and the page agreed) and
 *   starts a new WALK (every gate is asked again, against the values the
 *   choice just set). Play Mode decided this; the spec follows it.
 *
 * CHECKED TWICE, in Play Mode and in the exported page, from one story,
 * with one script, because the rules are written twice. Every check names
 * which runtime it read.
 */

const T = (text) => ({ type: "text", text });
const P = (text, id) => ({ type: "paragraph", attrs: { lineId: id }, content: [T(text)] });
const gate = (id, conditions, content) => ({
  type: "conditionalBlock",
  attrs: { blockId: id, conditions },
  content,
});
const nerve = (comparator, value) => ({ id: `c-n-${comparator}-${value}`, variableId: "v-nerve", comparator, value });
const flagOn = { id: "c-flag", variableId: "v-flag", comparator: "eq", value: true };

/** The scene the whole spec walks. Every marker word is unique. */
function hallDoc() {
  return {
    type: "doc",
    content: [
      P("HALL-OPENS", "p-hall"),
      gate("g-late", [nerve("gte", 1)], [P("ABOVE-LATE", "p-late")]),
      gate("g-early", [nerve("lt", 1)], [P("ABOVE-EARLY", "p-early")]),
      {
        type: "callout",
        content: [
          P("CALLOUT-PLAIN", "p-cplain"),
          gate("g-cshut", [flagOn], [P("CALLOUT-GATED-SHUT", "p-cshut")]),
          gate("g-copen", [nerve("eq", 0)], [P("CALLOUT-GATED-OPEN", "p-copen")]),
        ],
      },
      gate("g-outer", [nerve("lt", 1)], [
        P("OUTER-OPEN", "p-outer"),
        gate("g-inshut", [flagOn], [P("INNER-SHUT", "p-inshut")]),
        gate("g-inopen", [nerve("eq", 0)], [P("INNER-OPEN", "p-inopen")]),
      ]),
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [P("LIST-PLAIN", "p-lplain"), gate("g-lshut", [flagOn], [P("LIST-SHUT", "p-lshut")])],
          },
        ],
      },
      {
        type: "dialogueBlock",
        attrs: { blockId: "blk-gates" },
        content: [
          {
            type: "dialogueLine",
            attrs: {
              lineId: "l-brave", speaker: "@player", reply: "BRAVE-REPLY", replySpeaker: null, after: "stay",
              targetSceneId: null, repeatable: false, conditions: [],
              actions: [{ id: "a-n", variableId: "v-nerve", operation: "set", value: 1 }],
              whenUnmet: "hide", lockReason: "", style: null,
            },
            content: [T("Be brave.")],
          },
          {
            type: "dialogueLine",
            attrs: {
              lineId: "l-done", speaker: "@player", reply: "DONE-REPLY", replySpeaker: null, after: "end",
              targetSceneId: null, repeatable: false, conditions: [], actions: [],
              whenUnmet: "hide", lockReason: "", style: null,
            },
            content: [T("That is all.")],
          },
        ],
      },
      gate("g-below", [nerve("gte", 1)], [P("BELOW-BRAVE", "p-below")]),
      {
        type: "choiceBlock",
        attrs: { blockId: "blk-again" },
        content: [
          {
            type: "choiceOption",
            attrs: {
              optionId: "o-again", targetSceneId: "hall",
              actions: [{ id: "a-f", variableId: "v-flag", operation: "set", value: true }],
              conditions: [], whenUnmet: "hide", lockReason: "", style: null, speaker: null,
            },
            content: [T("Look again.")],
          },
        ],
      },
    ],
  };
}

const VARIABLES = [
  { id: "v-nerve", name: "nerve", type: "number", defaultValue: 0 },
  { id: "v-flag", name: "flag", type: "boolean", defaultValue: false },
];

const MARKERS = [
  "ABOVE-LATE", "ABOVE-EARLY", "CALLOUT-PLAIN", "CALLOUT-GATED-SHUT", "CALLOUT-GATED-OPEN",
  "OUTER-OPEN", "INNER-SHUT", "INNER-OPEN", "LIST-PLAIN", "LIST-SHUT", "BELOW-BRAVE",
];

export default async function run({ api, check, openExported }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ── seed: one new scene beside the seed's, so the editor (on s1) never
  //    writes over it — the store is this scene's only writer here.
  await api(
    ({ doc, variables }) => {
      const store = window.__scriareProjectStore;
      const project = store.getState().project;
      const hall = { id: "hall", title: "The Hall", content: doc, position: { x: 0, y: 400 }, frameId: null, order: 9 };
      store.setState({
        project: {
          ...project,
          variables,
          startSceneId: "hall",
          scenes: [...project.scenes, hall],
          content: [
            ...project.content,
            { id: "hall", kind: "leaf", category: "story", parentId: null, order: 9, refType: "scene" },
          ],
        },
      });
    },
    { doc: hallDoc(), variables: VARIABLES },
  );
  await wait(200);

  /* ── the two readers ──────────────────────────────────────────── */

  const seen = (text) => Object.fromEntries(MARKERS.map((m) => [m, text.includes(m)]));

  const playRead = () =>
    api(() => {
      const root = document.querySelector("[data-play-root]");
      if (!root) return null;
      return {
        text: root.innerText,
        offered: [...root.querySelectorAll("button[data-dialogue-line]")].map((el) => el.dataset.dialogueLine),
      };
    });
  const playSay = async (id) => {
    await api((lineId) => document.querySelector(`[data-play-root] button[data-dialogue-line="${lineId}"]`)?.click(), id);
    await wait(250);
  };
  const playChoose = async (label) => {
    await api((l) => {
      const b = [...document.querySelectorAll("[data-play-root] button.scriare-choice")].find((x) => x.textContent.includes(l));
      b?.click();
    }, label);
    await wait(300);
  };

  // ── Play Mode ─────────────────────────────────────────────────────
  await api(() => window.__scriareProjectStore.getState().startPlay());
  for (let i = 0; i < 20; i += 1) {
    if (await api(() => Boolean(document.querySelector("[data-play-root] [data-dialogue]")))) break;
    await wait(120);
  }
  const play = [];
  play.push(await playRead());
  await playSay("l-brave");
  play.push(await playRead());
  await playSay("l-done");
  play.push(await playRead());
  await playChoose("Look again.");
  play.push(await playRead());
  // Restart lands on the scene the reader is already in: a new VISIT.
  await api(() => window.__scriareProjectStore.getState().restartPlay());
  await wait(300);
  const playRestarted = await playRead();
  await api(() => window.__scriareProjectStore.getState().exitPlay());
  await wait(150);

  // ── the exported page ─────────────────────────────────────────────
  const html = await api(() => {
    const X = window.__scriareExport;
    return X.buildExportHtml(X.buildExportStory(window.__scriareProjectStore.getState().project));
  });
  const pageWin = await openExported(html);
  await pageWin.evaluate(() => localStorage.clear());
  await pageWin.reload();
  const pageRead = () =>
    pageWin.evaluate(() => ({
      text: document.querySelector(".scriare-page").innerText,
      offered: [...document.querySelectorAll("button[data-dialogue-line]")].map((el) => el.dataset.dialogueLine),
    }));
  const pageSay = async (id) => {
    await pageWin.evaluate((lineId) => document.querySelector(`button[data-dialogue-line="${lineId}"]`)?.click(), id);
  };
  const pageChoose = async (label) => {
    await pageWin.evaluate((l) => {
      [...document.querySelectorAll("button.scriare-choice")].find((x) => x.textContent.includes(l))?.click();
    }, label);
  };
  const page = [];
  page.push(await pageRead());
  await pageSay("l-brave");
  page.push(await pageRead());
  await pageSay("l-done");
  page.push(await pageRead());
  await pageChoose("Look again.");
  page.push(await pageRead());
  await pageWin.evaluate(() => document.getElementById("scriare-restart").click());
  const pageRestarted = await pageRead();

  /* ── the same checks, over both ───────────────────────────────── */

  for (const [who, states] of [["Play Mode", play], ["the page", page]]) {
    const ok = states.every(Boolean);
    check(`${who}: the walk was read at all four beats`, ok);
    if (!ok) continue;
    const [entry, afterBrave, afterDone, looped] = states.map((s) => seen(s.text));
    const show = (s) => Object.entries(s).filter(([, v]) => v).map(([k]) => k).join(" ");

    // EVERY GATE COUNTS — on entry, nerve 0, flag false.
    check(
      `${who}: EVERY GATE COUNTS — a shut Conditional inside a callout is not drawn`,
      entry["CALLOUT-PLAIN"] && !entry["CALLOUT-GATED-SHUT"] && entry["CALLOUT-GATED-OPEN"],
      show(entry),
    );
    check(
      `${who}: EVERY GATE COUNTS — a shut Conditional inside an open one is not drawn`,
      entry["OUTER-OPEN"] && !entry["INNER-SHUT"] && entry["INNER-OPEN"],
      show(entry),
    );
    check(
      `${who}: EVERY GATE COUNTS — a shut Conditional inside a list item is not drawn`,
      entry["LIST-PLAIN"] && !entry["LIST-SHUT"],
      show(entry),
    );
    check(
      `${who}: the page waits — nothing below the open conversation yet`,
      !entry["BELOW-BRAVE"] && !states[0].text.includes("Look again."),
      show(entry),
    );

    // SHOWN IS SHOWN — "Be brave." set nerve to 1 while the conversation
    // is still open. Nothing above it may change.
    check(
      `${who}: SHOWN IS SHOWN — text already read is not taken back when a line changes a variable`,
      afterBrave["ABOVE-EARLY"] && afterBrave["CALLOUT-GATED-OPEN"] && afterBrave["OUTER-OPEN"] && afterBrave["INNER-OPEN"],
      show(afterBrave),
    );
    check(
      `${who}: SHOWN IS SHOWN — text the walk passed shut is not brought in either`,
      !afterBrave["ABOVE-LATE"],
      show(afterBrave),
    );
    check(
      `${who}: ...and a gate BELOW the conversation is asked when the walk reaches it, with the new value`,
      afterDone["BELOW-BRAVE"] && afterDone["ABOVE-EARLY"] && !afterDone["ABOVE-LATE"],
      show(afterDone),
    );

    // SELF-LOOP — "Look again." sets flag and leads back to the Hall.
    check(
      `${who}: SELF-LOOP is a new walk — every gate asked again with the values the choice set`,
      looped["ABOVE-LATE"] && !looped["ABOVE-EARLY"] && looped["CALLOUT-GATED-SHUT"] &&
        !looped["CALLOUT-GATED-OPEN"] && !looped["OUTER-OPEN"] && !looped["INNER-SHUT"] && looped["LIST-SHUT"],
      show(looped),
    );
    check(
      `${who}: SELF-LOOP keeps the visit — the closed conversation stays closed and offers nothing`,
      states[3].offered.length === 0 && looped["BELOW-BRAVE"],
      `offered ${JSON.stringify(states[3].offered)}`,
    );
  }

  for (const [who, restarted] of [["Play Mode", playRestarted], ["the page", pageRestarted]]) {
    check(
      `${who}: RESTART on the same scene is a new visit — the conversation is on offer again`,
      Boolean(restarted) && restarted.offered.includes("l-brave") && restarted.offered.includes("l-done"),
      `offered ${JSON.stringify(restarted?.offered)}`,
    );
  }

  // The two runtimes, side by side: the same markers at every beat.
  const agree = play.every((s, i) => s && page[i] && JSON.stringify(seen(s.text)) === JSON.stringify(seen(page[i].text)));
  check(
    "Play Mode and the page show the same text at every beat of the walk",
    agree,
    agree ? "" : play.map((s, i) => `${i}: play ${JSON.stringify(seen(s?.text ?? ""))} page ${JSON.stringify(seen(page[i]?.text ?? ""))}`).join(" | "),
  );

  // Hand the workspace back: the next spec seeds over this one.
  await api(() => {
    const store = window.__scriareProjectStore;
    const project = store.getState().project;
    store.setState({
      project: {
        ...project,
        startSceneId: "s1",
        scenes: project.scenes.filter((s) => s.id !== "hall"),
        content: project.content.filter((c) => c.id !== "hall"),
      },
    });
  });
}

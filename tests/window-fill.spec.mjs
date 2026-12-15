import { readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * THE WINDOW IS FILLED, OR IT SCROLLS (v0.90.0).
 *
 * Maximized, the Welcome screen put its whole composition against the top
 * edge and left a little over half the window black underneath it, and Play
 * Mode did the same with about a third. Both now centre their content while
 * it fits and behave exactly as they always did once it does not.
 *
 * WHAT IS WORTH ASSERTING. Not "is it centred" on its own — that is one
 * line of CSS and a screenshot would show it. The thing that can actually
 * hurt somebody is the OTHER half: the classic way to centre a scrolling
 * column is `justify-content: center`, which keeps centring after the
 * content outgrows its container and pushes the first line up out of reach,
 * where no amount of scrolling gets it back. Auto margins do not do that,
 * because they resolve to zero once there is no free space to share.
 *
 * So this spec resizes the real window — small enough to overflow, tall
 * enough to centre — and in the small case asserts the thing a reader would
 * lose: THE TOP OF THE CONTENT IS STILL REACHABLE. That check is red for
 * the `justify-center` version and green for this one, which is the only
 * reason it is here.
 */
export default async function run({ page, api, check, seedProject, app }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");

  /**
   * Resize the real window, and prove the resize landed before measuring.
   *
   * THE WINDOW THIS PAGE IS IN, not the first one Electron lists (v0.91.2).
   * The suite opens a hidden window of its own for exported pages, and once
   * the export specs have run, `getAllWindows()` can hand that one back
   * first. This spec then resized a window nobody was looking at, and in a
   * full run the app stayed at 800px: four checks red with nothing wrong,
   * green again whenever this spec ran on its own. kit.spec.mjs found the
   * same trap and uses `app.browserWindow(page)`, which is what this does.
   */
  const appWindow = await app.browserWindow(page);
  const resize = async (w, h) => {
    await appWindow.evaluate((win, size) => win.setSize(size.w, size.h), { w, h });
    await wait(450);
    return page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));
  };

  const original = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));

  /** Where a column sits inside its own scroll container. */
  const boxes = (containerSel, columnSel) =>
    page.evaluate(
      ([cs, ls]) => {
        const box = document.querySelector(cs);
        const col = document.querySelector(ls);
        if (!box || !col) return null;
        const b = box.getBoundingClientRect();
        const c = col.getBoundingClientRect();
        const style = getComputedStyle(box);
        return {
          above: Math.round(c.top - b.top),
          // From the SCROLL ORIGIN rather than the visible top (v0.91.2). A
          // box the browser has scrolled (scroll anchoring does it on its own
          // as the window shrinks) shows its column above the visible top by
          // exactly its scrollTop, and that is not content lost: it is
          // content scrolled past. Measured visibly, the shelf failed one run
          // in a full suite at -44px with nothing wrong.
          aboveOrigin: Math.round(c.top - b.top + box.scrollTop),
          below: Math.round(b.bottom - c.bottom),
          overflowing: box.scrollHeight > box.clientHeight + 1,
          scrollTop: box.scrollTop,
          padTop: Math.round(parseFloat(style.paddingTop)),
          padBottom: Math.round(parseFloat(style.paddingBottom)),
          colHeight: Math.round(c.height),
          boxHeight: Math.round(b.height),
          boxBottom: Math.round(b.bottom),
          display: style.display,
          direction: style.flexDirection,
        };
      },
      [containerSel, columnSel],
    );

  // ── 1–2. the Welcome screen, in BOTH of its states ───────────────────
  //
  // The Welcome is two different layouts: the shelf, when Recent Projects
  // has stories in it, and the empty screen a first launch sees. Until
  // v0.91.2 this spec measured whichever one the machine running it
  // happened to show, and named neither. On every machine whose recent
  // list was not empty it measured the shelf, and the empty screen (still
  // on justify-center with no scroll container, so a short window cut its
  // cards off) went unmeasured. W-E0 ran it with an empty list and got
  // "column not found".
  // Now the spec sets each state itself and says which one every number
  // belongs to.
  //
  // The shelf needs one real story in Recent Projects. Added the way
  // opening a file adds it (project:openPath), written to the temp folder,
  // and taken back out at the end, as welcome.spec.mjs does.
  const tempDir = await app.evaluate(({ app: a }) => a.getPath("temp"));
  const sep = tempDir.includes("\\") ? "\\" : "/";
  const storyFile = `${tempDir}${sep}scriare-window-fill-${Date.now()}.scriare`;
  const now = new Date().toISOString();
  await writeFile(
    storyFile,
    JSON.stringify({
      name: "Window Fill",
      createdAt: now,
      updatedAt: now,
      scenes: [
        {
          id: "s1",
          title: "Window Fill",
          order: 0,
          position: { x: 0, y: 0 },
          content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "It fits." }] }] },
        },
      ],
      content: [{ id: "s1", kind: "leaf", category: "story", parentId: null, order: 0, refType: "scene" }],
      favorites: [],
      variables: [],
      entities: [],
      startSceneId: "s1",
    }),
    "utf-8",
  );
  const priorList = await api(() => window.__scriareProjectStore.getState().recentProjects ?? []);
  const shelfList = await api(async (file) => (await window.api.project.openPath(file)).recent ?? [], storyFile);

  /** Put the Welcome in one state and say which, rather than assume it. */
  const showWelcome = async (list) => {
    await api((l) => {
      window.__scriareProjectStore.setState({ project: null, filePath: null, recentProjects: l });
    }, list);
    await wait(400);
    return page.evaluate(() => document.querySelector("[data-screen]")?.getAttribute("data-welcome") ?? null);
  };

  const states = [
    { label: "the shelf", list: shelfList, expect: "stories" },
    { label: "the empty Welcome", list: [], expect: "empty" },
  ];

  let first = true;
  for (const state of states) {
    const shown = await showWelcome(state.list);
    check(
      `${state.label} is what is on screen — the precondition for measuring it`,
      shown === state.expect,
      `data-welcome ${JSON.stringify(shown)}`,
    );

    const tall = await resize(1280, 960);
    if (first) {
      check(
        "the window actually resized — the precondition for every measurement here",
        tall.h > 700,
        `innerHeight ${tall.h}`,
      );
    }

    const wTall = await boxes("main", ".scriare-welcome-column");
    check(
      `${state.label}: its column is inside a flex column`,
      wTall && wTall.display === "flex" && wTall.direction === "column",
      wTall ? `display ${wTall.display}, direction ${wTall.direction}` : "column not found",
    );
    // Free space on each side, INSIDE the padding (v0.91.2). The shelf's
    // padding is deliberately uneven (pt-7, pb-12), so comparing the raw
    // distances to the box edges asked for a centring the layout never
    // promised. Auto margins share out the free space in the content box,
    // and that is what is compared.
    const freeAbove = wTall ? wTall.above - wTall.padTop : null;
    const freeBelow = wTall ? wTall.below - wTall.padBottom : null;
    check(
      `${state.label}: with room to spare it sits in the middle rather than against the top`,
      wTall && !wTall.overflowing && freeAbove > 8 && Math.abs(freeAbove - freeBelow) <= 2,
      wTall
        ? `${freeAbove}px free above, ${freeBelow}px free below (padding ${wTall.padTop}/${wTall.padBottom})`
        : "not measured",
    );

    // Shrinking the window rather than inventing twenty recent projects:
    // what is under test is the content being taller than the box. The
    // height is worked out from what was just measured, so the box ends up
    // a little over half the column's height whatever the state holds: one
    // story on the shelf is short, and a fixed 380px window let it fit.
    const target =
      wTall && tall.h
        ? Math.max(200, tall.h - wTall.boxHeight + Math.round(wTall.colHeight * 0.55))
        : 380;
    const short = await resize(1000, 960 - (tall.h - target));
    if (first) {
      check(
        "the window shrank — the precondition for the overflow case",
        short.h < tall.h - 100,
        `innerHeight ${short.h}`,
      );
    }

    const wShort = await boxes("main", ".scriare-welcome-column");
    check(
      `${state.label}: once the content is taller than the window it stops centring`,
      wShort && wShort.overflowing && wShort.aboveOrigin <= wShort.padTop + 2,
      wShort
        ? `overflowing ${wShort.overflowing}, ${wShort.aboveOrigin}px above (padding ${wShort.padTop})`
        : "not measured",
    );
    // THE CHECK THIS SPEC EXISTS FOR — and it is NOT negative-controlled for
    // the shelf: clipping there needs `justify-center` on the container AND
    // the auto margin gone, two separate edits, and the harness applies one.
    // The source guard at the end of this file is the controlled half.
    check(
      `${state.label}: the top of it is still reachable, which is what centring would have cost`,
      wShort && wShort.aboveOrigin >= 0,
      wShort ? `${wShort.aboveOrigin}px above the scroll origin` : "not measured",
    );
    // THE OTHER WAY TO LOSE CONTENT (v0.91.2), and the one the empty Welcome
    // actually had. With no scroll container, its <main> grew to the height
    // of what it held and ran off the bottom of the window, so the cards
    // were cut off with nothing to scroll. Its top was fine, which is why the
    // check above could not see it. A box that scrolls has to fit in the
    // window first. Negative-controlled: v0.91.0's markup turns this red.
    const vh = await page.evaluate(() => window.innerHeight);
    check(
      `${state.label}: its scroll box ends inside the window, so whatever is past the edge can be scrolled to`,
      wShort && wShort.boxBottom <= vh + 1,
      wShort ? `box ends at ${wShort.boxBottom}px, window is ${vh}px tall` : "not measured",
    );
    first = false;
  }

  // Recent Projects back as it was, on disk and in the store.
  await api((file) => window.api.recent.remove(file), storyFile);
  await rm(storyFile, { force: true });
  await api((l) => window.__scriareProjectStore.setState({ recentProjects: l }), priorList);

  // ── 3. Play Mode, short scene and long ───────────────────────────────
  await resize(1280, 960);
  await seedProject();
  await wait(300);
  const actions = await api(() => {
    const st = window.__scriareProjectStore.getState();
    return { start: typeof st.startPlay, exit: typeof st.exitPlay };
  });
  check(
    "the store still has startPlay and exitPlay — named, not guessed",
    actions.start === "function" && actions.exit === "function",
    JSON.stringify(actions),
  );
  await api(() => window.__scriareProjectStore.getState().startPlay());
  await wait(500);

  const playing = await page.evaluate(() => Boolean(document.querySelector("[data-play-root]")));
  check("Play Mode opened — the precondition", playing);

  if (playing) {
    const pTall = await boxes("[data-play-root] .overflow-y-auto", "[data-play-root] .scriare-scene");
    check(
      "a scene shorter than the window is centred in it",
      pTall && !pTall.overflowing && pTall.above > 0 && Math.abs(pTall.above - pTall.below) <= 3,
      pTall ? `${pTall.above}px above, ${pTall.below}px below` : "not measured",
    );

    await resize(1000, 360);
    const pShort = await boxes("[data-play-root] .overflow-y-auto", "[data-play-root] .scriare-scene");
    check(
      "a scene taller than the window starts at its first line instead",
      pShort && pShort.overflowing && pShort.above <= pShort.padTop + 2 && pShort.above >= 0,
      pShort ? `overflowing ${pShort.overflowing}, ${pShort.above}px above` : "not measured",
    );

    await api(() => window.__scriareProjectStore.getState().exitPlay());
    await wait(300);
  }

  // ── 4. the technique itself, so it cannot quietly become the other one ─
  const [play, welcome] = await Promise.all([
    readFile(join(root, "src/renderer/src/runtime/PlayRuntime.tsx"), "utf8"),
    readFile(join(root, "src/renderer/src/components/welcome/WelcomeScreen.tsx"), "utf8"),
  ]);
  const centringWith = (text) => /justify-center|justify-content:\s*center/.test(text);
  // EVERY <main> in the Welcome, not only the first (v0.91.2). The first is
  // the shelf, and reading only it is how the empty screen kept
  // justify-center through two versions under a check that passed. Read up
  // to the end of the tag, so one <main> is never judged by the next.
  const welcomeMains = [...welcome.matchAll(/<main\s[^>]*>/g)].map((m) => m[0]);
  const clipping = welcomeMains.filter(centringWith).length;
  check(
    "neither surface centres with justify-center, which is the version that clips",
    welcomeMains.length >= 2 &&
      clipping === 0 &&
      !centringWith(play.slice(play.indexOf("overflow-y-auto"), play.indexOf("overflow-y-auto") + 400)),
    `${welcomeMains.length} Welcome <main> tags read, ${clipping} centring with justify-center`,
  );
  check(
    "...and both still carry the auto margin that does the work",
    /my-auto/.test(play) && /my-auto/.test(welcome),
    `PlayRuntime ${/my-auto/.test(play)}, WelcomeScreen ${/my-auto/.test(welcome)}`,
  );

  // ── put it back ──────────────────────────────────────────────────────
  await resize(original.w, original.h);
  await seedProject();
  await wait(250);
  check(
    "the workspace is handed back to the next spec",
    await api(() => Boolean(window.__scriareProjectStore.getState().project)),
  );
}

/**
 * The small builder the conformance stories are written with (E3.1).
 *
 * Every node shape here is the shape the app itself saves (read off
 * tools/build-feature-tour.mjs, which read them off files the app wrote).
 * Every id is minted in the app's NAMED shape (`t_…`, `c_…`, `d_…`, `b_…`,
 * `q_…`, `a_…`) from a per-story counter, so `normalizeProject` — which
 * the generator runs over every story before writing it — has nothing to
 * rename, and opening a story in the app changes nothing. That is what
 * makes the committed `.scriare-engine` beside each story the file the
 * app itself would export.
 */

export const FIXED_TIME = "2026-12-16T00:00:00.000Z";

export function storyKit() {
  const counters = {};
  const next = (prefix) => {
    counters[prefix] = (counters[prefix] ?? 0) + 1;
    return `${prefix}_k${counters[prefix]}`;
  };

  const text = (value, marks) => ({ type: "text", ...(marks ? { marks } : {}), text: value });
  const inline = (pieces) =>
    (Array.isArray(pieces) ? pieces : [pieces])
      .filter((x) => x !== "" && x != null)
      .map((x) => (typeof x === "string" ? text(x) : x));

  /** A paragraph. `pieces` is a string or a list of strings and inline nodes. */
  const p = (pieces, { speaker = null } = {}) => {
    const content = inline(pieces);
    return {
      type: "paragraph",
      attrs: { speaker, textAlign: null, lineId: next("t") },
      ...(content.length ? { content } : {}),
    };
  };
  const heading = (value, level = 2) => ({
    type: "heading",
    attrs: { level, textAlign: null, lineId: next("t") },
    content: [text(value)],
  });
  const hardBreak = () => ({ type: "hardBreak" });
  const mention = (entityId, label) => ({ type: "mention", attrs: { entityId, label } });
  const callout = (...blocks) => ({ type: "callout", content: blocks });
  const quote = (...blocks) => ({ type: "blockquote", content: blocks });
  const bullets = (...items) => ({
    type: "bulletList",
    content: items.map((blocks) => ({ type: "listItem", content: blocks })),
  });

  const cond = (variableId, comparator, value, negate = false) => ({
    id: next("q"),
    variableId,
    comparator,
    value,
    ...(negate ? { negate: true } : {}),
  });
  const act = (variableId, operation, value) => ({
    id: next("a"),
    variableId,
    operation,
    ...(value === undefined ? {} : { value }),
  });

  const gate = (conditions, ...blocks) => ({
    type: "conditionalBlock",
    attrs: { blockId: next("b"), conditions },
    content: blocks,
  });

  const option = (label, to, o = {}) => ({
    type: "choiceOption",
    attrs: {
      optionId: next("c"),
      targetSceneId: to ?? null,
      actions: o.effects ?? [],
      conditions: o.when ?? [],
      whenUnmet: o.unmet ?? "hide",
      lockReason: o.reason ?? "",
      style: null,
      speaker: o.speaker ?? null,
    },
    ...(label ? { content: [text(label)] } : {}),
  });
  const choice = (...options) => ({ type: "choiceBlock", attrs: { blockId: next("b") }, content: options });

  const line = (label, o = {}) => ({
    type: "dialogueLine",
    attrs: {
      lineId: next("d"),
      speaker: o.speaker === undefined ? "@player" : o.speaker,
      reply: o.reply ?? "",
      replySpeaker: o.replySpeaker ?? null,
      after: o.after ?? "stay",
      targetSceneId: o.to ?? null,
      repeatable: o.repeatable ?? false,
      conditions: o.when ?? [],
      actions: o.effects ?? [],
      whenUnmet: o.unmet ?? "hide",
      lockReason: o.reason ?? "",
      style: null,
    },
    ...(label ? { content: [text(label)] } : {}),
  });
  const dialogue = (...lines) => ({ type: "dialogueBlock", attrs: { blockId: next("b") }, content: lines });

  const doc = (...blocks) => ({ type: "doc", content: blocks.flat() });

  /**
   * A whole project. `scenes` is [{ id, title, blocks, group? }]; `group`
   * names the folder (a path of folder ids declared in `folders`).
   */
  function project({ id, name, scenes, variables = [], entities = [], playerName, language = "en", folders = [] }) {
    // Folders first within each parent, then that parent's scenes, so the
    // Content tree (and with it the engine file's scene order) reads in
    // the order the story is written.
    const siblings = (parentId) => folders.filter((f) => (f.parentId ?? null) === parentId);
    const folderEntries = folders.map((f, i) => ({
      id: f.id,
      kind: "folder",
      category: "story",
      parentId: f.parentId ?? null,
      order: siblings(f.parentId ?? null).indexOf(f),
      name: f.name,
      rect: { x: 40 + i * 20, y: 40 + i * 20, width: 600, height: 400 },
    }));
    const order = {};
    const leaves = scenes.map((s) => {
      const parentId = s.group ?? null;
      order[parentId] = order[parentId] ?? siblings(parentId).length;
      const entry = { id: s.id, kind: "leaf", refType: "scene", category: "story", parentId, order: order[parentId] };
      order[parentId] += 1;
      return entry;
    });
    return {
      id,
      name,
      author: "Scriare conformance kit",
      language,
      ...(playerName ? { playerName } : {}),
      createdAt: FIXED_TIME,
      updatedAt: FIXED_TIME,
      startSceneId: scenes[0].id,
      scenes: scenes.map((s, i) => ({
        id: s.id,
        title: s.title,
        content: doc(...s.blocks),
        position: { x: 80 + i * 340, y: 120 },
        order: i,
      })),
      content: [...folderEntries, ...leaves],
      favorites: [],
      variables,
      entities,
    };
  }

  return {
    text, p, heading, hardBreak, mention, callout, quote, bullets,
    cond, act, gate, option, choice, line, dialogue, project,
  };
}

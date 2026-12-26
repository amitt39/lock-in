import assert from "node:assert/strict";
import test from "node:test";
import units from "../../data/dsa-practice-roadmap.json" with { type: "json" };
import subjects from "../../data/subjects.js";
import { selectDsaTopic } from "./dsaConceptsToday.js";

test("the crosswalk contains each trackable DSA concept and pattern once with earlier prerequisites", () => {
  const dsa = subjects.find(({ id }) => id === "dsa");
  const curriculum = dsa.topics.flatMap(({ topics }) =>
    topics.flatMap((group) => group.topics),
  ).filter(({ type }) => type === "concept" || type === "pattern");
  const ids = units.flatMap(({ topicIds }) => topicIds);
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(new Set(ids), new Set(curriculum.map(({ id }) => id)));
  const earlier = new Set();
  for (const { order, prerequisites, topicIds } of units) {
    assert.equal(order, earlier.size + 1);
    assert.ok(topicIds.length);
    assert.ok(prerequisites.every((required) => earlier.has(required)));
    earlier.add(order);
  }
});

test("a missing prerequisite blocks the earliest unfinished unit without selecting a later one", () => {
  // The generator rejects this order. A selector handed an inconsistent sequence must stop.
  const blocked = [
    { order: 2, prerequisites: [1], topicIds: ["dependent"] },
    { order: 3, prerequisites: [], topicIds: ["independent"] },
    { order: 1, prerequisites: [], topicIds: ["first", "second"] },
  ];
  assert.deepEqual(selectDsaTopic(blocked, new Set(["first"])), { blocked: true });
  const ordered = [blocked[2], blocked[0], blocked[1]];
  assert.deepEqual(selectDsaTopic(ordered, new Set(["first", "independent"])), { topicId: "second" });
  assert.deepEqual(selectDsaTopic(ordered, new Set(["first", "second"])), { topicId: "dependent" });
});

test("the DSA selector advances from array basics to strings in roadmap order", () => {
  const completed = new Set(units.slice(0, 3).flatMap(({ topicIds }) => topicIds));
  const { topicId } = selectDsaTopic(units, completed);
  assert.match(topicId, /^dsa-strings-/);
  assert.equal(topicId, units[3].topicIds[0]);
});

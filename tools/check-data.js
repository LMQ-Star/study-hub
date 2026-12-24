/* 校验各科目的题库完整性和配置一致性。 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const SUBJECTS = [
  { id: "history", file: "subjects/history/data.js", items: 2018, source: 1405, terms: 513, notes: 54 },
  { id: "anatomy", file: "subjects/anatomy/data.js", items: 726, source: 342, terms: 245, notes: 210 },
  { id: "cs", file: "subjects/cs/data.js", items: 282, source: 206, terms: 51, notes: 11 }
];

for (const spec of SUBJECTS) {
  const win = {};
  new Function("window", fs.readFileSync(path.join(ROOT, spec.file), "utf8"))(win);
  const data = win.__DATA__;
  assert(data && Array.isArray(data.items), spec.id + ": items missing");
  assert.strictEqual(data.items.length, spec.items, spec.id + ": item count");
  assert.strictEqual(data.items.filter((q) => q.origin === "资料原题").length, spec.source, spec.id + ": source count");
  assert.strictEqual((data.terms || []).length, spec.terms, spec.id + ": term count");
  assert.strictEqual((data.notes || []).length, spec.notes, spec.id + ": note count");

  const ids = new Set();
  for (const q of data.items) {
    assert(q.id && q.stem, spec.id + ": empty item id/stem");
    assert(!ids.has(q.id), spec.id + ": duplicate item id " + q.id);
    ids.add(q.id);
    assert(["single", "multi", "judge", "fill", "term", "short", "material"].includes(q.type), spec.id + ": bad type " + q.type);
    if (q.type === "single") {
      assert(q.ans && q.options && q.options.length > 1, spec.id + ": bad single " + q.id);
    }
    if (q.type === "multi") {
      assert(/^[A-Z]+$/.test(q.ans || ""), spec.id + ": bad multi answer " + q.id);
    }
    if (q.type === "judge") {
      assert(q.ans, spec.id + ": missing judge answer " + q.id);
    }
    if (q.type === "fill") {
      assert(Array.isArray(q.accepted), spec.id + ": fill accepted missing " + q.id);
    }
  }
  const tids = new Set();
  for (const t of data.terms || []) {
    assert(t.id && t.name && t.definition, spec.id + ": bad term");
    assert(!tids.has(t.id), spec.id + ": duplicate term id " + t.id);
    tids.add(t.id);
  }
  const nids = new Set();
  for (const n of data.notes || []) {
    assert(n.id && (n.title || n.body), spec.id + ": bad note");
    assert(!nids.has(n.id), spec.id + ": duplicate note id " + n.id);
    nids.add(n.id);
  }
  if (data.mock) {
    for (const sec of data.mock.sections || []) {
      for (const id of sec.items || []) assert(ids.has(id), spec.id + ": mock item missing " + id);
    }
  }
  const mList = data.mocks || [];
  for (const m of mList) {
    const seen = new Set();
    let totalScore = 0;
    for (const sec of m.sections || []) {
      for (const id of sec.items || []) {
        assert(ids.has(id), spec.id + ": mocks item missing " + id);
        assert(!seen.has(id), spec.id + ": duplicate item inside mock " + m.title + " " + id);
        seen.add(id);
      }
      const per = Number(sec.perItem || (sec.scoreMax ? sec.scoreMax / (sec.items || []).length : 1));
      totalScore += per * (sec.items || []).length;
    }
    assert.strictEqual(Math.round(totalScore * 10) / 10, Number(m.total || 100), spec.id + ": mock total score != 100 for " + m.title);
  }
  console.log("PASS " + spec.id + " items=" + data.items.length + " source=" + spec.source + " terms=" + data.terms.length + " notes=" + data.notes.length + (mList.length ? " mocks=" + mList.length : ""));
}

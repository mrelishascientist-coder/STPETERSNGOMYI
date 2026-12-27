import { gradeFor, overallResult } from "./grading";

// Number of subjects every student is ranked on. Edit here if the school changes it.
export const SUBJECTS_REQUIRED = { "8-4-4": 7, CBC: 7 };

export const curriculumKey = c => String(c || "").toUpperCase().includes("CBC") ? "CBC" : "8-4-4";

// Each stream on its own, plus "all streams" where a form or grade has more than one.
export function classGroups(classes) {
  const levels = {};
  classes.forEach(c => (levels[`${c.class_name}|${curriculumKey(c.curriculum)}`] ||= []).push(c));
  const combined = Object.entries(levels).filter(([, list]) => list.length > 1).map(([id, list]) => ({
    id, label: `${list[0].class_name} (all streams)`, classes: list, combined: true
  }));
  const single = classes.map(c => ({ id: c.id, label: `${c.class_name} ${c.stream || ""}`.trim(), classes: [c], combined: false }));
  return [...combined, ...single];
}

// Equal totals share a position (1, 2, 2, 4).
function setPositions(rows, field) {
  let pos = 0;
  rows.forEach((r, i) => {
    if (i === 0 || r.total !== rows[i - 1].total) pos = i + 1;
    r[field] = pos;
  });
}

// Ranks students on their best N subjects. Anyone with fewer than N marks is listed
// below the ranked students, without a position.
export function buildMeritList({ students, subjects, marks, maxMarks, curriculum }) {
  const required = SUBJECTS_REQUIRED[curriculumKey(curriculum)];
  const max = Number(maxMarks) || 100;
  const byStudent = {};
  marks.forEach(m => {
    if (m.score === null || m.score === "") return;
    // Convert each mark to a whole number out of 100, e.g. 60 out of 80 becomes 75.
    (byStudent[m.student_id] ||= {})[m.subject_id] = Math.round((Number(m.score) / max) * 100);
  });

  const rows = students.map(student => {
    const scores = byStudent[student.id] || {};
    const taken = subjects.filter(s => scores[s.id] !== undefined)
      .sort((a, b) => scores[b.id] - scores[a.id]);
    const is844 = curriculumKey(curriculum) === "8-4-4";
    let counted = taken.slice(0, required);
    if (is844) {
      // KCSE rule: Mathematics, the best language, then the five best of the rest.
      const maths = taken.find(s => /^\s*math/i.test(s.name));
      const language = taken.find(s => /^\s*(english|kiswahili|kenyan? sign)\b(?!.*lit)/i.test(s.name));
      const must = [maths, language].filter(Boolean);
      counted = [...must, ...taken.filter(s => !must.includes(s)).slice(0, required - 2)];
    }
    const total = Math.round(counted.reduce((sum, s) => sum + scores[s.id], 0) * 100) / 100;
    const result = is844 ? overallResult(counted.map(s => ({ name: s.name, overall: scores[s.id] })), "8-4-4") : null;
    const complete = counted.length === required && result?.grade !== "—";
    const mean = counted.length ? total / counted.length : null;
    return {
      student, scores, total, mean, complete,
      count: taken.length,
      dropped: new Set(taken.filter(s => !counted.includes(s)).map(s => s.id)),
      // No overall grade until all required subjects are in.
      grade: !complete ? "—" : result ? result.grade : gradeFor(mean, "CBC"),
      position: null,
      streamPosition: null
    };
  });

  const byName = (a, b) => a.student.full_name.localeCompare(b.student.full_name);
  const ranked = rows.filter(r => r.complete).sort((a, b) => b.total - a.total || byName(a, b));
  setPositions(ranked, "position");
  const streams = {};
  ranked.forEach(r => (streams[r.student.class_id] ||= []).push(r));
  Object.values(streams).forEach(list => setPositions(list, "streamPosition"));

  const incomplete = rows.filter(r => !r.complete).sort((a, b) => b.count - a.count || byName(a, b));
  const usedSubjects = subjects.filter(s => rows.some(r => r.scores[s.id] !== undefined));
  return { rows: [...ranked, ...incomplete], usedSubjects, required, rankedCount: ranked.length };
}

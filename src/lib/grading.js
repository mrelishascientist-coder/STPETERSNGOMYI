// Grading scales. Edit the numbers here if your school uses different boundaries.
// Each row is [minimum percentage, grade].
const SCALE_844 = [[80, "A"], [75, "A-"], [70, "B+"], [65, "B"], [60, "B-"], [55, "C+"], [50, "C"], [45, "C-"], [40, "D+"], [35, "D"], [30, "D-"], [0, "E"]];
const SCALE_CBC = [[90, "EE1"], [75, "EE2"], [58, "ME1"], [41, "ME2"], [31, "AE1"], [21, "AE2"], [11, "BE1"], [0, "BE2"]];

// Grades from best to lowest. Points run from the number of grades down to 1.
export const gradesFor = curriculum =>
  (String(curriculum || "").toUpperCase() === "CBC" ? SCALE_CBC : SCALE_844).map(([, g]) => g);

export function gradeFor(percent, curriculum) {
  if (percent === null || percent === undefined || Number.isNaN(percent)) return "—";
  const scale = String(curriculum || "").toUpperCase() === "CBC" ? SCALE_CBC : SCALE_844;
  const p = Math.round(percent);
  return (scale.find(([min]) => p >= min) || scale[scale.length - 1])[1];
}

// marks: [{student_id, subject_id, score}]
export function computeResults(classStudents, subjects, marks, maxMarks, curriculum) {
  const byStudent = {};
  marks.forEach(m => { (byStudent[m.student_id] ||= {})[m.subject_id] = Number(m.score); });
  const usedSubjects = subjects.filter(sub => classStudents.some(s => byStudent[s.id]?.[sub.id] !== undefined));
  const rows = classStudents.map(s => {
    const scores = byStudent[s.id] || {};
    const entered = usedSubjects.filter(sub => scores[sub.id] !== undefined);
    const total = entered.reduce((sum, sub) => sum + scores[sub.id], 0);
    const mean = entered.length ? (total / (entered.length * maxMarks)) * 100 : null;
    return { student: s, scores, total, count: entered.length, mean, grade: gradeFor(mean, curriculum), position: null };
  });
  const ranked = rows.filter(r => r.mean !== null).sort((a, b) => b.mean - a.mean);
  let pos = 0;
  ranked.forEach((r, i) => { if (i === 0 || r.mean !== ranked[i - 1].mean) pos = i + 1; r.position = pos; });
  rows.sort((a, b) => (a.position ?? 1e9) - (b.position ?? 1e9) || a.student.full_name.localeCompare(b.student.full_name));
  return { usedSubjects, rows, rankedCount: ranked.length };
}

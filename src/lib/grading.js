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

// Overall result for a transcript. rows: [{ name, overall }]
// 8-4-4 follows the KCSE rule: Mathematics, the best of English / Kiswahili / KSL,
// and the five best of the rest, graded on total points. CBC stays a simple average.
export function overallResult(rows, curriculum) {
  const marked = rows.filter(r => r.overall !== null && r.overall !== undefined);
  const average = list => (list.length ? list.reduce((n, r) => n + r.overall, 0) / list.length : null);
  const simple = { overall: average(marked), grade: gradeFor(average(marked), curriculum) };
  if (String(curriculum || "").toUpperCase().includes("CBC")) return simple;

  const best = [...marked].sort((a, b) => b.overall - a.overall);
  const maths = best.find(r => /^\s*math/i.test(r.name));
  const language = best.find(r => /^\s*(english|kiswahili|kenyan? sign)\b(?!.*lit)/i.test(r.name));
  const others = best.filter(r => r !== maths && r !== language).slice(0, 5);
  if (!maths || !language || others.length < 5) return { overall: simple.overall, grade: "—" };

  const counted = [maths, language, ...others];
  const grades = gradesFor(curriculum);
  const points = counted.reduce((n, r) => n + grades.length - grades.indexOf(gradeFor(r.overall, curriculum)), 0);
  return { overall: average(counted), grade: grades[grades.length - Math.round(points / 7)] };
}

import { gradeFor, gradesFor } from "./grading";

const average = list => list.reduce((a, b) => a + b, 0) / list.length;

// One row per subject, best mean first. Scores are compared as percentages,
// so two exams marked out of different totals can be compared.
export function analyseSubjects({ students, subjects, marks, exam, previous, curriculum }) {
  const ids = new Set(students.map(s => s.id));
  const grades = gradesFor(curriculum);
  const pointsOf = percent => grades.length - grades.indexOf(gradeFor(percent, curriculum));
  const scoresFor = (e, subjectId) => !e ? [] : marks
    .filter(m => m.exam_id === e.id && m.subject_id === subjectId && ids.has(m.student_id) && m.score !== null && m.score !== "")
    .map(m => ({ studentId: m.student_id, percent: (Number(m.score) / (Number(e.max_marks) || 100)) * 100 }));

  const rows = subjects.map(subject => {
    const scores = scoresFor(exam, subject.id);
    if (!scores.length) return null;
    const percents = scores.map(s => s.percent);
    const mean = average(percents);
    const high = Math.max(...percents);
    const before = scoresFor(previous, subject.id).map(s => s.percent);
    const counts = Object.fromEntries(grades.map(g => [g, 0]));
    percents.forEach(p => counts[gradeFor(p, curriculum)]++);
    return {
      subject, entries: scores.length, mean, high, low: Math.min(...percents),
      points: average(percents.map(pointsOf)),
      grade: gradeFor(mean, curriculum),
      change: before.length ? mean - average(before) : null,
      top: students.filter(st => scores.some(s => s.studentId === st.id && s.percent === high)).map(st => st.full_name).join(", "),
      counts
    };
  }).filter(Boolean).sort((a, b) => b.mean - a.mean);

  return { rows, grades };
}

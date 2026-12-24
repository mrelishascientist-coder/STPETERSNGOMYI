// Turns a typed CAT into questions. Format:
//   1. Question text (2 marks)
//   A) option
//   *B) correct option        (the star marks the answer)
// A question with no options is a written answer, marked by the teacher.
export function parseCat(text) {
  const questions = []
  const errors = []
  let q = null
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const start = line.match(/^(\d+)\s*[.)]\s+(.+)$/)
    const option = line.match(/^(\*?)\s*([A-Ea-e])\s*[.)]\s*(.+)$/)
    if (start) {
      q = { number: start[1], prompt: start[2], marks: 1, options: [], correct: [] }
      const m = q.prompt.match(/\s*[([]\s*(\d+(?:\.\d+)?)\s*(?:marks?|mks?)\s*[)\]]\s*$/i)
      if (m) { q.marks = Number(m[1]); q.prompt = q.prompt.slice(0, m.index) }
      questions.push(q)
    } else if (option && q) {
      let value = option[3].trim()
      const starred = option[1] === '*' || value.endsWith('*')
      value = value.replace(/\s*\*$/, '')
      q.options.push(value)
      if (starred) q.correct.push(value)
    } else if (q && !q.options.length) {
      q.prompt += '\n' + line
    } else {
      errors.push(`Could not read this line: "${line}"`)
    }
  }
  for (const x of questions) {
    if (!(x.marks > 0)) errors.push(`Question ${x.number}: marks must be more than 0.`)
    if (!x.options.length) continue
    if (x.options.length < 2) errors.push(`Question ${x.number}: give at least two options.`)
    if (x.correct.length !== 1) errors.push(`Question ${x.number}: put * on exactly one correct option.`)
    if (new Set(x.options).size !== x.options.length) errors.push(`Question ${x.number}: two options are the same.`)
  }
  if (!questions.length) errors.push('No questions found. Start each one with a number, like "1. ".')
  return { questions, errors }
}

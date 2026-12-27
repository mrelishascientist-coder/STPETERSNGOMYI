// KNEC subject choice rules. Subjects are matched by name. Returns a list of problems (empty = valid).
export function checkChoice(names, curriculum) {
  const n = names.map(x => x.trim().toLowerCase());
  const count = re => n.filter(x => re.test(x)).length;
  const has = re => count(re) > 0;
  const english = /^english$/, kiswahili = /^kiswahili$/, ksl = /^(ksl|kenyan? sign language)$/;
  const maths = /^math|^(core|essential) math/;
  const sciences = /^(biology|physics|chemistry)$/;
  const religion = /^(cre|ire|hre)$|religious/;
  const problems = [];
  const need = (ok, text) => { if (!ok) problems.push(text); };
  need(has(maths) && count(maths) === 1, "Choose one Mathematics subject.");
  need(count(religion) <= 1, "Only one religious education subject is allowed.");

  if (String(curriculum || "").toUpperCase().includes("CBC")) {
    need(n.length === 7, "Choose exactly 7: four core and three electives.");
    need(has(english), "English is required.");
    need(has(kiswahili) || has(ksl), "Kiswahili or Kenyan Sign Language is required.");
    need(has(/community service|^csl$/), "Community Service Learning is required.");
    need(!(has(ksl) && has(/kiswahili/)), "A learner taking KSL cannot take Kiswahili or Fasihi.");
    need(!(has(/general science/) && has(sciences)), "General Science cannot be combined with Biology, Physics or Chemistry.");
    need(count(sciences) < 2 || !has(/essential math/), "Two or more pure sciences need Core Mathematics.");
  } else {
    need(n.length >= 7 && n.length <= 9, "Choose between 7 and 9 subjects.");
    need(has(english) || has(ksl), "English is required.");
    need(has(kiswahili) || has(ksl), "Kiswahili or Kenyan Sign Language is required.");
    need(count(sciences) >= 2, "Choose at least two of Biology, Physics and Chemistry.");
    need(has(/^history|^geography$/) || has(religion), "Choose at least one humanity.");
  }
  return problems;
}

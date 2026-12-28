// Each pair practices the same skill. The first option is the key before
// shuffling. Keep published order stable because device saves use indices.
function q(prompt, options, hint, explanation, graph = null) {
  return { prompt, choices: options.split("|"), hint, explanation, graph };
}

function pair(hint, first, second) {
  return [first, second].map(([prompt, options, explanation, graph]) =>
    q(prompt, options, hint, explanation, graph));
}

// Graphs stay inside the downloaded exam, including alternative descriptions.
// One square is one unit. Each line is clipped to the 10-by-10 grid.
function plot(description, dots, lines = [], sequence = false) {
  const px = x => 160 + 26 * x;
  const py = y => 160 - 26 * y;
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" role="img" aria-label="${description}" font-family="sans-serif" font-size="12" fill="#213d38">`];
  svg.push('<rect x="30" y="30" width="260" height="260" fill="#fff"/>');
  for (let t = -5; t <= 5; t++) {
    svg.push(`<path d="M${px(t)} 30v260M30 ${py(t)}h260" stroke="${t ? "#d6e2da" : "#29473d"}" stroke-width="${t ? 1 : 1.7}"/>`);
    if (t) svg.push(`<text x="${px(t)}" y="306" text-anchor="middle">${t}</text><text x="23" y="${py(t)+4}" text-anchor="end">${t}</text>`);
  }
  svg.push(`<path d="M155 30l5-9 5 9M290 155l9 5-9 5"/><g font-weight="bold" font-size="14"><text x="155" y="16">${sequence ? "aₙ" : "y"}</text><text x="303" y="164">${sequence ? "n" : "x"}</text></g>`);
  lines.forEach(([m, b], index) => {
    const a = m ? Math.max(-5, (-5 - Math.sign(m)*b)/Math.abs(m)) : -5;
    const z = m ? Math.min(5, (5 - Math.sign(m)*b)/Math.abs(m)) : 5;
    svg.push(`<line x1="${px(a)}" y1="${py(m*a+b)}" x2="${px(z)}" y2="${py(m*z+b)}" stroke="${index ? "#a44321" : "#086351"}" stroke-width="3.5"${index ? ' stroke-dasharray="8 4"' : ""}/>`);
  });
  for (const [x, y, label] of dots) {
    svg.push(`<circle cx="${px(x)}" cy="${py(y)}" r="5.6" fill="#154e93" stroke="#fff" stroke-width="1.5"/>`);
    if (label) svg.push(`<text x="${px(x)+8}" y="${py(y)-8}" font-size="15" font-weight="bold" fill="#154e93">${label}</text>`);
  }
  svg.push("</svg>");
  return { svg: svg.join(""), caption: sequence ? "Term number n along the bottom" : "Each square is 1 unit." };
}

export function buildExam() {
  const full = { sections: [], questions: [] };
  const quick = { sections: [], questions: [] };
  const maps = {};
  // Use the same order on every device and across reloads and mode switches.
  let seed = 28409;
  function prepare(item, source) {
    const { graph, ...question } = item;
    const right = question.choices[0];
    for (let i = 3; i > 0; i--) {
      seed = (seed * 48271) % 2147483647;
      const j = seed % (i + 1);
      [question.choices[i], question.choices[j]] = [question.choices[j], question.choices[i]];
    }
    const map = graph ? "graph-" + Object.keys(maps).length : null;
    if (graph) maps[map] = graph;
    return { ...question, correct: question.choices.indexOf(right), source, map };
  }
  function lesson(title, pick, ...problems) {
    const section = full.sections.length;
    const source = "Lesson " + title;
    const items = problems.map(([main, retry]) => ({
      ...prepare(main, source), section, retry: prepare(retry, source),
    }));
    for (const [mode, subset] of [[full, items], [quick, [items[pick]]]]) {
      const start = mode.questions.length;
      mode.questions.push(...subset);
      mode.sections.push({ title, start, end: mode.questions.length });
    }
  }

  lesson("1.1 · Classifying numbers", 0,
    pair("Start with counting numbers, then widen the set to include zero, negatives and fractions.",
      ["What is the smallest number set listed that contains −12?", "Integers|Whole numbers|Natural numbers|Rational numbers", "−12 has no fractional part. Its negative sign rules out the whole and natural numbers. Every integer is also rational."],
      ["Which is the smallest listed set containing 0? Use 1 as the first natural number.", "Whole numbers|Natural numbers|Integers|Rational numbers", "The whole numbers begin at 0. Integers and rational numbers include 0 but also contain many more numbers."]),
    pair("A decimal that stops or repeats can be written as a fraction. Check which square roots simplify.",
      ["Which number is irrational?", "√18|√49|0.125|−7/3", "18 is not a perfect square, so √18 = 3√2 is irrational. The other choices are 7, 1/8 and −7/3."],
      ["Which number cannot be written as a ratio of integers?", "√11|−√36|0.272727…|13/8", "√11 has a nonterminating, nonrepeating decimal. −√36 is −6, and 0.272727… repeats."]),
    pair("Write the decimal over a power of ten, then divide out common factors.",
      ["Which fraction in lowest terms equals 0.375?", "3/8|3/5|5/8|37/100", "0.375 = 375/1,000. Divide both numbers by 125 to get 3/8."],
      ["Which fraction in lowest terms equals −0.45?", "−9/20|−4/5|−9/25|−3/20", "−0.45 equals −45/100. Dividing the numerator and denominator by 5 gives −9/20."]),
    pair("Think about which decimal has a group of digits that continues to repeat forever.",
      ["Which fraction gives a repeating decimal that never ends?", "2/3|3/8|7/20|9/4", "2 ÷ 3 gives 0.666… . The other divisions give 0.375, 0.35 and 2.25."],
      ["What kind of number is 0.454545… if 45 keeps repeating?", "Rational, but not an integer|Irrational|Whole|Natural", "Let x = 0.454545… . Subtract x from 100x to get 99x = 45, so x = 5/11."]));

  lesson("1.2 · Order of operations", 1,
    pair("Evaluate the expression in parentheses first. Apply the exponent before multiplying.",
      ["Evaluate 4 + 3(7 − 5)².", "16|28|40|100", "The difference is 2. Squaring gives 4, so 4 + 3 × 4 = 16."],
      ["Evaluate 5(6 − 3)² − 8.", "37|7|217|45", "6 − 3 = 3. Square 3 and multiply by 5, then subtract 8 from 45."]),
    pair("Multiplication and division have equal priority. Work from left to right.",
      ["Evaluate 24 ÷ 4 × 3 − 2.", "16|0|12|4", "24 ÷ 4 = 6, then 6 × 3 = 18. Subtract 2 to get 16."],
      ["Evaluate 7 + 36 ÷ 6 × 2.", "19|10|26|13", "36 ÷ 6 = 6, then 6 × 2 = 12. Add 7 for a total of 19."]),
    pair("Treat everything above a fraction bar as one group and everything below it as another.",
      ["Find (3² + 15) / (9 − 3).", "4|3|6|12", "The numerator is 9 + 15 = 24 and the denominator is 6. Their quotient is 4."],
      ["Find (5² − 7) / (2 + 4).", "3|6|9|12", "Compute 25 − 7 = 18 and 2 + 4 = 6. Then 18 ÷ 6 = 3."]),
    pair("Simplify inside the brackets before doing the operation outside them.",
      ["Evaluate 30 − [4 + 2(3 + 1)].", "18|6|14|26", "The inner group is 4. Inside the brackets, 4 + 2 × 4 = 12. Subtract 12 from 30."],
      ["Evaluate 2[18 − 3(2 + 1)].", "18|90|27|30", "The inner sum is 3. The bracket becomes 18 − 9 = 9. Doubling gives 18."]));

  lesson("1.3 · Signed numbers", 2,
    pair("Turn each subtraction into addition of the opposite.",
      ["Simplify −8 − (−5) + 2.", "−1|−15|−11|1", "Subtracting −5 adds 5. Then −8 + 5 + 2 = −1."],
      ["Simplify 7 − 12 − (−9).", "4|−14|−4|28", "7 − 12 = −5. Subtracting −9 adds 9, giving 4."]),
    pair("Count negative factors. Pairs of negatives have a positive product.",
      ["Find (−2)(−5)(−3)(4).", "−120|120|−60|60", "Three negative factors give a negative product. The magnitudes multiply to 120."],
      ["Find (−6)(−2)(3)(−1)(−2).", "72|−72|36|−36", "Four negative factors give a positive result. Multiply 6 × 2 × 3 × 1 × 2 = 72."]),
    pair("An exponent acts only on its base. Check whether the minus sign is inside parentheses.",
      ["What are −4² and (−4)², in that order?", "−16 and 16|16 and 16|−16 and −16|16 and −16", "−4² means −(4 × 4) = −16. The other expression squares the entire negative number, giving 16."],
      ["Evaluate (−3)² − 2².", "5|−13|−5|1", "The squared values are 9 and 4. Their difference is 5."]),
    pair("Do the division first. Numbers with unlike signs give a negative quotient.",
      ["Evaluate −42 ÷ 7 + (−3).", "−9|−3|3|9", "−42 ÷ 7 = −6. Adding −3 gives −9."],
      ["Evaluate 18 ÷ (−3) − (−8).", "2|−14|−2|14", "The quotient is −6. Subtracting −8 adds 8, so the answer is 2."]));

  lesson("1.4 · Terms and coefficients", 3,
    pair("The coefficient includes the sign directly in front of the variable term.",
      ["What is the coefficient of x in 8 − 5x + 2x²?", "−5|5|8|2", "The x term is −5x, so its numerical factor is −5."],
      ["What is the coefficient of y in 4y² − y + 6?", "−1|1|4|6", "The term −y stands for −1 times y."]),
    pair("Count terms separated by addition or subtraction. A constant has no variable.",
      ["Which description fits 3x² − 4x − 9?", "Trinomial with constant −9|Binomial with constant 9|Trinomial with constant 3|Monomial with constant −4", "Its three terms are 3x², −4x and −9. Only −9 stands alone."],
      ["Which description fits 7 − 5ab?", "Binomial with constant 7|Trinomial with constant 7|Binomial with constant −5|Monomial with constant 7", "There are two terms. The product −5ab is one term, and 7 is the constant."]),
    pair("Like terms must have exactly the same variables raised to the same powers.",
      ["Which term can be combined with 6x²y?", "−3yx²|6xy²|6x²|−3xy", "Reordering factors gives −3x²y. Both terms have x squared and one factor of y."],
      ["Which term is like −8ab³?", "b³a|8a³b|−8ab|3b³", "b³a and ab³ have identical variable factors. Their numerical coefficients can differ."]),
    pair("Collect variable terms together and constants together. Keep the sign of every term.",
      ["Simplify 5x − 3 + 2x − 8.", "7x − 11|7x + 5|3x − 11|7x − 5", "5x + 2x = 7x and −3 − 8 = −11."],
      ["Simplify 7a − 2b − 3a + 5b.", "4a + 3b|4a − 7b|10a + 3b|7ab", "The a terms give (7 − 3)a. The b terms give (−2 + 5)b."]));

  lesson("1.5 · Real number properties", 1,
    pair("Changing order and changing grouping are two different properties.",
      ["Which property turns (a + b) + c into a + (b + c)?", "Associative property of addition|Commutative property of addition|Distributive property|Additive identity", "The order stays a, b, c. Changing only the grouping uses the associative property."],
      ["Which property turns 7 × n into n × 7?", "Commutative property of multiplication|Associative property of multiplication|Distributive property|Multiplicative identity", "Reversing the order of the two factors uses the commutative property."]),
    pair("Multiply the outside factor by both terms. Watch the product of two negatives.",
      ["Expand −3(2x − 5).", "−6x + 15|−6x − 15|−6x + 5|6x − 15", "Multiply −3 by 2x to get −6x and by −5 to get +15."],
      ["Simplify 4 − 2(3x − 1).", "6 − 6x|2 − 6x|6 + 6x|4 − 6x", "Distribute −2 to get 4 − 6x + 2. Combine 4 and 2."]),
    pair("An additive inverse produces a sum of 0. A multiplicative inverse produces a product of 1.",
      ["What are the additive and multiplicative inverses of −3/5, in that order?", "3/5 and −5/3|−3/5 and 5/3|3/5 and 5/3|−5/3 and 3/5", "Adding 3/5 gives 0. Multiplying by −5/3 gives 1."],
      ["Which pair gives the additive and multiplicative identities, in order?", "0 and 1|1 and 0|−1 and 1|0 and 0", "For any a, a + 0 = a and a × 1 = a. Each operation leaves a unchanged."]),
    pair("For a product to equal zero, at least one factor must be zero.",
      ["If (x − 4)(x + 2) = 0, which values work?", "4 and −2|−4 and 2|4 and 2|Only 0", "Either x − 4 = 0 or x + 2 = 0. Solve each factor separately."],
      ["Solve x(x − 7) = 0.", "0 and 7|7 only|0 and −7|−7 and 7", "The first factor gives x = 0. The second gives x = 7. Dividing by x would lose the zero solution."]));

  lesson("1.6 · Translating words", 1,
    pair("Identify the starting amount. The quantity described as less than it is subtracted from it.",
      ["Which expression means five less than twice n?", "2n − 5|5 − 2n|2(n − 5)|5n − 2", "Twice n is 2n. Take 5 away from that amount."],
      ["Which expression means seven less than half of x?", "x/2 − 7|7 − x/2|(x − 7)/2|7x/2", "Start with half of x, then subtract 7."]),
    pair("A quantity formed by a sum or difference stays grouped when you multiply it.",
      ["Which equation says three times the sum of n and 4 equals 30?", "3(n + 4) = 30|3n + 4 = 30|n + 12 = 30|3(n − 4) = 30", "Form the sum n + 4 and multiply the entire sum by 3."],
      ["Which equation says half the difference of x and 6 is 9?", "(x − 6)/2 = 9|x/2 − 6 = 9|2(x − 6) = 9|(6 − x)/2 = 9", "The difference is x − 6. Divide that group by 2."]),
    pair("In a ratio or quotient the first quantity is the numerator.",
      ["Write the ratio of a number k to 8.", "k/8|8/k|8k|k − 8", "A ratio of k to 8 compares k with 8 by dividing k by 8."],
      ["What expression means the quotient of 20 and p, increased by 3?", "20/p + 3|p/20 + 3|20/(p + 3)|20p + 3", "Divide 20 by p first. Increase that quotient by 3."]),
    pair("Separate the fixed amount from the amount that repeats for every item.",
      ["A museum charges $6 to enter and $2 per activity. What is the cost in dollars for a activities?", "6 + 2a|6a + 2|8a|6 + a", "Pay $6 once and $2 for each of a activities."],
      ["A spool holds 50 meters of string. Which expression gives the meters left after cutting n pieces of 3 meters each?", "50 − 3n|3n − 50|50n − 3|47n", "The pieces use 3n meters in all. Subtract that from the initial 50 meters."]));

  lesson("2.1 · Properties of equality", 2,
    pair("Undo the operation on the variable by doing its inverse to both sides.",
      ["Which first step isolates x in x − 14 = −9?", "Add 14 to both sides|Subtract 14 from both sides|Divide both sides by 14|Add 9 to both sides", "Adding 14 cancels −14 on the left and gives x = 5."],
      ["What operation isolates x in x/7 = −3?", "Multiply both sides by 7|Divide both sides by 7|Add 7 to both sides|Multiply both sides by −3", "Multiplying by 7 undoes the division, giving x = −21."]),
    pair("Subtract the same number from both sides. A negative result is possible.",
      ["Solve x + 17 = 6.", "−11|11|23|−23", "Subtract 17 from both sides to get x = 6 − 17 = −11."],
      ["Solve x − 9 = −15.", "−6|6|−24|24", "Adding 9 to each side gives x = −15 + 9 = −6."]),
    pair("Multiply both sides by the reciprocal of the coefficient, including its sign.",
      ["Solve (−3/4)x = 15.", "−20|20|−45/4|−12", "Multiply both sides by −4/3. Then x = 15(−4/3) = −20."],
      ["Solve (5/6)x = −10.", "−12|12|−25/3|−15", "Multiply −10 by 6/5 to get −12. Check that (5/6)(−12) = −10."]),
    pair("Dividing by a decimal is easier if you first multiply both sides by 10.",
      ["Solve 0.4x = 6.", "15|2.4|1.5|24", "Multiply by 10 to get 4x = 60, then divide by 4."],
      ["Solve −0.6x = 4.8.", "−8|8|−0.8|−2.88", "Multiply by 10 to get −6x = 48. Divide by −6."]));

  lesson("2.2 · Solving equations", 1,
    pair("Undo addition or subtraction before undoing multiplication.",
      ["Solve 5x − 9 = 26.", "7|3.4|−7|35", "Add 9 to get 5x = 35. Divide by 5."],
      ["Solve 8 − 3x = 20.", "−4|4|−12|12", "Subtract 8 to get −3x = 12. Dividing by −3 gives −4."]),
    pair("Distribute first. Collect the x terms on one side and constants on the other.",
      ["Solve 3(x + 2) = 2x + 11.", "5|17|9|−5", "Expand to 3x + 6 = 2x + 11. Subtract 2x, then subtract 6."],
      ["Solve 4(x − 1) = 2x + 10.", "7|3|14|−7", "4x − 4 = 2x + 10 becomes 2x = 14, so x = 7."]),
    pair("If the variables cancel, decide whether the statement left behind is always true or always false.",
      ["Classify 2(3x + 4) = 6x + 8.", "Identity, infinitely many solutions|Contradiction, no solution|Conditional, one solution|Conditional, two solutions", "Both sides equal 6x + 8. The equation is true for every real x."],
      ["Classify 5(x − 2) = 5x + 2.", "Contradiction, no solution|Identity, infinitely many solutions|Conditional, one solution|Conditional, two solutions", "Subtracting 5x leaves −10 = 2, which is never true."]),
    pair("Combine like terms, solve, and check how many values satisfy the equation.",
      ["Which statement describes 8x − 3x + 1 = 16?", "Conditional, x = 3|Identity|Contradiction|Conditional, x = 5", "Combine 8x − 3x to get 5x. Then 5x = 15, so only x = 3 works."],
      ["Which statement describes 2x + 6 = 5x − 6?", "Conditional, x = 4|Identity|Contradiction|Conditional, x = −4", "Subtract 2x and add 6 to obtain 12 = 3x. Only x = 4 works."]));

  lesson("2.3 · Fractions and decimals", 1,
    pair("Look for the smallest positive number divisible by every denominator.",
      ["Which least common denominator clears x/6 + x/4 = 5?", "12|6|10|24", "The first common multiple of 6 and 4 is 12. Multiplication gives 2x + 3x = 60."],
      ["What is the least positive multiplier that clears x/8 − 1/6 = 1/3?", "24|8|12|48", "24 is divisible by 8, 6 and 3. The resulting equation is 3x − 4 = 8."]),
    pair("Multiply every term on both sides by the least common denominator.",
      ["Solve x/3 + x/4 = 14.", "24|12|42|7", "Multiply by 12 to get 4x + 3x = 168. Then 7x = 168, so x = 24."],
      ["Solve x/2 − x/5 = 9.", "30|18|15|27", "Multiplying by 10 gives 5x − 2x = 90. Divide 90 by 3."]),
    pair("Keep each numerator in parentheses while you clear the denominators.",
      ["Solve (x + 1)/2 + (x − 2)/3 = 4.", "5|4|6|7", "Multiplying by 6 gives 3(x + 1) + 2(x − 2) = 24. Then 5x − 1 = 24, so x = 5."],
      ["Solve (x − 3)/4 + (x + 1)/2 = 5.", "7|5|6|9", "Multiply by 4 to get x − 3 + 2(x + 1) = 20. This gives 3x = 21."]),
    pair("Shift every decimal point the same number of places, including the one on the right.",
      ["Solve 0.25x + 0.6 = 2.1.", "6|0.6|10.8|60", "Multiply by 100. Then 25x + 60 = 210, so 25x = 150 and x = 6."],
      ["Solve 1.2x − 0.35 = 3.25.", "3|0.3|2.9|30", "Multiplying by 100 gives 120x − 35 = 325. Add 35 and divide 360 by 120."]));

  lesson("2.4 · Absolute value", 1,
    pair("Think of absolute value as distance from zero. Look on both sides of zero.",
      ["Solve |x| = 9.", "−9 and 9|9 only|−9 only|No solution", "Both −9 and 9 are nine units from 0."],
      ["Solve |x| = 0.", "0 only|Every real number|No solution|−1 and 1", "Only 0 lies zero units from the origin."]),
    pair("Set the expression inside the bars equal to the positive distance and then to its opposite.",
      ["Solve |x − 4| = 7.", "−3 and 11|3 and 11|−11 and 3|11 only", "Solve x − 4 = 7 and x − 4 = −7. Add 4 to each right side to get 11 and −3."],
      ["Solve |x + 5| = 8.", "−13 and 3|−3 and 13|3 and 13|−13 only", "x + 5 can equal 8 or −8. Subtract 5 to get 3 or −13."]),
    pair("Isolate the absolute value first. Can a distance be negative?",
      ["Solve 2|x − 3| + 5 = 1.", "No solution|1 and 5|−5 and −1|3 only", "Subtract 5 and divide by 2. The result |x − 3| = −2 is impossible."],
      ["Solve 4 − |x + 1| = 10.", "No solution|−7 and 5|−1 only|−5 and 7", "Subtracting 4 gives −|x + 1| = 6, so |x + 1| = −6. A distance cannot be negative."]),
    pair("Find the two possible values inside the bars before solving for x.",
      ["Solve |2x − 3| − 1 = 4.", "−1 and 4|−4 and 1|1 and 4|−2 and 3", "Adding 1 gives |2x − 3| = 5. Then 2x is 8 or −2, so x is 4 or −1."],
      ["Which numbers are 6 units from −2 on a number line?", "−8 and 4|−4 and 8|−6 and 6|−8 and −4", "The equation is |x + 2| = 6. Moving 6 units left and right from −2 gives −8 and 4."]));

  lesson("2.5 · Formulas and variables", 3,
    pair("Substitute each value before simplifying. Use parentheses around a negative input.",
      ["If A = x² + xy, what is A when x = −3 and y = 4?", "−3|−21|21|3", "A = (−3)² + (−3)(4) = 9 − 12 = −3."],
      ["Use C = (5/9)(F − 32) to convert 86 °F to Celsius.", "30 °C|54 °C|42 °C|12 °C", "Subtract 32 from 86 to get 54. Then (5/9) × 54 = 30."]),
    pair("Match the time unit to the rate before multiplying.",
      ["Use d = rt. A cyclist rides at 12 miles per hour for 45 minutes. How far does she ride?", "9 miles|540 miles|6 miles|16 miles", "45 minutes is 3/4 hour. Multiply 12 by 3/4 to get 9 miles."],
      ["Use I = Prt. Find the simple interest on $400 at 0.5% per month for 2 years.", "$48|$4|$40|$448", "Use r = 0.005 and t = 24 months. The interest alone is 400 × 0.005 × 24 = 48 dollars."]),
    pair("The volume of a rectangular prism is the product of its three dimensions.",
      ["A box is 8 cm long, 5 cm wide and 3 cm high. What is its volume?", "120 cm³|40 cm³|16 cm³|158 cm³", "Multiply 8 × 5 × 3. Three length factors give cubic centimeters."],
      ["A rectangular tank holds 144 m³. Its base is 8 m by 6 m. How deep is it?", "3 m|18 m|24 m|6 m", "The base area is 48 m². From 144 = 48h, the depth is 3 m."]),
    pair("Isolate the term containing the requested variable. Divide the entire remaining side by its coefficient.",
      ["Solve P = 2L + 2W for W.", "W = (P − 2L)/2|W = P − L|W = P/2 + L|W = (P − L)/2", "Subtract 2L from both sides to get P − 2L = 2W. Divide the whole difference by 2."],
      ["Solve M = 5(p − q) for q.", "q = p − M/5|q = M/5 − p|q = (p − M)/5|q = 5p − M", "Divide by 5 to get M/5 = p − q. Add q and subtract M/5."]));

  lesson("2.6 · Related unknowns", 1,
    pair("Represent the smaller part with one variable. Write the larger part using that same variable.",
      ["Two numbers add to 75. The larger is four times the smaller. What are the numbers?", "15 and 60|25 and 50|12 and 63|5 and 70", "Let the smaller be n. Then n + 4n = 75, so n = 15 and 4n = 60."],
      ["One runner is 8 years older than another. Their ages total 36. What are their ages?", "14 and 22|16 and 20|12 and 24|10 and 26", "n + (n + 8) = 36 gives 2n = 28. The younger runner is 14 and the older is 22."]),
    pair("Consecutive even numbers and consecutive odd numbers are both two units apart.",
      ["Three consecutive even integers total 96. What is the largest?", "34|32|30|36", "Let the first be n. Then n + (n + 2) + (n + 4) = 96, so n = 30. The largest is 34."],
      ["Three consecutive odd integers total 81. What is the smallest?", "25|27|29|23", "The middle integer is the average, 81 ÷ 3 = 27. Subtract 2 to find the smallest."]),
    pair("The lengths must add to the total, and their difference must equal the extra length.",
      ["Cut a 94 cm ribbon into two pieces. One must be 18 cm longer. How long is the shorter piece?", "38 cm|47 cm|56 cm|76 cm", "Take away the extra 18 cm and split the remaining 76 cm evenly."],
      ["Two pieces of pipe total 68 feet. One is 12 feet shorter than the other. How long is the longer piece?", "40 feet|28 feet|34 feet|56 feet", "Solve x + (x − 12) = 68. Then 2x = 80 and x = 40."]),
    pair("Write all three amounts in terms of the first. Each increase applies to the previous amount.",
      ["A club doubled its membership each year. The sum of its first three yearly counts was 84. What was the first count?", "12|14|21|28", "The counts were n, 2n and 4n. Their sum is 7n = 84, so n = 12."],
      ["A store tripled its sales each week for two weeks. The first three weeks totaled 130 items. How many sold in week 3?", "90|30|10|100", "Write n + 3n + 9n = 130. Then n = 10 and the third week accounts for 9n = 90."]));

  lesson("2.7 · Percent and retail", 2,
    pair("Use part = rate × whole. Convert between a decimal and a percent by moving the decimal point two places.",
      ["18 is what percent of 72?", "25%|4%|18%|40%", "Divide 18 by 72 to get 0.25. As a percent that is 25%."],
      ["What is 35% of 80?", "28|45|24|35", "Change 35% to 0.35, then multiply by 80 to get 28."]),
    pair("For a percent change, use the original amount as the base.",
      ["A team grew from 24 to 30 players. What was the percent increase?", "25%|20%|6%|125%", "The increase was 6 players. Divide by the original 24 to get 0.25."],
      ["A run took 18 minutes after a 10% decrease in time. How long did it originally take?", "20 minutes|19.8 minutes|16.2 minutes|28 minutes", "18 minutes represents 90% of the original. Divide 18 by 0.90 to get 20."]),
    pair("Apply the discount to the original price. Use the reduced price as the base for tax.",
      ["A $60 jacket is 25% off. Sales tax is 8% of the discounted price. What is the final cost?", "$48.60|$45.00|$49.80|$51.60", "After the discount, $60 × 0.75 = $45. Tax is $3.60, giving a total of $48.60."],
      ["A $50 bag is 20% off. A 5% sales tax is then added. How much is paid?", "$42.00|$40.00|$42.50|$47.50", "The sale price is $50 × 0.80 = $40. Add 5% of $40, which is $2."]),
    pair("Write the final price as the original price plus the extra amount. Use the original as the base.",
      ["A shop buys a lamp for $32 and sells it for $40. What is its markup rate on cost?", "25%|20%|8%|80%", "The $8 markup is divided by the $32 cost. The resulting rate is 0.25."],
      ["A bill of $31.80 includes 6% tax. What was the price before tax?", "$30.00|$29.89|$25.80|$33.71", "The total equals 1.06 times the original price. Divide $31.80 by 1.06."]));

  lesson("2.8 · Mixture problems", 0,
    pair("Use the total number of coins to express one count in terms of the other. Work in cents.",
      ["A jar holds 28 nickels and dimes worth $2.15. How many dimes are there?", "15|13|21|17", "If d is the dime count, 10d + 5(28 − d) = 215. Then 5d = 75 and d = 15."],
      ["A box holds 20 dimes and quarters worth $3.80. How many quarters are there?", "12|8|10|14", "25q + 10(20 − q) = 380 gives 15q = 180. There are 12 quarters."]),
    pair("Write each ticket count in terms of one variable. Add the two ticket revenues.",
      ["An event sold 90 tickets. Adults paid $8 and children paid $5. Total sales were $570. How many adult tickets sold?", "40|50|45|60", "8a + 5(90 − a) = 570 simplifies to 3a = 120. There were 40 adults."],
      ["A theater sold 60 tickets for $480. Adult tickets cost $10 and youth tickets cost $6. How many youth tickets sold?", "30|24|36|40", "6y + 10(60 − y) = 480 gives 4y = 120. Exactly 30 were youth tickets."]),
    pair("Multiply the price per pound by the total weight to get the value of the entire blend.",
      ["A 10 lb blend costs $6.40 per pound. It combines $4 and $8 beans. How many pounds of $8 beans are in it?", "6 lb|4 lb|8 lb|5 lb", "The blend is worth $64. Solve 8x + 4(10 − x) = 64 to obtain 4x = 24."],
      ["A 12 lb mix costs $5 per pound and contains $3 and $9 nuts. How many pounds cost $3 each?", "8 lb|4 lb|6 lb|9 lb", "The total value is $60. From 3x + 9(12 − x) = 60, we get 6x = 48."]),
    pair("Multiply each principal by its own annual rate. Add those two interest amounts.",
      ["A total of $2,000 earns $110 in one year at 4% and 6% simple interest. How much was at 6%?", "$1,500|$500|$1,000|$1,100", "0.06x + 0.04(2,000 − x) = 110. Subtract 80 and divide 30 by 0.02."],
      ["A total of $3,000 earns $210 in one year at 5% and 8% simple interest. How much was at 5%?", "$1,000|$2,000|$1,500|$700", "0.05x + 0.08(3,000 − x) = 210. Then 0.03x = 30, so x = 1,000."]));

  lesson("3.1 · The coordinate plane", 0,
    pair("Read the horizontal displacement first, then the vertical displacement. Start at the axes’ intersection.",
      ["What are the coordinates of point P?", "(−3, 2)|(2, −3)|(3, −2)|(−2, 3)", "P is 3 units left and 2 units up from the origin. Its x-coordinate is negative.", plot("P lies three squares left and two up from the origin.", [[-3,2,"P"]])],
      ["Which ordered pair locates Q?", "(4, −2)|(−2, 4)|(−4, 2)|(2, −4)", "Move 4 units to the right, then 2 down. That gives (4, −2).", plot("Q lies four squares right and two down from the origin.", [[4,-2,"Q"]])]),
    pair("Quadrant I is at the upper right. The numbers increase counterclockwise.",
      ["Which quadrant contains (−7, −3)?", "III|I|II|IV", "Both coordinates are negative, placing the point in the lower-left quadrant."],
      ["Which quadrant contains (−2, 8)?", "II|I|III|IV", "A negative x and a positive y put the point above and left of the origin."]),
    pair("Place the independent quantity on the horizontal axis. The dependent quantity changes with it.",
      ["A printer makes 12 pages per minute. The graph shows pages printed over time. Which variable belongs on the horizontal axis?", "Minutes elapsed|Pages printed|Pages per minute|Pages left in the tray", "The page count depends on time. Time is the independent variable, so it goes on the horizontal axis."],
      ["Fuel used is F = 3h, where h is hours a machine runs. Which is the dependent variable?", "Fuel used, F|Hours, h|The rate 3|Neither variable", "Choose a run time h and it determines F. Fuel used goes on the vertical axis."]),
    pair("Substitute the first coordinate into the rule. Check whether the output equals the second coordinate.",
      ["Which point lies on y = 2x − 3?", "(4, 5)|(3, 4)|(0, 3)|(−2, 1)", "When x = 4, y = 2(4) − 3 = 5. The point (4, 5) satisfies the rule."],
      ["A service charges $9 per hour. Which point (hours, dollars) lies on its graph?", "(4, 36)|(9, 4)|(36, 4)|(5, 40)", "Dollars = 9 × hours. Four hours costs $36."]));

  lesson("3.2 · Intercepts and standard form", 0,
    pair("At the x-intercept, y is zero. At the y-intercept, x is zero.",
      ["Find the x- and y-intercepts of 2x + 3y = 12, in that order.", "(6, 0) and (0, 4)|(4, 0) and (0, 6)|(−6, 0) and (0, 4)|(12, 0) and (0, 12)", "With y = 0, 2x = 12 gives x = 6. With x = 0, 3y = 12 gives y = 4."],
      ["Find the x- and y-intercepts of 4x − 2y = 8, in that order.", "(2, 0) and (0, −4)|(2, 0) and (0, 4)|(−4, 0) and (0, 2)|(4, 0) and (0, −2)", "Set y = 0 to get x = 2. Set x = 0 to get −2y = 8, so y = −4."]),
    pair("Look for the point where the drawn line crosses the horizontal axis.",
      ["What is the x-intercept of the graphed line?", "(4, 0)|(0, 2)|(−4, 0)|(2, 0)", "The line crosses the x-axis 4 squares to the right of the origin.", plot("A line through (0, 2) and (2, 1).", [], [[-0.5,2]])],
      ["What is the x-intercept of this rising line?", "(−3, 0)|(0, 3)|(3, 0)|(−1, 0)", "The line crosses the horizontal axis 3 squares left of the origin.", plot("A line through (0, 3) and (1, 4).", [], [[1,3]])]),
    pair("A constant x makes a vertical line. A constant y makes a horizontal line.",
      ["Which line has a y-intercept of (0, −4) and no x-intercept?", "y = −4|x = −4|y = −4x|x + y = −4", "Every point has y = −4, so the line is horizontal and never reaches y = 0."],
      ["Which line has an x-intercept of (3, 0) and no y-intercept?", "x = 3|y = 3|y = 3x|x + y = 3", "The vertical line x = 3 crosses the x-axis and never reaches x = 0."]),
    pair("Standard form puts x and y on the left. Clear fractions from every term.",
      ["Write y = (2/3)x − 4 in standard form with a positive x coefficient.", "2x − 3y = 12|2x + 3y = 12|2x − 3y = −4|3x − 2y = 12", "Multiply by 3 to get 3y = 2x − 12. Rearrange to 2x − 3y = 12."],
      ["Which equation in standard form is equivalent to y = −3x + 5?", "3x + y = 5|3x − y = 5|x + 3y = 5|−3x + y = 5", "Add 3x to both sides to move both variables to the left."]));

  lesson("3.3 · Slope of a line", 0,
    pair("Move from the left dot to the right dot. Divide the signed change in height by the run.",
      ["What is the slope of the line through the two marked points?", "−3/2|3/2|−2/3|2/3", "From (−2, 3) to (2, −3), go down 6 and right 4. The slope is −6/4 = −3/2.", plot("A straight line through (−2, 3) and (2, −3).", [[-2,3],[2,-3]], [[-1.5,0]])],
      ["Find the slope using the two dots.", "2/3|3/2|−2/3|−3/2", "The height changes by 4 and the run is 6. Divide 4 by 6 and simplify.", plot("A line through (−3, −1) and (3, 3).", [[-3,-1],[3,3]], [[2/3,1]])]),
    pair("Subtract the y-coordinates and divide by the difference of the x-coordinates in the same order.",
      ["Find the slope through (−3, 2) and (5, 6).", "1/2|2|−1/2|4", "The slope is (6 − 2) / (5 − (−3)) = 4/8 = 1/2."],
      ["Find the slope through (2, 7) and (6, −5).", "−3|3|−1/3|−2", "The rise is −5 − 7 = −12 and the run is 6 − 2 = 4. The ratio is −3."]),
    pair("A horizontal line has no rise. A vertical line has no run, so the slope calculation would divide by zero.",
      ["What is the slope through (4, −2) and (4, 8)?", "Undefined|Zero|Positive|Negative", "Both x-values are 4. The run is zero, so the slope is undefined."],
      ["What is the slope of y = −6?", "Zero|Undefined|−6|6", "All points on this horizontal line have the same y-coordinate, so its rise is zero."]),
    pair("Compare the absolute values of the slopes. The sign tells direction.",
      ["Which slope makes the steepest line?", "−5|3|1/4|−2", "The largest absolute slope is 5. This line drops 5 units for each unit to the right."],
      ["Which slope makes the least steep line?", "−1/5|2/3|−3|1", "The smallest magnitude is 1/5, so this line is closest to horizontal."]));

  lesson("3.4 · Slope-intercept form", 2,
    pair("In y = mx + b, m is the signed coefficient of x, and the graph crosses the y-axis at (0, b).",
      ["Find the slope and y-intercept of y = −2x + 5.", "−2 and (0, 5)|5 and (0, −2)|2 and (0, 5)|−2 and (5, 0)", "The coefficient is −2. Substituting x = 0 leaves y = 5."],
      ["Find the slope and y-intercept of y = x/4 − 3.", "1/4 and (0, −3)|4 and (0, −3)|−3 and (0, 4)|1/4 and (−3, 0)", "Rewrite x/4 as (1/4)x. The constant −3 gives the height where x is zero."]),
    pair("Move the x term to the other side, then divide both remaining terms by the coefficient of y.",
      ["Rewrite 6x + 2y = 10 in slope-intercept form.", "y = −3x + 5|y = 3x + 5|y = −3x + 10|y = −6x + 5", "Subtract 6x to get 2y = −6x + 10. Divide both terms on the right by 2."],
      ["Rewrite 3x − 4y = 12 in slope-intercept form.", "y = (3/4)x − 3|y = −(3/4)x + 3|y = (4/3)x − 3|y = 3x − 12", "−4y = −3x + 12. Divide each side by −4."]),
    pair("Read where the line crosses the y-axis. Then count the rise and run between marked points.",
      ["Which equation matches this graph?", "y = 2x − 1|y = −2x − 1|y = x/2 − 1|y = 2x + 1", "The y-intercept is −1. From (0, −1) to (2, 3) the rise is 4 and the run is 2, so m = 2.", plot("Line through (0, −1) and (2, 3).", [[0,-1],[2,3]], [[2,-1]])],
      ["Choose the equation of this line.", "y = −x/2 + 2|y = −2x + 2|y = x/2 + 2|y = −x/2 − 2", "Start at (0, 2) and move down 2 while moving right 4. The slope is −1/2.", plot("Line through (0, 2) and (4, 0).", [[0,2],[4,0]], [[-0.5,2]])]),
    pair("Begin with the intercept on the vertical axis. Add the rise to y and the run to x.",
      ["Start graphing y = (3/2)x − 4 at its y-intercept. Which point is 2 units to the right on the line?", "(2, −1)|(2, −7)|(3, −2)|(2, 3)", "Start at (0, −4). Go right 2 and up 3 to reach (2, −1)."],
      ["On y = −(2/3)x + 1, which point is 3 units right of the y-intercept?", "(3, −1)|(3, 3)|(2, −2)|(3, −2)", "Start at (0, 1). Go right 3 and down 2 to reach (3, −1)."]));

  lesson("3.5 · Arithmetic sequences", 1,
    pair("Subtract a term from the next to find the common difference. Add that same difference again.",
      ["What comes next in the arithmetic sequence 14, 9, 4, −1, …?", "−6|−5|4|6", "9 − 14 = −5. Continue by adding −5 to −1."],
      ["Which rule generates 2, 6, 10, 14, … from the first term?", "Add 4 to the previous term|Multiply the previous term by 3|Add 2 to the previous term|Subtract 4 from the previous term", "6 − 2, 10 − 6 and 14 − 10 all equal 4."]),
    pair("Use aₙ = a₁ + (n − 1)d. There is one fewer step than the term number.",
      ["Find the 18th term of 7, 11, 15, 19, …", "75|79|72|68", "The difference is 4. From term 1 to term 18 there are 17 steps, giving 7 + 17 × 4 = 75."],
      ["Find the 12th term of 30, 27, 24, 21, …", "−3|−6|0|63", "Here d = −3. Compute 30 + 11(−3) = −3."]),
    pair("For an arithmetic sequence, every one-step increase in term number gives the same change in value.",
      ["Can these points belong to one arithmetic sequence?", "Yes, the common difference is −2|Yes, the common difference is 2|Yes, the common difference is −4|No, they cannot", "From n = 1 to 2 the value falls by 2. From 2 to 4 it falls by 4 in two steps. Both rates are −2 per step.", plot("Term 1 is 4, term 2 is 2, and term 4 is −2.",[[1,4],[2,2],[4,-2]],[],true)],
      ["Can one arithmetic sequence pass through these three points?", "No, the changes per step differ|Yes, the common difference is 1|Yes, the common difference is 2|Yes, the common difference is 3", "The values increase by 1 and then by 2 over equal steps. The three points do not lie on a straight line.", plot("The first three terms have values 1, 2 and 4.",[[1,1],[2,2],[3,4]],[],true)]),
    pair("Count how many increases occur after the first row. Multiply by the common difference.",
      ["Row 1 has 16 chairs. Each later row has 3 more chairs than the previous one. How many are in row 15?", "58|61|45|48", "There are 14 increases of 3 after row 1. Calculate 16 + 14 × 3 = 58."],
      ["Row 1 of an orchard has 40 trees. Each new row has 2 fewer. How many trees are in row 9?", "24|22|18|26", "After eight decreases of 2, row 9 has 40 − 8 × 2 = 24 trees."]));

  lesson("3.6 · Point-slope form", 1,
    pair("Use y − y₁ = m(x − x₁). Subtracting a negative coordinate changes the sign to plus.",
      ["Which point-slope equation passes through (−2, 5) with slope 3?", "y − 5 = 3(x + 2)|y + 5 = 3(x − 2)|y − 2 = 3(x + 5)|y − 5 = −3(x + 2)", "Insert x₁ = −2 and y₁ = 5. The x expression becomes x − (−2), or x + 2."],
      ["Which point-slope equation passes through (4, −1) with slope −2?", "y + 1 = −2(x − 4)|y − 1 = −2(x + 4)|y + 4 = −2(x − 1)|y + 1 = 2(x − 4)", "Use y − (−1) on the left and x − 4 on the right."]),
    pair("Substitute the point into y = mx + b to solve for b. The intercept is not necessarily the point’s y-coordinate.",
      ["Which line has slope −2 and passes through (3, 1)?", "y = −2x + 7|y = −2x + 1|y = −2x − 5|y = 2x − 5", "Substitute x = 3 and y = 1. From 1 = −6 + b we get b = 7."],
      ["Which line has slope 1/2 and passes through (−4, 3)?", "y = x/2 + 5|y = x/2 + 1|y = x/2 + 3|y = −x/2 + 1", "Use 3 = (−4)/2 + b. Adding 2 gives b = 5."]),
    pair("Calculate the slope using the two points. Then substitute either point to check the intercept.",
      ["Which line goes through (1, 4) and (3, 10)?", "y = 3x + 1|y = 2x + 2|y = 3x − 1|y = x/3 + 1", "The slope is (10 − 4)/(3 − 1) = 3. Then 4 = 3(1) + b gives b = 1."],
      ["Which line goes through (−2, 5) and (2, −3)?", "y = −2x + 1|y = 2x + 1|y = −2x − 1|y = −x/2 + 4", "The slope is (−3 − 5)/(2 + 2) = −2. Substituting (2, −3) gives −3 = −4 + b, so b = 1."]),
    pair("Distribute the slope across the entire group. Then isolate y.",
      ["Rewrite y − 3 = 4(x − 2) as y = mx + b.", "y = 4x − 5|y = 4x − 11|y = 4x + 1|y = 4x + 5", "Expand to y − 3 = 4x − 8. Add 3 to both sides."],
      ["Rewrite y + 2 = −3(x + 1) as y = mx + b.", "y = −3x − 5|y = −3x − 1|y = −3x + 1|y = 3x − 5", "Distribute −3, then subtract 2 to obtain y = −3x − 3 − 2."]));

  lesson("3.7 · Parallel and perpendicular lines", 3,
    pair("For a perpendicular slope, change the sign and take the reciprocal. The two slopes should multiply to −1.",
      ["What is the slope of a line perpendicular to y = (3/5)x − 2?", "−5/3|5/3|−3/5|3/5", "The negative reciprocal of 3/5 is −5/3. Multiply them to check that the product is −1."],
      ["What slope is perpendicular to −4?", "1/4|−1/4|4|−4", "Write −4 as −4/1. Invert and switch signs to get 1/4."]),
    pair("Parallel lines have equal slopes. Use the new point to calculate the new y-intercept.",
      ["Which line is parallel to 2x + y = 9 and passes through (2, 1)?", "y = −2x + 5|y = −2x + 9|y = x/2|y = 2x − 3", "The original line is y = −2x + 9. Use the same slope in 1 = −2(2) + b to find b = 5."],
      ["Which line through (−3, 4) is parallel to y = x/3 + 2?", "y = x/3 + 5|y = −3x − 5|y = x/3 + 3|y = 3x + 13", "Keep m = 1/3. Substitution gives 4 = −1 + b, so b = 5."]),
    pair("Find the original slope, take its negative reciprocal, then check which new line contains the point.",
      ["Which line through (2, 5) is perpendicular to y = −x/2 + 3?", "y = 2x + 1|y = −x/2 + 6|y = 2x − 1|y = −2x + 9", "The negative reciprocal of −1/2 is 2. Use 5 = 2(2) + b to get b = 1."],
      ["Which line through (3, 0) is perpendicular to y = 3x − 4?", "y = −x/3 + 1|y = x/3 − 1|y = 3x − 9|y = −3x + 9", "The required slope is −1/3. Using (3, 0) gives 0 = −1 + b, or b = 1."]),
    pair("Compare the rise and run of each line. Equal slopes give parallel lines, and a product of −1 gives perpendicular lines.",
      ["How are the solid and dashed lines related?", "Perpendicular|Parallel|The same line|Neither parallel nor perpendicular", "The solid line rises 2 units per square to the right. The dashed line falls 1 for every 2 to the right. Their slopes multiply to −1.",plot("Solid line through (0, −2) and (1, 0). Dashed line through (0, 3) and (2, 2).",[],[[2,-2],[-0.5,3]])],
      ["Which relationship describes these two lines?", "Neither parallel nor perpendicular|Parallel|Perpendicular|The same line", "The slopes are 1 and −1/2. They differ and their product is −1/2, so neither relationship holds.",plot("Solid line through (0, 1) and (1, 2). Dashed line through (0, −2) and (2, −3).",[],[[1,1],[-0.5,-2]])]));

  return { full, quick, maps };
}

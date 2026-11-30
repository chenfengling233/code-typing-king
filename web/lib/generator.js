'use strict';

/**
 * Procedural race snippets. Difficulty controls both total capacity and
 * nesting depth: easy is a short statement, medium adds a function/loop, hard
 * adds branches and a second layer of work.
 */

const IDS = ['alpha', 'beta', 'delta', 'echo', 'nova', 'orbit', 'pixel', 'zeta'];
const TITLES = ['Build', 'Signal', 'Packet', 'Query', 'Loop', 'Cache', 'Trace', 'Deploy'];
const LANGS = ['js', 'python', 'rust', 'cpp', 'sql', 'bash', 'css', 'html', 'hacknet'];

function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function easy(lang, name, a, b, c) {
  if (lang === 'js') return `const ${name} = [${a}, ${b}];\nconsole.log(${name}.length);`;
  if (lang === 'python') return `print(sum([${a}, ${b}, ${c}]))`;
  if (lang === 'rust') return `fn main() {\n    println!("${a}");\n}`;
  if (lang === 'cpp') return `#include <iostream>\nint main() { std::cout << ${a} + ${b}; }`;
  if (lang === 'sql') return `SELECT name FROM players WHERE score > ${a};`;
  if (lang === 'bash') return `echo "${name} ${a}"`;
  if (lang === 'css') return `.${name} {\n  padding: ${ri(4, 16)}px;\n}`;
  if (lang === 'html') return `<!doctype html>\n<p>${name} ${a}</p>`;
  return `scan\nconnect 10.13.${ri(2, 220)}.${ri(2, 200)}`;
}

function medium(lang, name, a, b, c) {
  if (lang === 'js') return `const ${name} = [${a}, ${b}, ${c}];\nconst doubled = ${name}.map(n => n * ${ri(2, 5)});\nconsole.log(doubled.join(', '));`;
  if (lang === 'python') return `def total(values):\n    return sum(values)\n\nprint(total([${a}, ${b}, ${c}]))`;
  if (lang === 'rust') return `fn main() {\n    let mut total = 0;\n    for n in 1..=${ri(5, 30)} {\n        total += n;\n    }\n    println!("{}", total);\n}`;
  if (lang === 'cpp') return `#include <iostream>\nint main() {\n    int a = ${a};\n    int b = ${b};\n    std::cout << a + b << '\\n';\n    return 0;\n}`;
  if (lang === 'sql') return `SELECT name, score\nFROM players\nWHERE score > ${a}\nORDER BY score DESC\nLIMIT ${ri(2, 8)};`;
  if (lang === 'bash') return `set -euo pipefail\nfor f in *.js; do\n  echo "$f"\ndone\necho "${name} ${a}"`;
  if (lang === 'css') return `.${name} {\n  display: flex;\n  gap: ${ri(4, 18)}px;\n  padding: ${ri(8, 24)}px;\n  border-radius: ${ri(4, 16)}px;\n}`;
  if (lang === 'html') return `<!doctype html>\n<html lang="zh-CN">\n<body><h1>${name} ${a}</h1><p>score ${b}</p></body>\n</html>`;
  return `scan\nconnect 10.13.${ri(2, 220)}.${ri(2, 200)}\nprobe\nsshcrack ${pick([21, 22, 80, 443])}\ncat accounts.txt`;
}

function hard(lang, name, a, b, c) {
  if (lang === 'js') return `const ${name} = [${a}, ${b}, ${c}, ${ri(1, 9)}];\nfunction transform(values) {\n  let total = 0;\n  for (const value of values) {\n    if (value % 2 === 0) {\n      total += value * ${ri(2, 6)};\n    } else {\n      total -= value;\n    }\n  }\n  return total;\n}\nconsole.log(transform(${name}));`;
  if (lang === 'python') return `def transform(values):\n    total = 0\n    for value in values:\n        if value % 2 == 0:\n            total += value * ${ri(2, 6)}\n        else:\n            total -= value\n    return total\n\nprint(transform([${a}, ${b}, ${c}, ${ri(1, 9)}]))`;
  if (lang === 'rust') return `fn main() {\n    let mut total = 0;\n    for n in 1..=${ri(8, 40)} {\n        if n % 2 == 0 {\n            total += n * ${ri(2, 6)};\n        } else {\n            total -= n;\n        }\n    }\n    println!("{}", total);\n}`;
  if (lang === 'cpp') return `#include <iostream>\nint main() {\n    int total = 0;\n    for (int n = 1; n <= ${ri(8, 40)}; n++) {\n        if (n % 2 == 0) {\n            total += n * ${ri(2, 6)};\n        } else {\n            total -= n;\n        }\n    }\n    std::cout << total << '\\n';\n    return 0;\n}`;
  if (lang === 'sql') return `SELECT name, score, rank\nFROM players\nWHERE score > ${a} AND rank < ${b}\nGROUP BY name, score, rank\nHAVING score > ${c}\nORDER BY score DESC, name ASC\nLIMIT ${ri(2, 8)};`;
  if (lang === 'bash') return `set -euo pipefail\nfor f in *.js; do\n  if [ -f "$f" ]; then\n    echo "$f"\n    wc -l "$f"\n  else\n    echo "missing"\n  fi\ndone\necho "${name} ${a}"`;
  if (lang === 'css') return `.${name} {\n  display: flex;\n  gap: ${ri(4, 18)}px;\n  padding: ${ri(8, 24)}px;\n  border-radius: ${ri(4, 16)}px;\n}\n.${name}:hover {\n  opacity: 0.8;\n  transform: translateY(-2px);\n}`;
  if (lang === 'html') return `<!doctype html>\n<html lang="zh-CN">\n<body>\n  <section class="${name}">\n    <h1>${name} ${a}</h1>\n    <ul><li>score ${b}</li><li>rank ${c}</li></ul>\n  </section>\n</body>\n</html>`;
  return `scan\nconnect 10.13.${ri(2, 220)}.${ri(2, 200)}\nprobe\nanalyze\nsolve ${ri(10, 99)}${ri(10, 99)}\nsshcrack 22\ncat accounts.txt\ndecrypt config.sys\nrm access.log`;
}

function generate(lang, diff) {
  const actual = LANGS.includes(lang) ? lang : pick(LANGS);
  const level = ['easy', 'medium', 'hard'].includes(diff) ? diff : 'medium';
  const range = level === 'easy' ? [1, 9] : level === 'hard' ? [10, 99] : [3, 48];
  const a = ri(range[0], range[1]), b = ri(range[0], range[1]), c = ri(range[0], range[1]);
  const name = pick(IDS);
  const code = level === 'easy' ? easy(actual, name, a, b, c)
    : level === 'hard' ? hard(actual, name, a, b, c)
      : medium(actual, name, a, b, c);
  const len = code.length;
  const outDiff = len < 90 ? 'easy' : len < 180 ? 'medium' : 'hard';
  return { lang: actual, title: pick(TITLES), code, diff: outDiff };
}

module.exports = { generate, LANGS };

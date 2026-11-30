'use strict';

/**
 * Procedural race snippets.  Every call returns a fresh snippet so a race is
 * not tied to a fixed database entry.
 */

const IDS = ['alpha', 'beta', 'delta', 'echo', 'nova', 'orbit', 'pixel', 'zeta'];
const LANGS = ['js', 'python', 'rust', 'cpp', 'sql', 'bash', 'css', 'html', 'hacknet'];

function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function generate(lang) {
  const actual = LANGS.includes(lang) ? lang : pick(LANGS);
  const a = ri(3, 48), b = ri(3, 48), c = ri(3, 48);
  const name = pick(IDS);
  const port = pick([21, 22, 80, 443]);
  const title = pick(['Build', 'Signal', 'Packet', 'Query', 'Loop', 'Cache', 'Trace', 'Deploy']);
  let code;
  if (actual === 'js') {
    code = `const ${name} = [${a}, ${b}, ${c}];
const doubled = ${name}.map(n => n * ${ri(2, 5)});
console.log(doubled.join(', '));`;
  } else if (actual === 'python') {
    code = `def total(values):
    return sum(values)

print(total([${a}, ${b}, ${c}]))`;
  } else if (actual === 'rust') {
    code = `fn main() {
    let mut total = 0;
    for n in 1..=${ri(5, 30)} {
        total += n;
    }
    println!("{}", total);
}`;
  } else if (actual === 'cpp') {
    code = `#include <iostream>
int main() {
    int a = ${a};
    int b = ${b};
    std::cout << a + b << '\\n';
    return 0;
}`;
  } else if (actual === 'sql') {
    code = `SELECT name, score
FROM players
WHERE score > ${a}
ORDER BY score DESC
LIMIT ${ri(2, 8)};`;
  } else if (actual === 'bash') {
    code = `set -euo pipefail
for f in *.js; do
  echo "$f"
done
echo "${name} ${a}"`;
  } else if (actual === 'css') {
    code = `.${name} {
  display: flex;
  gap: ${ri(4, 18)}px;
  padding: ${ri(8, 24)}px;
  border-radius: ${ri(4, 16)}px;
}`;
  } else if (actual === 'html') {
    code = `<!doctype html>
<html lang="zh-CN">
<body><h1>${name} ${a}</h1><p>score ${b}</p></body>
</html>`;
  } else {
    code = `scan
connect 10.13.${ri(2, 220)}.${ri(2, 200)}
probe
sshcrack ${port}
cat accounts.txt`;
  }
  const len = code.length;
  const diff = len < 110 ? 'easy' : len < 220 ? 'medium' : 'hard';
  return { lang: actual, title, code, diff };
}

module.exports = { generate, LANGS };

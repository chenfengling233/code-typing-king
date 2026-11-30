"""Procedural race snippets.

Difficulty controls both total text size and nesting/depth.  Easy snippets are
short single-purpose lines, medium snippets add a function or loop, and hard
snippets add branches and a second layer of work.
"""

import random

LANGUAGE_IDS = ["js", "python", "rust", "cpp", "sql", "bash", "css", "html", "hacknet"]
_NAMES = ["alpha", "beta", "delta", "echo", "nova", "orbit", "pixel", "zeta"]
_TITLES = ["Build", "Signal", "Packet", "Query", "Loop", "Cache", "Trace", "Deploy"]


def _rng(diff, lang):
    r = random.Random()
    lo, hi = {"easy": (1, 9), "medium": (3, 48), "hard": (10, 99)}[diff]
    r.lo, r.hi = lo, hi
    return r


def _num(r):
    return r.randint(r.lo, r.hi)


def _easy(lang, r, name, a, b, c):
    if lang == "js":
        return "const %s = [%d, %d];\nconsole.log(%s.length);\n" % (name, a, b, name)
    if lang == "python":
        return "print(sum([%d, %d, %d]))\n" % (a, b, c)
    if lang == "rust":
        return 'fn main() {\n    println!("%d");\n}\n' % a
    if lang == "cpp":
        return '#include <iostream>\nint main() { std::cout << %d + %d; }\n' % (a, b)
    if lang == "sql":
        return "SELECT name FROM players WHERE score > %d;\n" % a
    if lang == "bash":
        return 'echo "%s %d"\n' % (name, a)
    if lang == "css":
        return ".%s {\n  padding: %dpx;\n}\n" % (name, r.randint(4, 16))
    if lang == "html":
        return "<!doctype html>\n<p>%s %d</p>\n" % (name, a)
    return "scan\nconnect 10.13.%d.%d\n" % (r.randint(2, 220), r.randint(2, 200))


def _medium(lang, r, name, a, b, c):
    if lang == "js":
        return (
            "const %s = [%d, %d, %d];\n"
            "const %sDoubled = %s.map(n => n * %d);\n"
            "console.log(%sDoubled.join(', '));\n"
        ) % (name, a, b, c, name, name, r.randint(2, 5), name)
    if lang == "python":
        return (
            "def total(values):\n"
            "    return sum(values)\n\n"
            "print(total([%d, %d, %d]))\n"
        ) % (a, b, c)
    if lang == "rust":
        return (
            "fn main() {\n"
            "    let mut total = 0;\n"
            "    for n in 1..=%d {\n"
            "        total += n;\n"
            "    }\n"
            "    println!(\"{}\", total);\n"
            "}\n"
        ) % r.randint(5, 30)
    if lang == "cpp":
        return (
            "#include <iostream>\n"
            "int main() {\n"
            "    int a = %d;\n"
            "    int b = %d;\n"
            "    std::cout << a + b << '\\n';\n"
            "    return 0;\n"
            "}\n"
        ) % (a, b)
    if lang == "sql":
        return (
            "SELECT name, score\n"
            "FROM players\n"
            "WHERE score > %d\n"
            "ORDER BY score DESC\n"
            "LIMIT %d;\n"
        ) % (a, r.randint(2, 8))
    if lang == "bash":
        return (
            "set -euo pipefail\n"
            "for f in *.js; do\n"
            "  echo \"$f\"\n"
            "done\n"
            "echo \"%s %d\"\n"
        ) % (name, a)
    if lang == "css":
        return (
            ".%s {\n"
            "  display: flex;\n"
            "  gap: %dpx;\n"
            "  padding: %dpx;\n"
            "  border-radius: %dpx;\n"
            "}\n"
        ) % (name, r.randint(4, 18), r.randint(8, 24), r.randint(4, 16))
    if lang == "html":
        return (
            "<!doctype html>\n"
            "<html lang=\"zh-CN\">\n"
            "<body><h1>%s %d</h1><p>score %d</p></body>\n"
            "</html>\n"
        ) % (name, a, b)
    return (
        "scan\n"
        "connect 10.13.%d.%d\n"
        "probe\n"
        "sshcrack %d\n"
        "cat accounts.txt\n"
    ) % (r.randint(2, 220), r.randint(2, 200), r.choice([21, 22, 80, 443]))


def _hard(lang, r, name, a, b, c):
    if lang == "js":
        return (
            "const %s = [%d, %d, %d, %d];\n"
            "function transform(values) {\n"
            "  let total = 0;\n"
            "  for (const value of values) {\n"
            "    if (value %% 2 === 0) {\n"
            "      total += value * %d;\n"
            "    } else {\n"
            "      total -= value;\n"
            "    }\n"
            "  }\n"
            "  return total;\n"
            "}\n"
            "console.log(transform(%s));\n"
        ) % (name, a, b, c, _num(r), r.randint(2, 6), name)
    if lang == "python":
        return (
            "def transform(values):\n"
            "    total = 0\n"
            "    for value in values:\n"
            "        if value %% 2 == 0:\n"
            "            total += value * %d\n"
            "        else:\n"
            "            total -= value\n"
            "    return total\n\n"
            "print(transform([%d, %d, %d, %d]))\n"
        ) % (r.randint(2, 6), a, b, c, _num(r))
    if lang == "rust":
        return (
            "fn main() {\n"
            "    let mut total = 0;\n"
            "    for n in 1..=%d {\n"
            "        if n %% 2 == 0 {\n"
            "            total += n * %d;\n"
            "        } else {\n"
            "            total -= n;\n"
            "        }\n"
            "    }\n"
            "    println!(\"{}\", total);\n"
            "}\n"
        ) % (r.randint(8, 40), r.randint(2, 6))
    if lang == "cpp":
        return (
            "#include <iostream>\n"
            "int main() {\n"
            "    int total = 0;\n"
            "    for (int n = 1; n <= %d; n++) {\n"
            "        if (n %% 2 == 0) {\n"
            "            total += n * %d;\n"
            "        } else {\n"
            "            total -= n;\n"
            "        }\n"
            "    }\n"
            "    std::cout << total << '\\n';\n"
            "    return 0;\n"
            "}\n"
        ) % (r.randint(8, 40), r.randint(2, 6))
    if lang == "sql":
        return (
            "SELECT name, score, rank\n"
            "FROM players\n"
            "WHERE score > %d AND rank < %d\n"
            "GROUP BY name, score, rank\n"
            "HAVING score > %d\n"
            "ORDER BY score DESC, name ASC\n"
            "LIMIT %d;\n"
        ) % (a, b, c, r.randint(2, 8))
    if lang == "bash":
        return (
            "set -euo pipefail\n"
            "for f in *.js; do\n"
            "  if [ -f \"$f\" ]; then\n"
            "    echo \"$f\"\n"
            "    wc -l \"$f\"\n"
            "  else\n"
            "    echo \"missing\"\n"
            "  fi\n"
            "done\n"
            "echo \"%s %d\"\n"
        ) % (name, a)
    if lang == "css":
        return (
            ".%s {\n"
            "  display: flex;\n"
            "  gap: %dpx;\n"
            "  padding: %dpx;\n"
            "  border-radius: %dpx;\n"
            "}\n"
            ".%s:hover {\n"
            "  opacity: 0.8;\n"
            "  transform: translateY(-2px);\n"
            "}\n"
        ) % (name, r.randint(4, 18), r.randint(8, 24), r.randint(4, 16), name)
    if lang == "html":
        return (
            "<!doctype html>\n"
            "<html lang=\"zh-CN\">\n"
            "<body>\n"
            "  <section class=\"%s\">\n"
            "    <h1>%s %d</h1>\n"
            "    <ul><li>score %d</li><li>rank %d</li></ul>\n"
            "  </section>\n"
            "</body>\n"
            "</html>\n"
        ) % (name, name, a, b, c)
    return (
        "scan\n"
        "connect 10.13.%d.%d\n"
        "probe\n"
        "analyze\n"
        "solve %d%d\n"
        "sshcrack 22\n"
        "cat accounts.txt\n"
        "decrypt config.sys\n"
        "rm access.log\n"
    ) % (r.randint(2, 220), r.randint(2, 200), r.randint(10, 99), r.randint(10, 99))


def generate(lang: str, diff: str = "medium"):
    """Return (title, code, actual_language)."""
    actual = lang if lang in LANGUAGE_IDS else random.choice(LANGUAGE_IDS)
    diff = diff if diff in ("easy", "medium", "hard") else "medium"
    r = _rng(diff, actual)
    name = random.choice(_NAMES)
    title = random.choice(_TITLES)
    a, b, c = _num(r), _num(r), _num(r)
    if diff == "easy":
        text = _easy(actual, r, name, a, b, c)
    elif diff == "hard":
        text = _hard(actual, r, name, a, b, c)
    else:
        text = _medium(actual, r, name, a, b, c)
    return title, text, actual

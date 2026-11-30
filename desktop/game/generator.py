"""Procedural race snippets.

The same language set is generated on every launch, so a round is not tied to
a fixed list of code samples.  Templates stay deliberately small and readable.
"""

import random

LANGUAGE_IDS = ["js", "python", "rust", "cpp", "sql", "bash", "css", "html", "hacknet"]


def _ident(rng):
    return rng.choice(["alpha", "beta", "delta", "echo", "nova", "orbit", "pixel", "zeta"])


def _num(rng):
    return rng.randint(3, 48)


def _title(rng):
    return rng.choice(["Build", "Signal", "Packet", "Query", "Loop", "Cache", "Trace", "Deploy"])


def generate(lang: str, diff: str = "medium"):
    """Return (title, code, actual_language)."""
    actual = lang if lang in LANGUAGE_IDS else random.choice(LANGUAGE_IDS)
    rng = random.Random()
    diff = diff if diff in ("easy", "medium", "hard") else "medium"
    title = _title(rng)
    lo, hi = (1, 9) if diff == "easy" else ((10, 99) if diff == "hard" else (3, 48))
    a, b, c = rng.randint(lo, hi), rng.randint(lo, hi), rng.randint(lo, hi)
    name = _ident(rng)
    port = rng.choice([21, 22, 80, 443])
    if actual == "js":
        text = (
            "const %s = [%d, %d, %d];\n"
            "const %sDoubled = %s.map(n => n * %d);\n"
            "console.log(%sDoubled.join(', '));\n"
        ) % (name, a, b, c, name, name, rng.randint(2, 5), name)
        if diff == "hard":
            text += "console.log(%s.length);\n" % name
    elif actual == "python":
        text = (
            "def total(values):\n"
            "    return sum(values)\n"
            "\n"
            "print(total([%d, %d, %d]))\n"
        ) % (a, b, c)
    elif actual == "rust":
        text = (
            "fn main() {\n"
            "    let mut total = 0;\n"
            "    for n in 1..=%d {\n"
            "        total += n;\n"
            "    }\n"
            "    println!(\"{}\", total);\n"
            "}\n"
        ) % rng.randint(5, 30)
    elif actual == "cpp":
        text = (
            "#include <iostream>\n"
            "int main() {\n"
            "    int a = %d;\n"
            "    int b = %d;\n"
            "    std::cout << a + b << '\\n';\n"
            "    return 0;\n"
            "}\n"
        ) % (a, b)
    elif actual == "sql":
        text = (
            "SELECT name, score\n"
            "FROM players\n"
            "WHERE score > %d\n"
            "ORDER BY score DESC\n"
            "LIMIT %d;\n"
        ) % (a, rng.randint(2, 8))
    elif actual == "bash":
        text = (
            "set -euo pipefail\n"
            "for f in *.js; do\n"
            "  echo \"$f\"\n"
            "done\n"
            "echo \"%s %d\"\n"
        ) % (name, a)
    elif actual == "css":
        text = (
            ".%s {\n"
            "  display: flex;\n"
            "  gap: %dpx;\n"
            "  padding: %dpx;\n"
            "  border-radius: %dpx;\n"
            "}\n"
        ) % (name, rng.randint(4, 18), rng.randint(8, 24), rng.randint(4, 16))
        if diff == "hard":
            text += ".%s:hover { opacity: 0.8; }\n" % name
    elif actual == "html":
        text = (
            "<!doctype html>\n"
            "<html lang=\"zh-CN\">\n"
            "<body><h1>%s %d</h1><p>score %d</p></body>\n"
            "</html>\n"
        ) % (name, a, b)
    else:
        text = (
            "scan\n"
            "connect 10.13.%d.%d\n"
            "probe\n"
            "sshcrack %d\n"
            "cat accounts.txt\n"
        ) % (rng.randint(2, 220), rng.randint(2, 200), port)
    return title, text, actual

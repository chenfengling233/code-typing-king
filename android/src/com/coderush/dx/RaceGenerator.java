package com.coderush.dx;

import java.util.Random;

/** Procedurally generated race snippets with difficulty-aware size and depth. */
final class RaceGenerator {
    private static final String[] IDS = {"alpha", "beta", "delta", "echo", "nova", "orbit", "pixel", "zeta"};
    private static final String[] TITLES = {"Build", "Signal", "Packet", "Query", "Loop", "Cache", "Trace", "Deploy"};
    private static final String[] LANGS = {"js", "python", "rust", "cpp", "sql", "bash", "css", "html", "hacknet"};
    private static final Random RNG = new Random();

    private RaceGenerator() {}

    private static int ri(int a, int b) { return a + RNG.nextInt(b - a + 1); }
    private static String pick(String[] a) { return a[RNG.nextInt(a.length)]; }

    private static String easy(String lang, String name, int a, int b, int c) {
        if ("js".equals(lang)) return "const " + name + " = [" + a + ", " + b + "];\nconsole.log(" + name + ".length);";
        if ("python".equals(lang)) return "print(sum([" + a + ", " + b + ", " + c + "]))";
        if ("rust".equals(lang)) return "fn main() {\n    println!(\"" + a + "\");\n}";
        if ("cpp".equals(lang)) return "#include <iostream>\nint main() { std::cout << " + a + " + " + b + "; }";
        if ("sql".equals(lang)) return "SELECT name FROM players WHERE score > " + a + ";";
        if ("bash".equals(lang)) return "echo \"" + name + " " + a + "\"";
        if ("css".equals(lang)) return "." + name + " {\n  padding: " + ri(4, 16) + "px;\n}";
        if ("html".equals(lang)) return "<!doctype html>\n<p>" + name + " " + a + "</p>";
        return "scan\nconnect 10.13." + ri(2, 220) + "." + ri(2, 200);
    }

    private static String medium(String lang, String name, int a, int b, int c) {
        if ("js".equals(lang)) return "const " + name + " = [" + a + ", " + b + ", " + c + "];\n"
                + "const doubled = " + name + ".map(n => n * " + ri(2, 5) + ");\n"
                + "console.log(doubled.join(', '));";
        if ("python".equals(lang)) return "def total(values):\n    return sum(values)\n\nprint(total([" + a + ", " + b + ", " + c + "]))";
        if ("rust".equals(lang)) return "fn main() {\n    let mut total = 0;\n    for n in 1..=" + ri(5, 30) + " {\n"
                + "        total += n;\n    }\n    println!(\"{}\", total);\n}";
        if ("cpp".equals(lang)) return "#include <iostream>\nint main() {\n    int a = " + a + ";\n    int b = " + b + ";\n"
                + "    std::cout << a + b << '\\n';\n    return 0;\n}";
        if ("sql".equals(lang)) return "SELECT name, score\nFROM players\nWHERE score > " + a
                + "\nORDER BY score DESC\nLIMIT " + ri(2, 8) + ";";
        if ("bash".equals(lang)) return "set -euo pipefail\nfor f in *.js; do\n  echo \"$f\"\ndone\necho \"" + name + " " + a + "\"";
        if ("css".equals(lang)) return "." + name + " {\n  display: flex;\n  gap: " + ri(4, 18) + "px;\n  padding: "
                + ri(8, 24) + "px;\n  border-radius: " + ri(4, 16) + "px;\n}";
        if ("html".equals(lang)) return "<!doctype html>\n<html lang=\"zh-CN\">\n<body><h1>" + name + " " + a
                + "</h1><p>score " + b + "</p></body>\n</html>";
        return "scan\nconnect 10.13." + ri(2, 220) + "." + ri(2, 200)
                + "\nprobe\nsshcrack " + (RNG.nextBoolean() ? 22 : 21) + "\ncat accounts.txt";
    }

    private static String hard(String lang, String name, int a, int b, int c) {
        if ("js".equals(lang)) return "const " + name + " = [" + a + ", " + b + ", " + c + ", " + ri(1, 9) + "];\n"
                + "function transform(values) {\n  let total = 0;\n  for (const value of values) {\n"
                + "    if (value % 2 === 0) {\n      total += value * " + ri(2, 6) + ";\n    } else {\n"
                + "      total -= value;\n    }\n  }\n  return total;\n}\nconsole.log(transform(" + name + "));";
        if ("python".equals(lang)) return "def transform(values):\n    total = 0\n    for value in values:\n"
                + "        if value % 2 == 0:\n            total += value * " + ri(2, 6) + "\n        else:\n"
                + "            total -= value\n    return total\n\nprint(transform([" + a + ", " + b + ", " + c + ", " + ri(1, 9) + "]))";
        if ("rust".equals(lang)) return "fn main() {\n    let mut total = 0;\n    for n in 1..=" + ri(8, 40) + " {\n"
                + "        if n % 2 == 0 {\n            total += n * " + ri(2, 6) + ";\n        } else {\n"
                + "            total -= n;\n        }\n    }\n    println!(\"{}\", total);\n}";
        if ("cpp".equals(lang)) return "#include <iostream>\nint main() {\n    int total = 0;\n    for (int n = 1; n <= "
                + ri(8, 40) + "; n++) {\n        if (n % 2 == 0) {\n            total += n * " + ri(2, 6) + ";\n"
                + "        } else {\n            total -= n;\n        }\n    }\n    std::cout << total << '\\n';\n    return 0;\n}";
        if ("sql".equals(lang)) return "SELECT name, score, rank\nFROM players\nWHERE score > " + a + " AND rank < " + b
                + "\nGROUP BY name, score, rank\nHAVING score > " + c + "\nORDER BY score DESC, name ASC\nLIMIT " + ri(2, 8) + ";";
        if ("bash".equals(lang)) return "set -euo pipefail\nfor f in *.js; do\n  if [ -f \"$f\" ]; then\n    echo \"$f\"\n"
                + "    wc -l \"$f\"\n  else\n    echo \"missing\"\n  fi\ndone\necho \"" + name + " " + a + "\"";
        if ("css".equals(lang)) return "." + name + " {\n  display: flex;\n  gap: " + ri(4, 18) + "px;\n  padding: "
                + ri(8, 24) + "px;\n  border-radius: " + ri(4, 16) + "px;\n}\n." + name + ":hover {\n"
                + "  opacity: 0.8;\n  transform: translateY(-2px);\n}";
        if ("html".equals(lang)) return "<!doctype html>\n<html lang=\"zh-CN\">\n<body>\n  <section class=\"" + name + "\">\n"
                + "    <h1>" + name + " " + a + "</h1>\n    <ul><li>score " + b + "</li><li>rank " + c + "</li></ul>\n"
                + "  </section>\n</body>\n</html>";
        return "scan\nconnect 10.13." + ri(2, 220) + "." + ri(2, 200)
                + "\nprobe\nanalyze\nsolve " + ri(10, 99) + ri(10, 99)
                + "\nsshcrack 22\ncat accounts.txt\ndecrypt config.sys\nrm access.log";
    }

    static String[] generate(String lang, String diff) {
        String actual = lang;
        boolean known = false;
        for (String l : LANGS) if (l.equals(lang)) known = true;
        if (!known) actual = pick(LANGS);
        String level = "easy".equals(diff) || "hard".equals(diff) ? diff : "medium";
        int lo = "easy".equals(level) ? 1 : "hard".equals(level) ? 10 : 3;
        int hi = "easy".equals(level) ? 9 : "hard".equals(level) ? 99 : 48;
        int a = ri(lo, hi), b = ri(lo, hi), c = ri(lo, hi);
        String name = pick(IDS);
        String code = "easy".equals(level) ? easy(actual, name, a, b, c)
                : "hard".equals(level) ? hard(actual, name, a, b, c)
                : medium(actual, name, a, b, c);
        return new String[]{pick(TITLES), code, actual};
    }
}

package com.coderush.dx;

import java.util.Random;

/** Procedurally generated race snippets for the native Android build. */
final class RaceGenerator {
    private static final String[] IDS = {"alpha", "beta", "delta", "echo", "nova", "orbit", "pixel", "zeta"};
    private static final String[] TITLES = {"Build", "Signal", "Packet", "Query", "Loop", "Cache", "Trace", "Deploy"};
    private static final String[] LANGS = {"js", "python", "rust", "cpp", "sql", "bash", "css", "html", "hacknet"};
    private static final Random RNG = new Random();

    private RaceGenerator() {}

    private static int ri(int a, int b) { return a + RNG.nextInt(b - a + 1); }
    private static String pick(String[] a) { return a[RNG.nextInt(a.length)]; }

    static String[] generate(String lang) {
        String actual = lang;
        if (!"js".equals(lang) && !"python".equals(lang) && !"rust".equals(lang)
                && !"cpp".equals(lang) && !"sql".equals(lang) && !"bash".equals(lang)
                && !"css".equals(lang) && !"html".equals(lang) && !"hacknet".equals(lang)) {
            actual = pick(LANGS);
        }
        int a = ri(3, 48), b = ri(3, 48), c = ri(3, 48);
        String name = pick(IDS);
        String title = pick(TITLES);
        String code;
        if ("js".equals(actual)) {
            code = "const " + name + " = [" + a + ", " + b + ", " + c + "];\n"
                    + "const doubled = " + name + ".map(n => n * " + ri(2, 5) + ");\n"
                    + "console.log(doubled.join(', '));";
        } else if ("python".equals(actual)) {
            code = "def total(values):\n    return sum(values)\n\nprint(total([" + a + ", " + b + ", " + c + "]))";
        } else if ("rust".equals(actual)) {
            code = "fn main() {\n    let mut total = 0;\n    for n in 1..=" + ri(5, 30) + " {\n"
                    + "        total += n;\n    }\n    println!(\"{}\", total);\n}";
        } else if ("cpp".equals(actual)) {
            code = "#include <iostream>\nint main() {\n    int a = " + a + ";\n    int b = " + b + ";\n"
                    + "    std::cout << a + b << '\\n';\n    return 0;\n}";
        } else if ("sql".equals(actual)) {
            code = "SELECT name, score\nFROM players\nWHERE score > " + a
                    + "\nORDER BY score DESC\nLIMIT " + ri(2, 8) + ";";
        } else if ("bash".equals(actual)) {
            code = "set -euo pipefail\nfor f in *.js; do\n  echo \"$f\"\ndone\necho \"" + name + " " + a + "\"";
        } else if ("css".equals(actual)) {
            code = "." + name + " {\n  display: flex;\n  gap: " + ri(4, 18) + "px;\n  padding: "
                    + ri(8, 24) + "px;\n  border-radius: " + ri(4, 16) + "px;\n}";
        } else if ("html".equals(actual)) {
            code = "<!doctype html>\n<html lang=\"zh-CN\">\n<body><h1>" + name + " " + a
                    + "</h1><p>score " + b + "</p></body>\n</html>";
        } else {
            code = "scan\nconnect 10.13." + ri(2, 220) + "." + ri(2, 200)
                    + "\nprobe\nsshcrack " + (RNG.nextBoolean() ? 22 : 21) + "\ncat accounts.txt";
        }
        return new String[]{title, code, actual};
    }
}

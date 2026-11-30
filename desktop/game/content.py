"""Content for Code Rush DX (ASCII code snippets / Hacknet data)."""

RACE_SNIPPETS = [
    (
        "Let it run",
        "const nums = [1, 2, 3, 4, 5];\n"
        "const doubled = nums.map(n => n * 2);\n"
        "console.log(doubled.join(', '));\n",
    ),
    (
        "Small server",
        "const http = require('http');\n"
        "const server = http.createServer((req, res) => {\n"
        "  res.end('ok');\n"
        "});\n"
        "server.listen(3000);\n",
    ),
    (
        "Query",
        "SELECT name, score\n"
        "FROM players\n"
        "WHERE score > 100\n"
        "ORDER BY score DESC;\n",
    ),
    (
        "Roll",
        "fn main() {\n"
        "    let mut total = 0;\n"
        "    for n in 1..=10 {\n"
        "        total += n;\n"
        "    }\n"
        "    println!(\"{}\", total);\n"
        "}\n",
    ),
    (
        "Deploy",
        "set -euo pipefail\n"
        "npm ci\n"
        "npm run build\n"
        "rsync -avz ./dist/ user@server:/var/www/app/\n"
        "echo \"deploy finished\"\n",
    ),
    (
        "Styles",
        ".panel {\n"
        "  display: flex;\n"
        "  gap: 12px;\n"
        "  padding: 16px;\n"
        "  border: 1px solid #23324d;\n"
        "}\n",
    ),
    (
        "Pointers",
        "#include <iostream>\n"
        "int main() {\n"
        "    int value = 42;\n"
        "    int* ptr = &value;\n"
        "    std::cout << *ptr << '\\n';\n"
        "    return 0;\n"
        "}\n",
    ),
    (
        "Greeting",
        "def greet(name: str) -> str:\n"
        "    return f\"hello, {name}\"\n"
        "\n"
        "print(greet(\"ada\"))\n",
    ),
]

LANG_LABELS = {
    "mixed": "混合",
    "js": "JavaScript",
    "python": "Python",
    "rust": "Rust",
    "cpp": "C++",
    "sql": "SQL",
    "bash": "Bash",
    "css": "CSS",
    "html": "HTML",
    "hacknet": "Hacknet",
}

EXTRA_SNIPPETS = {
    "js": [
        (
            "Fetch",
            "async function load(url) {\n"
            "  const res = await fetch(url);\n"
            "  if (!res.ok) throw new Error('bad status');\n"
            "  return res.json();\n"
            "}\n",
        ),
        (
            "Filter",
            "const active = users\n"
            "  .filter(user => user.active)\n"
            "  .map(user => user.name);\n"
            "console.log(active);\n",
        ),
    ],
    "python": [
        (
            "Counter",
            "from collections import Counter\n"
            "\n"
            "words = ['a', 'b', 'a', 'c']\n"
            "print(Counter(words))\n",
        ),
        (
            "Loop",
            "total = 0\n"
            "for n in range(1, 11):\n"
            "    total += n\n"
            "print(f'total = {total}')\n",
        ),
    ],
    "rust": [
        (
            "Option",
            "fn find(items: &[i32], target: i32) -> Option<usize> {\n"
            "    items.iter().position(|&x| x == target)\n"
            "}\n"
            "fn main() { println!(\"{:?}\", find(&[2, 4, 6], 4)); }\n",
        ),
    ],
    "cpp": [
        (
            "Vector",
            "#include <vector>\n"
            "#include <string>\n"
            "int main() {\n"
            "    std::vector<std::string> rows = {\"a\", \"b\"};\n"
            "    for (const auto& row : rows) {\n"
            "        std::cout << row << '\\n';\n"
            "    }\n"
            "    return 0;\n"
            "}\n",
        ),
    ],
    "sql": [
        (
            "Join",
            "SELECT p.name, COUNT(*) AS wins\n"
            "FROM players p\n"
            "JOIN matches m ON m.player_id = p.id\n"
            "GROUP BY p.name\n"
            "HAVING COUNT(*) > 3\n"
            "ORDER BY wins DESC;\n",
        ),
    ],
    "bash": [
        (
            "Backup",
            "set -euo pipefail\n"
            "stamp=$(date +%Y%m%d)\n"
            "tar -czf \"backup-$stamp.tgz\" ./data\n"
            "echo \"backup complete\"\n",
        ),
    ],
    "css": [
        (
            "Card",
            ".card {\n"
            "  display: grid;\n"
            "  gap: 10px;\n"
            "  border-radius: 12px;\n"
            "  background: #0b1220;\n"
            "}\n",
        ),
    ],
    "html": [
        (
            "Page",
            "<!doctype html>\n"
            "<html lang=\"zh-CN\">\n"
            "  <body>\n"
            "    <h1>Code Rush</h1>\n"
            "    <p>type fast</p>\n"
            "  </body>\n"
            "</html>\n",
        ),
    ],
}


def snippets_for(lang: str):
    if lang == "mixed" or lang not in LANG_LABELS:
        return RACE_SNIPPETS
    base = list(RACE_SNIPPETS)
    if lang == "js":
        return [s for s in base if "const" in s[1] or "console" in s[1]] + EXTRA_SNIPPETS["js"]
    if lang == "python":
        return [s for s in base if "def " in s[1] or "print(" in s[1]] + EXTRA_SNIPPETS["python"]
    if lang == "rust":
        return [s for s in base if "fn main" in s[1] and "let" in s[1]] + EXTRA_SNIPPETS["rust"]
    if lang == "cpp":
        return [s for s in base if "#include" in s[1]] + EXTRA_SNIPPETS["cpp"]
    if lang == "sql":
        return [s for s in base if "SELECT" in s[1]] + EXTRA_SNIPPETS["sql"]
    if lang == "bash":
        return [s for s in base if "set -euo" in s[1]] + EXTRA_SNIPPETS["bash"]
    if lang == "css":
        return [s for s in base if ".panel" in s[1]] + EXTRA_SNIPPETS["css"]
    if lang == "html":
        return EXTRA_SNIPPETS["html"]
    return base


HACK_PORTS = [    (21, "FTP", "ftpcrack"),
    (22, "SSH", "sshcrack"),
    (25, "SMTP", "smtpcrack"),
    (80, "HTTP", "httpcrack"),
    (443, "HTTPS", "tlscrack"),
    (445, "SMB", "smbcrack"),
    (3306, "MySQL", "sqlcrack"),
    (3389, "RDP", "rdpcrack"),
    (6379, "Redis", "rediscrack"),
    (27017, "MongoDB", "mongocrack"),
]

HACK_FILES = [
    ("/flag.dat", 50),
    ("/accounts.txt", 25),
    ("/home/readme.txt", 5),
    ("/home/notes.txt", 10),
    ("/sys/config.sys", 15),
    ("/sys/x-server.sys", 20),
    ("/bin/deploy.sh", 15),
    ("/bin/cache.tmp", 5),
]

HACK_HELP = [
    "scan                发现节点",
    "connect <ip>        接入目标",
    "probe               探测开放端口 / 防火墙",
    "analyze             分析防火墙（连续 6 次）",
    "solve <密码>         使用分析出的密码关闭防火墙",
    "ftpcrack 等          按端口号选择破解工具",
    "porthack            全部端口破解 + 防火墙关闭后进入文件层",
    "cat <file>          读取文件（/home/notes.txt 有 DEC 密码）",
    "decypher <file> <pwd> 解密 /home/secret.dec",
    "download <file>     下载文件得分",
    "download *          下载全部文件",
    "rm <file>           删除对方文件",
    "rm *                删除目标全部日志",
    "dc                  断开目标",
    "help / clear        帮助/清屏",
]

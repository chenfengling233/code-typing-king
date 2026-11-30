'use strict';

/**
 * 代码词库。
 * 规则：全部为 ASCII；不含 tab 与反斜杠，方便直接在浏览器里敲。
 * 难度由长度自动推导，避免人工标注漂移。
 */

const LANGS = [
  { id: 'mixed', label: '混合' },
  { id: 'js', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'rust', label: 'Rust' },
  { id: 'cpp', label: 'C++' },
  { id: 'sql', label: 'SQL' },
  { id: 'bash', label: 'Bash' },
  { id: 'hacknet', label: 'Hacknet' },
  { id: 'css', label: 'CSS' },
  { id: 'html', label: 'HTML' },
];

const RACE_SNIPPETS = [
  {
    lang: 'js',
    title: '数组变换',
    code: `const nums = [1, 2, 3, 4, 5];
const doubled = nums.map(n => n * 2);
console.log(doubled.join(", "));`,
  },
  {
    lang: 'js',
    title: '字符串拼接',
    code: `const user = { name: "Ada", age: 36 };
const greeting = "Hello, " + user.name + "!";
console.log(greeting.toUpperCase());`,
  },
  {
    lang: 'js',
    title: '防抖函数',
    code: `function debounce(fn, delay) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}`,
  },
  {
    lang: 'js',
    title: '异步加载',
    code: `async function loadUsers(page = 1) {
  const res = await fetch("/api/users?page=" + page);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const data = await res.json();
  return { items: data.items, total: data.total };
}`,
  },
  {
    lang: 'python',
    title: '斐波那契',
    code: `def fib(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a

print(fib(10))`,
  },
  {
    lang: 'python',
    title: '列表推导',
    code: `squares = [x * x for x in range(10)]
evens = [x for x in squares if x % 2 == 0]
print(sum(evens), len(evens))`,
  },
  {
    lang: 'python',
    title: '词频统计',
    code: `def word_count(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return sorted(counts.items(), key=lambda x: -x[1])`,
  },
  {
    lang: 'python',
    title: '异步并发',
    code: `import asyncio

async def fetch(url, session):
    async with session.get(url) as resp:
        data = await resp.json()
        return data["items"]

async def main(urls):
    tasks = [fetch(u, session) for u in urls]
    return await asyncio.gather(*tasks)`,
  },
  {
    lang: 'rust',
    title: '循环求和',
    code: `fn main() {
    let mut total = 0;
    for i in 1..=10 {
        total += i;
    }
    println!("sum = {}", total);
}`,
  },
  {
    lang: 'rust',
    title: '单词计数',
    code: `fn count_words(text: &str) -> usize {
    text.split_whitespace()
        .filter(|w| !w.is_empty())
        .count()
}`,
  },
  {
    lang: 'rust',
    title: '哈希表',
    code: `use std::collections::HashMap;

fn main() {
    let mut scores = HashMap::new();
    scores.insert("alice", 98);
    scores.insert("bob", 87);
    for (name, score) in &scores {
        println!("{}: {}", name, score);
    }
}`,
  },
  {
    lang: 'cpp',
    title: '循环累加',
    code: `#include <iostream>
using namespace std;

int main() {
    int sum = 0;
    for (int i = 1; i <= 100; i++) {
        sum += i;
    }
    cout << sum << endl;
    return 0;
}`,
  },
  {
    lang: 'cpp',
    title: '筛选偶数',
    code: `vector<int> filter_even(const vector<int>& nums) {
    vector<int> out;
    for (int n : nums) {
        if (n % 2 == 0) out.push_back(n);
    }
    return out;
}`,
  },
  {
    lang: 'cpp',
    title: '遍历 map',
    code: `#include <iostream>
#include <map>
#include <string>

int main() {
    std::map<std::string, int> ages;
    ages["ada"] = 36;
    ages["alan"] = 41;
    for (const auto& [name, age] : ages) {
        std::cout << name << ": " << age << std::endl;
    }
}`,
  },
  {
    lang: 'sql',
    title: '查询用户',
    code: `SELECT id, name, email
FROM users
WHERE active = 1
ORDER BY name
LIMIT 10;`,
  },
  {
    lang: 'sql',
    title: '更新状态',
    code: `UPDATE users
SET active = 0
WHERE last_login < '2023-01-01';`,
  },
  {
    lang: 'sql',
    title: '分组统计',
    code: `SELECT u.name, COUNT(o.id) AS orders
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
WHERE u.created_at > '2024-01-01'
GROUP BY u.name
ORDER BY orders DESC;`,
  },
  {
    lang: 'sql',
    title: '建表语句',
    code: `CREATE TABLE scores (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  points INTEGER DEFAULT 0
);`,
  },
  {
    lang: 'bash',
    title: '遍历日志',
    code: `for file in *.log; do
  echo "checking $file"
  grep -c ERROR "$file"
done`,
  },
  {
    lang: 'bash',
    title: '清理临时文件',
    code: `find . -name "*.tmp" -type f -mtime +7 | while read -r f; do
  echo "removing $f"
  rm -f "$f"
done`,
  },
  {
    lang: 'bash',
    title: '发布脚本',
    code: `set -euo pipefail
npm ci
npm run build
rsync -avz --delete ./dist/ user@server:/var/www/app/
echo "deploy finished"`,
  },
  {
    lang: 'css',
    title: '悬浮卡片',
    code: `.card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  transition: all 0.2s ease;
}`,
  },
  {
    lang: 'css',
    title: '响应式网格',
    code: `.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}
@media (max-width: 720px) {
  .grid { grid-template-columns: 1fr; }
}`,
  },
  {
    lang: 'html',
    title: '卡片结构',
    code: `<div class="card">
  <h2 class="title">Hello</h2>
  <p>Type fast, win faster.</p>
</div>`,
  },
  {
    lang: 'html',
    title: '表单结构',
    code: `<form class="join" action="/join" method="post">
  <input name="nick" placeholder="your name" required>
  <button type="submit">Join</button>
</form>`,
  },
];

const BATTLE_CHUNKS = [
  { lang: 'js', code: `const total = items.reduce((a, b) => a + b, 0);` },
  { lang: 'js', code: `if (user && user.isAdmin) { grantAccess(); }` },
  { lang: 'js', code: `const evens = nums.filter(n => n % 2 === 0);` },
  { lang: 'js', code: `document.querySelector(".card").classList.add("active");` },
  { lang: 'js', code: `const { name, age } = user.profile;` },
  { lang: 'js', code: `try { await save(data); } catch (e) { rollback(); }` },
  { lang: 'js', code: `setTimeout(() => refresh(), 1000 * 60);` },
  { lang: 'js', code: `const sorted = [...list].sort((a, b) => a - b);` },
  { lang: 'python', code: `print(", ".join(str(x) for x in range(10)))` },
  { lang: 'python', code: `with open("data.txt", "r") as f: lines = f.readlines()` },
  { lang: 'python', code: `nums = [x * 2 for x in range(20) if x % 3 == 0]` },
  { lang: 'python', code: `def add(a, b=0): return a + b` },
  { lang: 'python', code: `assert isinstance(data, dict), "expected dict"` },
  { lang: 'python', code: `for key, value in config.items(): print(key, value)` },
  { lang: 'python', code: `result = list(map(lambda x: x ** 2, nums))` },
  { lang: 'rust', code: `let nums: Vec<i32> = (1..=10).collect();` },
  { lang: 'rust', code: `#[derive(Debug, Clone, PartialEq)]` },
  { lang: 'rust', code: `let text = String::from("hello world");` },
  { lang: 'rust', code: `match result { Ok(v) => ok(v), Err(e) => fail(e) }` },
  { lang: 'rust', code: `fn square(x: i32) -> i32 { x * x }` },
  { lang: 'rust', code: `for item in items.iter().filter(|x| x.active) {}` },
  { lang: 'cpp', code: `std::vector<int> nums = {3, 1, 4, 1, 5};` },
  { lang: 'cpp', code: `for (const auto& item : items) { total += item; }` },
  { lang: 'cpp', code: `if (ptr != nullptr) { delete ptr; }` },
  { lang: 'cpp', code: `auto it = std::find(v.begin(), v.end(), 42);` },
  { lang: 'cpp', code: `std::sort(nums.begin(), nums.end());` },
  { lang: 'cpp', code: `int main() { std::cout << "hello" << std::endl; }` },
  { lang: 'sql', code: `SELECT * FROM orders WHERE total > 100;` },
  { lang: 'sql', code: `INSERT INTO users (name, age) VALUES ('alice', 30);` },
  { lang: 'sql', code: `UPDATE users SET active = 0 WHERE last_login < '2023-01-01';` },
  { lang: 'sql', code: `SELECT COUNT(*) FROM logs GROUP BY level;` },
  { lang: 'sql', code: `DELETE FROM sessions WHERE expires_at < NOW();` },
  { lang: 'sql', code: `CREATE INDEX idx_users_email ON users (email);` },
  { lang: 'bash', code: `grep -rn "TODO" ./src | head -20` },
  { lang: 'bash', code: `git commit -m "fix: handle empty input"` },
  { lang: 'bash', code: `docker ps -a | grep "exited"` },
  { lang: 'bash', code: `tar -czf backup.tar.gz ./data` },
  { lang: 'bash', code: `ps aux | grep node | awk '{print $2}'` },
  { lang: 'bash', code: `chmod +x ./deploy.sh && ./deploy.sh` },
  { lang: 'css', code: `.card:hover { transform: translateY(-4px); }` },
  { lang: 'css', code: `display: flex; align-items: center; gap: 12px;` },
  { lang: 'css', code: `@media (max-width: 720px) { .grid { columns: 1; } }` },
  { lang: 'css', code: `border-radius: 12px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);` },
  { lang: 'html', code: `<button class="btn primary" type="submit">Start</button>` },
  { lang: 'html', code: `<link rel="stylesheet" href="/style.css">` },
  { lang: 'html', code: `<meta name="viewport" content="width=device-width, initial-scale=1">` },
];

/**
 * Hacknet 终端词库。
 * 命令风格参考 Hacknet：connect / probe / porthack / sshcrack / cat / exec ...
 * 这些内容在客户端启用 Tab 补全（补全命令、路径与常见文件名）。
 */
const HACKNET_RACE = [
  {
    lang: 'hacknet',
    title: '首次入侵',
    code: `connect 192.168.1.42
probe
porthack
ls
cat accounts.txt`,
  },
  {
    lang: 'hacknet',
    title: '静默扫描',
    code: `scan
connect 10.0.0.17
probe
ftpcrack
ls /home
cat notes.txt`,
  },
  {
    lang: 'hacknet',
    title: '系统配置',
    code: `connect 172.16.0.9
probe
sshcrack
cd sys
cat config.sys
decrypt config.sys`,
  },
  {
    lang: 'hacknet',
    title: '邮件劫持',
    code: `connect 192.168.2.11
probe
smtpcrack
cd mail
cat inbox.txt
download inbox.txt`,
  },
  {
    lang: 'hacknet',
    title: '内核清理',
    code: `connect 203.0.113.7
probe
porthack
cd bin
cat x-server.sys
exec x-server.sys
cd /var/log
rm access.log
clear`,
  },
  {
    lang: 'hacknet',
    title: '痕迹清除',
    code: `connect 198.51.100.24
probe
sshcrack
cd home
cat notes.txt
cd /var/log
rm access.log
disconnect`,
  },
  {
    lang: 'hacknet',
    title: '数据库搬运',
    code: `connect 10.8.0.3
probe
ftpcrack
cd data
cat users.db
download users.db`,
  },
  {
    lang: 'hacknet',
    title: '进程静默',
    code: `connect 10.1.1.5
probe
porthack
ps
kill 1042
rm cache.tmp`,
  },
  {
    lang: 'hacknet',
    title: '缓存排查',
    code: `probe
porthack
ls
cd tmp
cat cache.tmp`,
  },
  {
    lang: 'hacknet',
    title: '发件箱',
    code: `connect 192.168.5.50
probe
smtpcrack
cd mail
cat outbox.txt
download outbox.txt
rm outbox.txt
disconnect`,
  },
  {
    lang: 'hacknet',
    title: '部署脚本',
    code: `connect 192.168.0.23
porthack
ls
cd bin
exec deploy.sh`,
  },
  {
    lang: 'hacknet',
    title: '密码本',
    code: `scan
connect 10.0.4.17
probe
sshcrack
cat password.txt
decrypt password.txt`,
  },
  {
    lang: 'hacknet',
    title: '全链路渗透',
    code: `scan
connect 203.0.113.7
probe
sshcrack
cd sys
cat config.sys
decrypt config.sys
cd /var/log
rm access.log
cd /home
download accounts.txt
disconnect`,
  },
  {
    lang: 'hacknet',
    title: '邮件服务器',
    code: `connect 198.51.100.24
probe
smtpcrack
cd mail
cat inbox.txt
download inbox.txt
cd /home
cat password.txt
decrypt password.txt
rm password.txt
disconnect`,
  },
  {
    lang: 'hacknet',
    title: '收尾',
    code: `connect 10.1.1.5
porthack
ps
kill 4021
cd /var/log
rm access.log
cd /home
rm cache.tmp
clear
reboot`,
  },
];

const HACKNET_CHUNKS = [
  { lang: 'hacknet', code: 'connect 192.168.1.42' },
  { lang: 'hacknet', code: 'connect 10.0.0.17' },
  { lang: 'hacknet', code: 'connect 203.0.113.7' },
  { lang: 'hacknet', code: 'cat sys/config.sys' },
  { lang: 'hacknet', code: 'cat accounts.txt' },
  { lang: 'hacknet', code: 'cat password.txt' },
  { lang: 'hacknet', code: 'cat notes.txt' },
  { lang: 'hacknet', code: 'cat inbox.txt' },
  { lang: 'hacknet', code: 'cat outbox.txt' },
  { lang: 'hacknet', code: 'cd /var/log' },
  { lang: 'hacknet', code: 'cd /home' },
  { lang: 'hacknet', code: 'cd sys' },
  { lang: 'hacknet', code: 'rm log/access.log' },
  { lang: 'hacknet', code: 'rm cache.tmp' },
  { lang: 'hacknet', code: 'kill 4021' },
  { lang: 'hacknet', code: 'exec x-server.sys' },
  { lang: 'hacknet', code: 'exec deploy.sh' },
  { lang: 'hacknet', code: 'decrypt accounts.txt' },
  { lang: 'hacknet', code: 'decrypt config.sys' },
  { lang: 'hacknet', code: 'download inbox.txt' },
  { lang: 'hacknet', code: 'download users.db' },
  { lang: 'hacknet', code: 'disconnect' },
  {
    lang: 'hacknet',
    code: `connect 192.168.1.42
probe
porthack`,
  },
  {
    lang: 'hacknet',
    code: `scan
connect 10.0.0.17
probe
sshcrack`,
  },
  {
    lang: 'hacknet',
    code: `connect 203.0.113.7
probe
porthack
cd sys
cat config.sys`,
  },
  {
    lang: 'hacknet',
    code: `cd /var/log
ls
rm access.log`,
  },
  {
    lang: 'hacknet',
    code: `connect 198.51.100.24
smtpcrack
cd mail
cat inbox.txt
download inbox.txt`,
  },
  {
    lang: 'hacknet',
    code: `ps
kill 4021
rm cache.tmp
clear`,
  },
];

for (const s of HACKNET_RACE) RACE_SNIPPETS.push(s);
for (const c of HACKNET_CHUNKS) BATTLE_CHUNKS.push(c);

function raceDiff(snippet) {
  const n = snippet.code.length;
  if (snippet.lang === 'hacknet') {
    if (n <= 90) return 'easy';
    if (n <= 130) return 'medium';
    return 'hard';
  }
  if (n <= 120) return 'easy';
  if (n <= 190) return 'medium';
  return 'hard';
}

function chunkDiff(chunk) {
  const n = chunk.code.length;
  if (chunk.lang === 'hacknet') {
    if (n <= 28) return 'easy';
    if (n <= 55) return 'medium';
    return 'hard';
  }
  if (n <= 45) return 'easy';
  if (n <= 65) return 'medium';
  return 'hard';
}

for (const s of RACE_SNIPPETS) s.diff = raceDiff(s);
for (const c of BATTLE_CHUNKS) c.diff = chunkDiff(c);

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function filterByLang(pool, lang) {
  if (!lang || lang === 'mixed') return pool.slice();
  return pool.filter((x) => x.lang === lang);
}

/**
 * 竞速：优先 语言+难度，逐级放宽。
 */
function pickRaceSnippet(lang, diff) {
  const byLang = filterByLang(RACE_SNIPPETS, lang);
  const pools = [
    byLang.filter((s) => s.diff === diff),
    byLang,
    RACE_SNIPPETS.filter((s) => s.diff === diff),
    RACE_SNIPPETS,
  ];
  for (const p of pools) {
    if (p.length) return p[Math.floor(Math.random() * p.length)];
  }
  return RACE_SNIPPETS[0];
}

/**
 * 攻防：构造一条足够长的个人题目队列（洗牌后循环），至少 8 段。
 */
function makeBattleQueue(lang, diff) {
  const byLang = filterByLang(BATTLE_CHUNKS, lang);
  const pools = [
    byLang.filter((c) => c.diff === diff),
    byLang,
    BATTLE_CHUNKS.filter((c) => c.diff === diff),
    BATTLE_CHUNKS,
  ];
  let pool = null;
  for (const p of pools) {
    if (p.length >= 4) {
      pool = p;
      break;
    }
  }
  if (!pool) pool = BATTLE_CHUNKS;
  let out = shuffle(pool);
  while (out.length < 8) out = out.concat(shuffle(pool));
  return out.slice(0, 60);
}

function langLabel(id) {
  const found = LANGS.find((l) => l.id === id);
  return found ? found.label : id;
}

module.exports = {
  LANGS,
  RACE_SNIPPETS,
  BATTLE_CHUNKS,
  pickRaceSnippet,
  makeBattleQueue,
  langLabel,
};

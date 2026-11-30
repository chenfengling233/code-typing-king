#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""代码打字王 · GitHub 登录与开源发布窗口.

使用 GitHub OAuth Device Flow（不读取浏览器 Cookie，不保存账号密码）。
授权得到的 token 只保存在本机 %LOCALAPPDATA%\\CodeTypingKing 下。
"""

import base64
import json
import os
import queue
import re
import subprocess
import sys
import threading
import time
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, ttk
import urllib.error
import urllib.parse
import urllib.request
import webbrowser

CLIENT_ID = "Iv1.b507a08c87ecfe98"  # GitHub CLI 公共 OAuth App，支持 Device Flow
USER_AGENT = "CodeTypingKing-GitHub-Publisher"
TOKEN_DIR = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "CodeTypingKing"
TOKEN_FILE = TOKEN_DIR / "github_token"
BG = "#05070d"
PANEL = "#0b1220"
PANEL2 = "#111a2a"
LINE = "#263a55"
TEXT = "#ffffff"
MUTED = "#cbd7e8"
DIM = "#93a8c4"
CYAN = "#3fe0ff"
PINK = "#ff5f8f"
LIME = "#b6ff5c"
AMBER = "#ffc857"


class GitHubAPI:
    def __init__(self, token=None):
        self.token = token

    def request(self, method, path, data=None, raw=False, timeout=30):
        url = path if path.startswith("http") else "https://api.github.com" + path
        body = None
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": USER_AGENT,
            "X-GitHub-Api-Version": "2022-11-28",
        }
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        if data is not None:
            body = json.dumps(data).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                payload = r.read()
                return r.status, (payload if raw else json.loads(payload.decode("utf-8")))
        except urllib.error.HTTPError as e:
            payload = e.read()
            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                msg = payload.decode("utf-8", "replace")
            return e.code, msg
        except Exception as e:
            return 0, {"message": str(e)}

    def user(self):
        return self.request("GET", "/user")

    def create_repo(self, owner, name, description, private):
        code, data = self.request(
            "POST", "/user/repos",
            {"name": name, "description": description, "private": bool(private), "auto_init": False},
        )
        if code == 201:
            return data
        if code == 422:
            code2, data2 = self.request("GET", "/repos/%s/%s" % (owner, name))
            if code2 == 200:
                return data2
        raise RuntimeError("创建仓库失败：%s" % (data.get("message") if isinstance(data, dict) else data))

    def ref(self, owner, repo, branch):
        return self.request("GET", "/repos/%s/%s/git/ref/heads/%s" % (owner, repo, branch))

    def blob(self, owner, repo, content):
        return self.request(
            "POST", "/repos/%s/%s/git/blobs" % (owner, repo),
            {"content": base64.b64encode(content).decode("ascii"), "encoding": "base64"},
        )

    def tree(self, owner, repo, entries, base_tree=None):
        payload = {"tree": entries}
        if base_tree:
            payload["base_tree"] = base_tree
        return self.request("POST", "/repos/%s/%s/git/trees" % (owner, repo), payload)

    def commit(self, owner, repo, message, tree_sha, parents):
        return self.request(
            "POST", "/repos/%s/%s/git/commits" % (owner, repo),
            {"message": message, "tree": tree_sha, "parents": parents},
        )

    def create_ref(self, owner, repo, branch, sha):
        return self.request(
            "POST", "/repos/%s/%s/git/refs" % (owner, repo),
            {"ref": "refs/heads/" + branch, "sha": sha},
        )

    def update_ref(self, owner, repo, branch, sha):
        return self.request(
            "PATCH", "/repos/%s/%s/git/refs/heads/%s" % (owner, repo, branch),
            {"sha": sha, "force": True},
        )

    def update_repo(self, owner, repo):
        return self.request("PATCH", "/repos/%s/%s" % (owner, repo), {"default_branch": "main"})


def collect_files(root):
    ignore_dirs = {".git", "__pycache__", "node_modules", "buildtools", "shots", "python", "dist"}
    files = []
    root = Path(root)
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        if any(part in ignore_dirs for part in rel.parts):
            continue
        if path.suffix.lower() in (".pyc", ".zip", ".log"):
            continue
        files.append((rel.as_posix(), path))
    return sorted(files, key=lambda x: x[0])


class App:
    def __init__(self, root):
        self.root = root
        root.title("代码打字王 · GitHub 登录与发布")
        root.geometry("820x720")
        root.minsize(720, 600)
        root.configure(bg=BG)
        try:
            ico = Path(__file__).resolve().parent / "icon.ico"
            if ico.exists():
                root.iconbitmap(str(ico))
        except Exception:
            pass
        self.api = GitHubAPI()
        self.user = None
        self.q = queue.Queue()
        self.busy = False
        self.device_code = None
        self.polling = False
        self.after_id = None
        self._build()
        self.root.after(100, self._drain)
        self._load_saved_token()

    def font(self, size=11, bold=True):
        return ("Microsoft YaHei UI", size, "bold" if bold else "normal")

    def _build(self):
        header = tk.Frame(self.root, bg=BG)
        header.pack(fill="x", padx=24, pady=(18, 8))
        tk.Label(header, text="代码打字王", bg=BG, fg=TEXT, font=self.font(26)).pack(anchor="w")
        tk.Label(header, text="GitHub 登录 · 一键开源发布", bg=BG, fg=CYAN, font=self.font(12)).pack(anchor="w")

        body = tk.Frame(self.root, bg=BG)
        body.pack(fill="both", expand=True, padx=24, pady=8)

        # Login panel
        lp = tk.Frame(body, bg=PANEL, highlightbackground=LINE, highlightthickness=1)
        lp.pack(fill="x", pady=(0, 12))
        tk.Label(lp, text="1. GitHub 登录", bg=PANEL, fg=CYAN, font=self.font(13)).pack(anchor="w", padx=18, pady=(14, 4))
        tk.Label(
            lp,
            text="点击登录后，浏览器会打开 GitHub 授权页；输入下方代码并确认。\n不会读取浏览器 Cookie，也不会保存账号密码。",
            bg=PANEL, fg=MUTED, font=self.font(10), justify="left",
        ).pack(anchor="w", padx=18)
        row = tk.Frame(lp, bg=PANEL)
        row.pack(fill="x", padx=18, pady=(10, 4))
        self.login_btn = tk.Button(
            row, text="登录 GitHub", command=self.start_login,
            bg=CYAN, fg="#041018", activebackground="#7feeff", activeforeground="#041018",
            font=self.font(11), relief="flat", padx=18, pady=8, cursor="hand2",
        )
        self.login_btn.pack(side="left")
        self.user_label = tk.Label(row, text="未登录", bg=PANEL, fg=AMBER, font=self.font(11))
        self.user_label.pack(side="left", padx=16)
        self.logout_btn = tk.Button(
            row, text="退出登录", command=self.logout,
            bg=PANEL2, fg=MUTED, activebackground=LINE, activeforeground=TEXT,
            font=self.font(10), relief="flat", padx=12, pady=8, cursor="hand2",
        )
        self.logout_btn.pack(side="right")

        self.code_frame = tk.Frame(lp, bg=PANEL)
        self.code_frame.pack(fill="x", padx=18, pady=(8, 14))
        self.code_label = tk.Label(
            self.code_frame, text="", bg="#07131f", fg=TEXT,
            font=("Consolas", 26, "bold"), padx=18, pady=10,
        )
        self.code_label.pack(side="left")
        self.copy_btn = tk.Button(
            self.code_frame, text="复制代码", command=self.copy_code,
            bg=PANEL2, fg=MUTED, font=self.font(10), relief="flat", padx=12, pady=8, cursor="hand2",
        )
        self.copy_btn.pack(side="left", padx=10)
        self.open_btn = tk.Button(
            self.code_frame, text="打开授权页", command=self.open_device_page,
            bg=PANEL2, fg=MUTED, font=self.font(10), relief="flat", padx=12, pady=8, cursor="hand2",
        )
        self.open_btn.pack(side="left")
        self.login_status = tk.Label(lp, text="", bg=PANEL, fg=DIM, font=self.font(9), justify="left")
        self.login_status.pack(anchor="w", padx=18, pady=(0, 12))
        self.code_frame.pack_forget()

        # Publish panel
        pp = tk.Frame(body, bg=PANEL, highlightbackground=LINE, highlightthickness=1)
        pp.pack(fill="both", expand=True)
        tk.Label(pp, text="2. 创建仓库并推送源码", bg=PANEL, fg=CYAN, font=self.font(13)).pack(anchor="w", padx=18, pady=(14, 6))

        form = tk.Frame(pp, bg=PANEL)
        form.pack(fill="x", padx=18)
        tk.Label(form, text="源码目录", bg=PANEL, fg=MUTED, font=self.font(10)).grid(row=0, column=0, sticky="w", pady=4)
        default_src = Path(__file__).resolve().parent.parent / "代码打字王-开源"
        if not default_src.exists():
            default_src = Path(__file__).resolve().parent / "source"
        self.src_var = tk.StringVar(value=str(default_src))
        src_entry = tk.Entry(form, textvariable=self.src_var, bg=PANEL2, fg=TEXT, insertbackground=TEXT,
                             font=self.font(10), relief="flat", highlightbackground=LINE, highlightthickness=1)
        src_entry.grid(row=0, column=1, sticky="ew", padx=8, pady=4, ipady=6)
        tk.Button(form, text="选择…", command=self.choose_dir, bg=PANEL2, fg=MUTED,
                  font=self.font(9), relief="flat", padx=10, cursor="hand2").grid(row=0, column=2, pady=4)

        tk.Label(form, text="仓库名", bg=PANEL, fg=MUTED, font=self.font(10)).grid(row=1, column=0, sticky="w", pady=4)
        self.repo_var = tk.StringVar(value="code-typing-king")
        repo_entry = tk.Entry(form, textvariable=self.repo_var, bg=PANEL2, fg=TEXT, insertbackground=TEXT,
                              font=self.font(10), relief="flat", highlightbackground=LINE, highlightthickness=1)
        repo_entry.grid(row=1, column=1, sticky="ew", padx=8, pady=4, ipady=6)

        tk.Label(form, text="描述", bg=PANEL, fg=MUTED, font=self.font(10)).grid(row=2, column=0, sticky="w", pady=4)
        self.desc_var = tk.StringVar(value="代码打字王：Hacknet 防火墙/解密 + 局域网代码打字竞速 + 联机大厅")
        desc_entry = tk.Entry(form, textvariable=self.desc_var, bg=PANEL2, fg=TEXT, insertbackground=TEXT,
                              font=self.font(10), relief="flat", highlightbackground=LINE, highlightthickness=1)
        desc_entry.grid(row=2, column=1, sticky="ew", padx=8, pady=4, ipady=6, columnspan=2)

        opt = tk.Frame(pp, bg=PANEL)
        opt.pack(fill="x", padx=18, pady=(8, 0))
        self.private_var = tk.BooleanVar(value=False)
        tk.Checkbutton(opt, text="私有仓库", variable=self.private_var, bg=PANEL, fg=MUTED,
                       selectcolor=PANEL2, activebackground=PANEL, activeforeground=TEXT,
                       font=self.font(10)).pack(side="left")
        self.publish_btn = tk.Button(
            opt, text="请先登录", command=self.start_publish,
            bg=LIME, fg="#08120a", activebackground="#d6ff9d", activeforeground="#08120a",
            font=self.font(11), relief="flat", padx=18, pady=8, cursor="hand2",
            state="disabled",
        )
        self.publish_btn.pack(side="right")

        self.progress = ttk.Progressbar(pp, mode="determinate", maximum=100)
        self.progress.pack(fill="x", padx=18, pady=(10, 4))
        self.log = tk.Text(pp, height=10, bg="#050b13", fg=MUTED, insertbackground=TEXT,
                           font=("Consolas", 9), relief="flat", wrap="word")
        self.log.pack(fill="both", expand=True, padx=18, pady=(4, 14))
        self.log.configure(state="disabled")

    def log_line(self, text):
        self.log.configure(state="normal")
        self.log.insert("end", text + "\n")
        self.log.see("end")
        self.log.configure(state="disabled")

    def set_status(self, text, color=DIM):
        self.login_status.configure(text=text, fg=color)

    def _drain(self):
        try:
            while True:
                fn = self.q.get_nowait()
                fn()
        except queue.Empty:
            pass
        self.root.after(120, self._drain)

    def copy_code(self):
        code = self.code_label.cget("text")
        if code:
            self.root.clipboard_clear()
            self.root.clipboard_append(code)
            self.set_status("授权代码已复制。请在浏览器中粘贴并确认。", LIME)

    def open_device_page(self):
        webbrowser.open("https://github.com/login/device")

    def choose_dir(self):
        d = filedialog.askdirectory(initialdir=str(Path(self.src_var.get()).parent if Path(self.src_var.get()).exists() else Path.home()))
        if d:
            self.src_var.set(d)

    def _load_saved_token(self):
        try:
            if TOKEN_FILE.exists():
                token = TOKEN_FILE.read_text(encoding="utf-8").strip()
                if token:
                    threading.Thread(target=self._verify_token, args=(token,), daemon=True).start()
        except Exception:
            pass

    def _verify_token(self, token):
        api = GitHubAPI(token)
        code, data = api.user()
        if code == 200:
            self.q.put(lambda: self._logged_in(token, data))
        else:
            self.q.put(lambda: self.set_status("本地 token 已失效，请重新登录。", AMBER))

    def _logged_in(self, token, data):
        self.api = GitHubAPI(token)
        self.user = data
        self.user_label.configure(text="✓ " + data.get("login", "GitHub"), fg=LIME)
        self.publish_btn.configure(state="normal", text="创建仓库并推送")
        self.set_status("已登录。可以创建仓库并推送。", LIME)
        self.log_line("GitHub 用户：" + data.get("login", "") + "  (" + data.get("html_url", "") + ")")

    def start_login(self):
        if self.busy:
            return
        self.busy = True
        self.login_btn.configure(state="disabled", text="请求中…")
        self.set_status("正在向 GitHub 申请设备授权代码…", AMBER)
        threading.Thread(target=self._device_flow, daemon=True).start()

    def _device_flow(self):
        try:
            data = urllib.parse.urlencode({"client_id": CLIENT_ID, "scope": "repo read:user"}).encode()
            req = urllib.request.Request(
                "https://github.com/login/device/code", data=data,
                headers={"Accept": "application/json", "User-Agent": USER_AGENT},
            )
            with urllib.request.urlopen(req, timeout=30) as r:
                info = json.loads(r.read().decode("utf-8"))
            self.device_code = info["device_code"]
            code = info["user_code"]
            interval = max(5, int(info.get("interval", 5)))
            expires = int(info.get("expires_in", 900))
            self.q.put(lambda: self._show_device_code(code))
            webbrowser.open(info.get("verification_uri", "https://github.com/login/device"))
            deadline = time.time() + expires
            while time.time() < deadline and self.device_code:
                time.sleep(interval)
                body = urllib.parse.urlencode({
                    "client_id": CLIENT_ID,
                    "device_code": self.device_code,
                    "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
                }).encode()
                req = urllib.request.Request(
                    "https://github.com/login/oauth/access_token", data=body,
                    headers={"Accept": "application/json", "User-Agent": USER_AGENT},
                )
                with urllib.request.urlopen(req, timeout=30) as r:
                    token_info = json.loads(r.read().decode("utf-8"))
                if token_info.get("access_token"):
                    token = token_info["access_token"]
                    self._save_token(token)
                    api = GitHubAPI(token)
                    code2, user = api.user()
                    if code2 != 200:
                        raise RuntimeError("获取用户失败：" + str(user))
                    self.q.put(lambda: self._login_done(token, user))
                    return
                err = token_info.get("error")
                if err == "authorization_pending":
                    continue
                if err == "slow_down":
                    interval += 3
                    continue
                if err in ("expired_token", "access_denied"):
                    raise RuntimeError("授权失败：" + err)
        except Exception as e:
            msg = str(e)
            self.q.put(lambda msg=msg: self._login_failed(msg))

    def _show_device_code(self, code):
        self.code_label.configure(text=code)
        self.code_frame.pack(fill="x", padx=18, pady=(8, 14))
        self.login_btn.configure(state="disabled", text="等待授权…")
        self.set_status("浏览器已打开。输入代码 " + code + " 并确认授权。", CYAN)

    def _login_done(self, token, user):
        self.busy = False
        self.device_code = None
        self._logged_in(token, user)
        self.login_btn.configure(state="normal", text="重新登录")
        self.code_frame.pack_forget()
        self.set_status("登录成功，token 已保存到本机。", LIME)

    def _login_failed(self, msg):
        self.busy = False
        self.device_code = None
        self.login_btn.configure(state="normal", text="登录 GitHub")
        self.set_status("登录失败：" + msg, PINK)
        self.log_line("登录失败：" + msg)

    def _save_token(self, token):
        TOKEN_DIR.mkdir(parents=True, exist_ok=True)
        TOKEN_FILE.write_text(token, encoding="utf-8")
        if os.name == "nt":
            subprocess.run(
                ["icacls", str(TOKEN_FILE), "/inheritance:r", "/grant:r", os.environ.get("USERNAME", "") + ":F"],
                capture_output=True, creationflags=0x08000000,
            )

    def logout(self):
        self.api = GitHubAPI()
        self.user = None
        self.user_label.configure(text="未登录", fg=AMBER)
        self.publish_btn.configure(state="disabled", text="请先登录")
        try:
            TOKEN_FILE.unlink(missing_ok=True)
        except Exception:
            pass
        self.set_status("已退出登录，本机 token 已删除。", MUTED)

    def start_publish(self):
        if self.busy:
            return
        if not self.user:
            self.set_status("请先完成 GitHub 登录。", AMBER)
            return
        src = Path(self.src_var.get())
        if not src.exists():
            messagebox.showerror("源码目录不存在", str(src))
            return
        name = self.repo_var.get().strip()
        if not re.match(r"^[A-Za-z0-9_.-]{1,100}$", name):
            messagebox.showerror("仓库名不合法", "请填写 GitHub 仓库名，例如 code-typing-king")
            return
        self.busy = True
        self.publish_btn.configure(state="disabled", text="推送中…")
        threading.Thread(
            target=self._publish, args=(src, name, self.desc_var.get().strip(), self.private_var.get()),
            daemon=True,
        ).start()

    def _publish(self, src, name, desc, private):
        try:
            owner = self.user["login"]
            self.q.put(lambda: self.log_line("创建/检查仓库 " + owner + "/" + name + " …"))
            repo = self.api.create_repo(owner, name, desc, private)
            branch = repo.get("default_branch") or "main"
            self.q.put(lambda: self.log_line("仓库： " + repo.get("html_url", "")))

            files = collect_files(src)
            if not files:
                raise RuntimeError("源码目录为空")
            total = len(files) + 5
            self.q.put(lambda: self.progress.configure(maximum=total, value=0))

            entries = []
            for i, (rel, path) in enumerate(files):
                content = path.read_bytes()
                code, data = self.api.blob(owner, name, content)
                if code not in (200, 201):
                    raise RuntimeError("上传 blob 失败：" + rel + " " + str(data))
                entries.append({"path": rel, "mode": "100644", "type": "blob", "sha": data["sha"]})
                self.q.put(lambda i=i, rel=rel: (self.progress.configure(value=i + 1), self.log_line("  + " + rel)))

            parents = []
            base_tree = None
            rcode, refdata = self.api.ref(owner, name, branch)
            if rcode == 200:
                parents = [refdata["object"]["sha"]]
                ccode, cdata = self.api.request("GET", "/repos/%s/%s/git/commits/%s" % (owner, name, parents[0]))
                if ccode == 200:
                    base_tree = cdata.get("tree", {}).get("sha")
            tcode, tdata = self.api.tree(owner, name, entries, base_tree)
            if tcode not in (200, 201):
                raise RuntimeError("创建 tree 失败：" + str(tdata))
            ccode, cdata = self.api.commit(owner, name, "代码打字王 v2.0.0 · 四版本开源", tdata["sha"], parents)
            if ccode not in (200, 201):
                raise RuntimeError("创建 commit 失败：" + str(cdata))
            if parents:
                rcode2, rdata = self.api.update_ref(owner, name, branch, cdata["sha"])
            else:
                rcode2, rdata = self.api.create_ref(owner, name, branch, cdata["sha"])
            if rcode2 not in (200, 201):
                raise RuntimeError("更新分支失败：" + str(rdata))
            self.api.update_repo(owner, name)
            url = repo.get("html_url") or ("https://github.com/%s/%s" % (owner, name))
            self.q.put(lambda: self._publish_done(url))
        except Exception as e:
            msg = str(e)
            self.q.put(lambda msg=msg: self._publish_failed(msg))

    def _publish_done(self, url):
        self.busy = False
        self.publish_btn.configure(state="normal", text="再次推送")
        self.progress.configure(value=self.progress.cget("maximum"))
        self.log_line("发布成功：" + url)
        self.set_status("已开源到 GitHub：" + url, LIME)
        if messagebox.askyesno("发布成功", "已推送到：\n" + url + "\n\n是否在浏览器打开？"):
            webbrowser.open(url)

    def _publish_failed(self, msg):
        self.busy = False
        self.publish_btn.configure(state="normal", text="重试推送")
        self.log_line("推送失败：" + msg)
        self.set_status("推送失败：" + msg, PINK)


def main():
    root = tk.Tk()
    App(root)
    root.mainloop()


if __name__ == "__main__":
    main()

"""Authoritative Hacknet battle for Code Rush DX."""

import base64
import random
import time

from .content import HACK_FILES, HACK_HELP, HACK_PORTS


class HackGame:
    def __init__(self, mode: str, bot_count: int = 1, factions: int = 0):
        self.mode = mode
        self.started = time.monotonic()
        self.duration = 180.0
        self.end_at = self.started + self.duration
        self.score = 0
        self.bot_score = 0
        self.bot_count = max(1, min(8, int(bot_count)))
        self.factions = factions if factions in (0, 2, 3) else 0
        self.bot_scores = [0 for _ in range(self.bot_count)]
        self.target = ""
        self.ip = "10.13.%d.%d" % (random.randint(20, 220), random.randint(2, 200))
        self.probed = False
        self.access = False
        self.cracked = set()
        self.downloaded = set()
        self.deleted = set()
        self.ports = random.sample(HACK_PORTS, random.randint(2, 4))
        self.files = {path: {"points": points, "downloaded": False, "deleted": False} for path, points in HACK_FILES}
        self.files["/home/secret.dec"] = {"points": 40, "downloaded": False, "deleted": False, "encrypted": True}
        self.own_files = {path: {"points": points, "deleted": False} for path, points in HACK_FILES}
        self.fw_password = "".join(random.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))
        self.fw_analyze = 0
        self.fw_solved = False
        self.dec_password = "ghost"
        self.decrypted = False
        self.lock_until = 0.0
        self.alarm_bots = []
        self.next_attack = self.started + random.uniform(6.0, 10.0)
        self.logs = [
            "HACKNET REMOTE SHELL // " + ("混战" if mode == "melee" else "攻防"),
            "输入 help 查看指令。",
            "scan 发现节点，connect <ip> 接入。",
            "目标有防火墙：probe → analyze ×6 → solve <密码>。",
        ]
        self.finished = False
        self.reason = ""
        self.next_bot = self.started + random.uniform(2.5, 5.0)
        self.recrack = 0

    def log(self, text: str):
        self.logs.append(text)
        if len(self.logs) > 80:
            self.logs = self.logs[-80:]

    def start_fields(self):
        # HACK_START|mode|bot_count|duration_ms|target_ip
        return [self.mode, str(self.bot_count), str(int(self.duration * 1000)), self.ip]

    def execute(self, line: str):
        if self.finished:
            return
        if time.monotonic() < self.lock_until:
            self.log("系统文件恢复中，输入锁定 %d 秒" % max(1, int(self.lock_until - time.monotonic())))
            return
        cmd = (line or "").strip()
        if not cmd:
            return
        low = cmd.lower()
        self.log("> " + cmd)
        if low == "help":
            for row in HACK_HELP:
                self.log("  " + row)
            return
        if low == "clear":
            self.logs = []
            return
        if low == "scan":
            self.log("发现节点 NEURO  " + self.ip)
            return
        if low.startswith("connect"):
            arg = cmd[len("connect"):].strip()
            if arg != self.ip:
                self.log("IP 不存在：" + (arg or "(空)"))
            else:
                self.target = "NEURO"
                self.log("已接入 NEURO  " + self.ip)
            return
        if low == "probe":
            if not self.target:
                self.log("没有目标，先 connect")
            else:
                self.probed = True
                self.log("开放端口：" + "  ".join("%d/%s" % (p[0], p[1]) for p in self.ports))
                self.log("防火墙：启用（先 analyze 分析，再 solve 密码）" if not self.fw_solved else "防火墙：已关闭")
            return
        if low == "analyze":
            if not self.target or not self.probed:
                self.log("先 connect 并 probe")
            elif self.fw_solved:
                self.log("防火墙已被 solve 关闭")
            elif self.fw_analyze >= len(self.fw_password):
                self.log("分析完成，密码已显示。输入 solve <密码>")
            else:
                self.fw_analyze += 1
                shown = self.fw_password[: self.fw_analyze] + "_" * (len(self.fw_password) - self.fw_analyze)
                self.log("analyze 防火墙 %d/%d  [%s]" % (self.fw_analyze, len(self.fw_password), shown))
                if self.fw_analyze >= len(self.fw_password):
                    self.log("防火墙密码解析完成：" + self.fw_password)
            return
        if low.startswith("solve"):
            if not self.target or not self.probed:
                self.log("先 connect 并 probe")
            elif self.fw_solved:
                self.log("防火墙已经关闭")
            else:
                arg = cmd[len("solve"):].strip()
                if arg.upper() != self.fw_password:
                    self.log("solve 失败：密码不正确")
                else:
                    self.fw_solved = True
                    self.log("solve 成功：防火墙已瘫痪")
            return
        if low.startswith("disconnect") or low == "dc":
            if self.target:
                self.recrack += 1
                self.ports = random.sample(HACK_PORTS, random.randint(2, 4))
                self.cracked.clear()
                self.probed = False
                self.access = False
                self.target = ""
                self.log("已断开。目标端口已重置，需要重新 scan/connect/probe/破解。")
            return
        if low == "porthack":
            if not self.target:
                self.log("没有目标")
            elif not self.probed:
                self.log("先 probe 探测端口")
            elif len(self.cracked) < len(self.ports):
                self.log("仍有端口未破解")
            elif not self.fw_solved:
                self.log("防火墙仍启用：先 analyze 解析密码，再 solve <密码>")
            elif self.access:
                self.log("已经取得访问权")
            else:
                self.access = True
                self.score += 25
                self.log("Porthack 成功，文件系统开放 +25")
            return
        # crack tool
        for port, label, tool in HACK_PORTS:
            if low == tool.lower():
                if not self.target:
                    self.log("没有目标")
                elif not self.probed:
                    self.log("先 probe 探测端口")
                elif port not in [p[0] for p in self.ports]:
                    self.log("%d/%s 端口未开放" % (port, label))
                elif port in self.cracked:
                    self.log("%d/%s 已破解" % (port, label))
                else:
                    self.cracked.add(port)
                    if self.recrack == 0:
                        self.score += 10
                        self.log("%d/%s 破解成功 +10" % (port, label))
                    else:
                        self.log("%d/%s 破解成功（再次破解，端口不计分）" % (port, label))
                return
        if low.startswith("cat"):
            if not self.access:
                self.log("需要先 porthack 取得访问权")
                return
            arg = cmd[len("cat"):].strip()
            f = self.files.get(arg)
            if not f:
                self.log("文件不存在：" + arg)
            elif arg == "/home/notes.txt":
                self.log("运维备注：DEC 密码 = " + self.dec_password)
            elif arg == "/home/secret.dec":
                self.log("#DEC_ENC:: header=... 文件已加密，使用 decypher <文件> <密码>")
            else:
                self.log("cat " + arg + "：普通数据文件")
            return
        if low.startswith("decypher") or low.startswith("decipher"):
            if not self.access:
                self.log("需要先 porthack 取得访问权")
                return
            if low.startswith("decypher"):
                rest = cmd[len("decypher"):].strip()
            else:
                rest = cmd[len("decipher"):].strip()
            bits = rest.split()
            if len(bits) < 2:
                self.log("用法：decypher <文件> <密码>")
            elif bits[0] != "/home/secret.dec":
                self.log("该文件不需要 DEC 解密")
            elif self.decrypted:
                self.log("文件已解密")
            elif bits[1] != self.dec_password:
                self.log("decypher 失败：密码不正确")
            else:
                self.decrypted = True
                self.log("decypher 成功：/home/secret.dec 已解密，可 download")
            return
        if low.startswith("download"):
            if not self.access:
                self.log("需要先 porthack 取得访问权")
                return
            arg = cmd[len("download"):].strip()
            names = [arg] if arg and arg != "*" else list(self.files.keys())
            for path in names:
                f = self.files.get(path)
                if not f:
                    self.log("文件不存在：" + path)
                elif f["deleted"]:
                    self.log("文件已被删除：" + path)
                elif f["downloaded"]:
                    self.log("已下载：" + path)
                elif path == "/home/secret.dec" and not self.decrypted:
                    self.log("文件已加密：先 cat /home/notes.txt 找密码，再 decypher")
                else:
                    f["downloaded"] = True
                    self.score += f["points"]
                    self.log("下载 %s +%d" % (path, f["points"]))
            return
        if low.startswith("rm"):
            if not self.access:
                self.log("需要先 porthack 取得访问权")
                return
            arg = cmd[len("rm"):].strip()
            if arg == "*":
                gain = 0
                for f in self.files.values():
                    if not f["deleted"]:
                        gain += max(1, f["points"] // 2)
                        f["deleted"] = True
                self.score += gain
                self.log("rm * 删除目标数据 +%d；日志已清空" % gain)
            else:
                f = self.files.get(arg)
                if not f:
                    self.log("文件不存在：" + arg)
                elif f["deleted"]:
                    self.log("文件已删除：" + arg)
                else:
                    f["deleted"] = True
                    gain = max(1, f["points"] // 2)
                    self.score += gain
                    self.log("删除 %s +%d" % (arg, gain))
            return
        self.log("未知指令，输入 help")

    def tick(self, now: float):
        if self.finished:
            return
        if self.lock_until and now >= self.lock_until:
            self.lock_until = 0.0
            self.alarm_bots = []
            self.log("恢复完成，输入锁定解除")
        if now >= self.next_bot and not self.finished:
            if random.random() < 0.12:
                self.log("NEURO 输入命令出错，重新输入…")
                self.next_bot = now + random.uniform(1.2, 3.0)
            else:
                idx = random.randrange(self.bot_count)
                gain = random.choice([10, 10, 15, 25, 5])
                self.bot_scores[idx] += gain
                self.bot_score += gain
                self.next_bot = now + random.uniform(3.5, 7.5)
        if self.mode == "melee" and now >= self.next_attack:
            candidates = [path for path, f in self.own_files.items() if not f["deleted"]]
            if candidates:
                path = random.choice(candidates)
                self.own_files[path]["deleted"] = True
                self.lock_until = now + 2.5
                idx = random.randrange(self.bot_count)
                self.alarm_bots = ["NEURO-%d 10.13.%d.%d" % (idx + 1, random.randint(20, 220), random.randint(2, 200))]
                self.log("NEURO-%d 删除你的 %s；IP 追踪报警" % (idx + 1, path))
                self.log("恢复锁定 2.5 秒（混战减半）")
            self.next_attack = now + random.uniform(7.0, 12.0)
        if now >= self.end_at:
            self.finished = True
            self.reason = "timeout"

    def state_fields(self, now: float):
        # HACK_STATE|score|bot|target|probed|access|ports|files|cracked|log_b64|left_ms
        ports = ";".join("%d/%s/%s" % (p[0], p[1], p[2]) for p in self.ports) if self.probed else ""
        files = ""
        if self.access:
            files = ";".join(
                "%s/%d/%d/%d" % (path, f["points"], 1 if f["downloaded"] else 0, 1 if f["deleted"] else 0)
                for path, f in self.files.items()
            )
        cracked = ",".join(str(p) for p in sorted(self.cracked))
        log = base64.b64encode("\n".join(self.logs).encode("utf-8")).decode("ascii")
        left = max(0, int((self.end_at - now) * 1000))
        own = ";".join(
            "%s/%d/%d" % (path, f["points"], 1 if f["deleted"] else 0)
            for path, f in self.own_files.items()
        )
        bots = ",".join(str(v) for v in self.bot_scores)
        lock = max(0, int((self.lock_until - now) * 1000))
        alarm = base64.b64encode(" · ".join(self.alarm_bots).encode("utf-8")).decode("ascii")
        return [
            str(self.score), str(self.bot_score), self.target or "—",
            "1" if self.probed else "0", "1" if self.access else "0",
            ports, files, cracked, log, str(left), str(self.recrack),
            own, bots, str(lock), alarm, str(self.factions),
            "1" if self.fw_solved else "0", str(self.fw_analyze),
            "1" if self.decrypted else "0",
        ]

    def end_fields(self):
        return [str(self.score), str(self.bot_score), self.reason or "timeout"]

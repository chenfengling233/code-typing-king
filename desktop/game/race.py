"""Authoritative race game for Code Rush DX."""

import random
import time

from .content import LANG_LABELS, RACE_SNIPPETS, snippets_for

def detect_lang(text: str) -> str:
    low = text.lower()
    if "select " in low or "update " in low:
        return "sql"
    if "#include" in low:
        return "cpp"
    if "fn main" in low or "let mut" in low:
        return "rust"
    if "def " in low or "print(" in low:
        return "python"
    if "<!doctype" in low or "<html" in low:
        return "html"
    if "set -euo" in low or "npm " in low or "rsync " in low:
        return "bash"
    if "const " in low or "console." in low or "require(" in low:
        return "js"
    if "display: flex" in low or "border-radius" in low or "background:" in low:
        return "css"
    return "mixed"


MODE_TITLES = {
    "endless": "无尽竞速",
    "practice": "无尽竞速 · AI 陪练",
    "timed": "限时竞速",
    "racebot": "竞速人机",
}


class RaceGame:
    def __init__(self, mode: str, lang: str = "mixed"):
        self.mode = mode if mode in MODE_TITLES else "endless"
        self.lang = lang if lang in LANG_LABELS else "mixed"
        self.title, self.text = random.choice(snippets_for(self.lang))
        # For mixed mode the header must show the language of the selected snippet,
        # not the fixed room setting.
        self.text_lang = self.lang if self.lang != "mixed" else detect_lang(self.text)
        self.lang_label = LANG_LABELS.get(self.text_lang, "混合")
        self.started = time.monotonic()
        self.duration = 180.0 if self.mode in ("timed", "racebot") else 0.0
        self.typed = ""
        self.keys = 0
        self.errors = 0
        self.round = 1
        self.finished = False
        self.reason = ""
        self.winner = ""
        self.end_at = self.started + self.duration if self.duration else 0.0

        self.ai_matched = 0
        self.ai_keys = 0
        self.ai_errors = 0
        self.ai_done = False
        self.ai_finish = 0.0
        self.ai_wpm = 0
        if self.mode in ("racebot", "practice"):
            self.ai_wpm = random.choice([45, 55, 65]) if self.mode == "practice" else random.choice([45, 55, 65])
            self.ai_next = self.started + random.uniform(0.1, 0.3)
            self.ai_base = 60.0 / max(1, self.ai_wpm * 5)
            self.ai_typo = 0.09
        else:
            self.ai_next = 0.0
            self.ai_base = 0.0
            self.ai_typo = 0.0

    def start_fields(self):
        # RACE_START|mode|duration_ms|text_b64|ai_wpm|round|lang|lang_label
        import base64

        b64 = base64.b64encode(self.text.encode("utf-8")).decode("ascii")
        return [
            self.mode, str(int(self.duration * 1000)), b64, str(self.ai_wpm), str(self.round),
            self.lang, self.lang_label,
        ]

    def apply_typed(self, typed: str, keys: int, errors: int):
        if self.finished:
            return
        self.typed = typed[: len(self.text)]
        self.keys = max(0, keys)
        self.errors = max(0, errors)
        matched = 0
        while matched < len(self.typed) and self.typed[matched] == self.text[matched]:
            matched += 1
        if matched == len(self.text) and self.text:
            self.finish("你", "finish")

    def tick(self, now: float):
        if self.finished:
            return
        if self.mode in ("racebot", "practice") and not self.ai_done:
            while now >= self.ai_next and not self.ai_done:
                if random.random() < self.ai_typo and self.ai_matched > 2:
                    self.ai_keys += 1
                    self.ai_errors += 1
                    self.ai_matched = max(0, self.ai_matched - 1)
                    self.ai_next = now + random.uniform(0.18, 0.5)
                else:
                    self.ai_keys += 1
                    self.ai_matched = min(len(self.text), self.ai_matched + 1)
                    delay = self.ai_base * random.uniform(0.65, 1.55)
                    if random.random() < 0.06:
                        delay += random.uniform(0.25, 0.8)
                    self.ai_next = now + delay
                if self.ai_matched >= len(self.text):
                    self.ai_done = True
                    self.ai_finish = now - self.started
                    self.finish("大肥鱼", "finish")
                    return
        if self.duration and now >= self.end_at:
            self.finish("", "timeout")

    def finish(self, winner: str, reason: str):
        if self.finished:
            return
        self.finished = True
        self.winner = winner
        self.reason = reason

    def elapsed(self, now=None):
        now = time.monotonic() if now is None else now
        end = self.end_at if self.duration else now
        end = min(now, end) if self.duration else now
        return max(0.001, end - self.started)

    def wpm(self, now=None):
        matched = 0
        while matched < len(self.typed) and matched < len(self.text) and self.typed[matched] == self.text[matched]:
            matched += 1
        return round((matched / 5.0) / max(self.elapsed(now) / 60.0, 0.0001))

    def acc(self):
        if self.keys <= 0:
            return 100
        return max(0, round((self.keys - self.errors) / self.keys * 100))

    def state_fields(self, now: float):
        # RACE_STATE|left_ms|ai_matched|ai_wpm|ai_done
        left = max(0, int((self.end_at - now) * 1000)) if self.duration else -1
        ai_wpm = 0
        if self.ai_done and self.ai_finish > 0:
            ai_wpm = round(len(self.text) / 5.0 / (self.ai_finish / 60.0))
        elif self.mode in ("racebot", "practice"):
            ai_wpm = round(self.ai_matched / 5.0 / max((now - self.started) / 60.0, 0.0001))
        return [str(left), str(self.ai_matched), str(ai_wpm), "1" if self.ai_done else "0"]

    def end_fields(self, now: float):
        # RACE_END|winner|reason|wpm|acc|seconds|text_b64
        import base64

        return [
            self.winner or "—",
            self.reason or "finish",
            str(self.wpm(now)),
            str(self.acc()),
            f"{self.elapsed(now):.1f}",
            base64.b64encode(self.text.encode("utf-8")).decode("ascii"),
        ]

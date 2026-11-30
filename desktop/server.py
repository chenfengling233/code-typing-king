#!/usr/bin/env python3
"""Code Rush DX host. Line protocol over TCP; one active desktop client."""

import argparse
import base64
import os
import select
import socket
import sys
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game.hack import HackGame
from game.race import RaceGame


def log_path():
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "server.log")


def log(msg):
    try:
        with open(log_path(), "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass


def b64(text):
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def unb64(text):
    return base64.b64decode(text.encode("ascii")).decode("utf-8", "replace")


class Session:
    def __init__(self, conn):
        self.conn = conn
        self.conn.setblocking(False)
        self.buf = b""
        self.mode = ""
        self.lang = "mixed"
        self.diff = "medium"
        self.practice = False
        self.bot_count = 1
        self.factions = 0
        self.game = None
        self.last_state = 0.0
        self.finished_sent = False
        self.rest_until = 0.0
        self.rest_round = 0
        self.send("HELLO|1|CodeRushDX")

    def send(self, line):
        try:
            self.conn.sendall((line + "\n").encode("utf-8"))
        except Exception:
            pass

    def start_mode(self, mode, lang="mixed", practice=False, bot_count=1, factions=0, diff="medium"):
        if mode == "endless" and practice:
            mode = "practice"
        self.mode = mode
        self.lang = lang
        self.diff = diff if diff in ("easy", "medium", "hard") else "medium"
        self.practice = practice
        self.bot_count = max(1, min(8, int(bot_count)))
        self.factions = factions if factions in (0, 2, 3) else 0
        self.finished_sent = False
        self.rest_until = 0.0
        if mode in ("endless", "practice", "timed", "racebot"):
            self.game = RaceGame(mode, lang, self.diff)
            self.send("|".join(["RACE_START"] + self.game.start_fields()))
            log("race start " + mode + " lang=" + self.game.lang)
        elif mode in ("hack", "melee"):
            self.game = HackGame(mode, self.bot_count, self.factions)
            self.send("|".join(["HACK_START"] + self.game.start_fields()))
            log("hack start " + mode + " bots=" + str(self.bot_count))
        else:
            self.game = None
            self.send("MENU")

    def handle(self, line):
        parts = line.rstrip("\r\n").split("|")
        if not parts:
            return
        cmd = parts[0].upper()
        if cmd == "START" and len(parts) >= 2:
            mode = parts[1].strip().lower()
            lang = parts[2].strip().lower() if len(parts) > 2 and parts[2] else "mixed"
            practice = len(parts) > 3 and parts[3] == "1"
            bot_count = 1
            factions = 0
            diff = "medium"
            try:
                if len(parts) > 6 and parts[6]:
                    diff = parts[6].strip().lower()
                if len(parts) > 4 and parts[4]:
                    bot_count = max(1, min(8, int(parts[4])))
                if len(parts) > 5 and parts[5]:
                    factions = int(parts[5])
            except Exception:
                pass
            self.start_mode(mode, lang, practice, bot_count, factions, diff)
        elif cmd == "TYPE" and len(parts) >= 2 and isinstance(self.game, RaceGame):
            typed = unb64(parts[1])
            keys = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else len(typed)
            errors = int(parts[3]) if len(parts) > 3 and parts[3].isdigit() else 0
            self.game.apply_typed(typed, keys, errors)
        elif cmd == "HACK" and len(parts) >= 2 and isinstance(self.game, HackGame):
            self.game.execute(unb64(parts[1]))
        elif cmd == "RESTART" and len(parts) >= 2:
            self.start_mode(self.mode, self.lang, self.practice, self.bot_count, self.factions, self.diff)
        elif cmd == "MENU":
            self.mode = ""
            self.game = None
            self.send("MENU")
        elif cmd == "QUIT":
            try:
                self.conn.close()
            except Exception:
                pass
            raise ConnectionError("quit")

    def tick(self, now):
        if not self.game:
            return
        if isinstance(self.game, RaceGame):
            self.game.tick(now)
            if self.game.finished and not self.finished_sent:
                if self.mode in ("endless", "practice"):
                    self.finished_sent = True
                    self.rest_until = now + 5.0
                    self.rest_round = self.game.round
                    self.send("RACE_REST|%d|5000" % self.rest_round)
                    log("race rest round %d" % self.rest_round)
                else:
                    self.finished_sent = True
                    self.send("|".join(["RACE_END"] + self.game.end_fields(now)))
                    log("race end " + self.game.winner + " " + self.game.reason)
            if self.rest_until and now >= self.rest_until:
                self.rest_round += 1
                self.game = RaceGame(self.mode if self.mode == "practice" else "endless", self.lang, self.diff)
                self.game.round = self.rest_round
                self.finished_sent = False
                self.rest_until = 0.0
                self.send("|".join(["RACE_START"] + self.game.start_fields()))
                log("race next round %d" % self.rest_round)
            if now - self.last_state >= 0.1:
                self.last_state = now
                self.send("|".join(["RACE_STATE"] + self.game.state_fields(now)))
        elif isinstance(self.game, HackGame):
            self.game.tick(now)
            if now - self.last_state >= 0.1:
                self.last_state = now
                self.send("|".join(["HACK_STATE"] + self.game.state_fields(now)))
            if self.game.finished and not self.finished_sent:
                self.finished_sent = True
                self.send("|".join(["HACK_END"] + self.game.end_fields()))
                log("hack end")


def serve(port):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", port))
    srv.listen(4)
    log("server listening %d" % port)
    while True:
        conn, addr = srv.accept()
        log("client " + str(addr))
        session = Session(conn)
        try:
            while True:
                try:
                    r, _, _ = select.select([conn], [], [], 0.03)
                except Exception:
                    break
                if r:
                    try:
                        data = conn.recv(65536)
                    except BlockingIOError:
                        data = b""
                    if not data:
                        break
                    session.buf += data
                    while b"\n" in session.buf:
                        raw, session.buf = session.buf.split(b"\n", 1)
                        try:
                            session.handle(raw.decode("utf-8", "replace"))
                        except ConnectionError:
                            raise
                        except Exception:
                            log("handle error " + traceback.format_exc())
                try:
                    session.tick(time.monotonic())
                except Exception:
                    log("tick error " + traceback.format_exc())
        except Exception:
            log("session error " + traceback.format_exc())
        finally:
            try:
                conn.close()
            except Exception:
                pass
            log("client closed")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=3210)
    args = ap.parse_args()
    try:
        serve(args.port)
    except KeyboardInterrupt:
        pass
    except Exception:
        log("fatal " + traceback.format_exc())
        raise


if __name__ == "__main__":
    main()

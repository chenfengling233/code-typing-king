#!/usr/bin/env python3
"""LAN lobby (race rooms, multi-client).

Protocol is line based; text fields use base64. This server deliberately keeps
the lobby focused on race rooms: the native quick-play modes still use server.py.
"""

import argparse
import base64
import os
import random
import socket
import sys
import threading
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from game.race import RaceGame
from game.hack import HackGame

LOCK = threading.RLock()
CLIENTS = {}
ROOMS = {}
NEXT_CLIENT = [0]
NEXT_ROOM = [0]


def b64(text):
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def unb64(text):
    try:
        return base64.b64decode(text.encode("ascii")).decode("utf-8", "replace")
    except Exception:
        return ""


def log(msg):
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lobby.log"), "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass


class Client:
    def __init__(self, cid, conn):
        self.cid = cid
        self.conn = conn
        self.name = "PLAYER"
        self.room_id = None
        self.lock = threading.Lock()
        self.alive = True

    def send(self, line):
        if not self.alive:
            return
        try:
            with self.lock:
                self.conn.sendall((line + "\n").encode("utf-8"))
        except Exception:
            self.alive = False


class Room:
    def __init__(self, rid, host, name, mode, lang, practice, max_players=8, melee_bots=3, melee_factions=0):
        self.rid = rid
        self.host = host
        self.name = name
        self.mode = mode
        self.lang = lang
        self.practice = practice
        self.max_players = max(1, min(8, int(max_players)))
        self.melee_bots = max(1, min(8, int(melee_bots)))
        self.melee_factions = melee_factions if melee_factions in (0, 2, 3) else 0
        self.members = []
        self.status = "idle"
        self.game = None
        self.games = {}
        self.players = {}
        self.votes = set()
        self.factions = {}
        self.started = 0.0

    def human_count(self):
        return len(self.members)


def send_room_list():
    rows = []
    for room in ROOMS.values():
        host = CLIENTS.get(room.host)
        host_name = host.name if host else "—"
        rows.append("ROOM|%d|%s|%s|%s|%s|%d|%d|%s" % (
            room.rid, b64(room.name), room.mode, room.lang, room.status,
            len(room.members), room.max_players, b64(host_name)))
    for c in list(CLIENTS.values()):
        c.send("ROOMLIST|" + str(len(rows)))
        for row in rows:
            c.send(row)


def send_room_state(room):
    parts = []
    for cid in room.members:
        c = CLIENTS.get(cid)
        if not c:
            continue
        host = "1" if cid == room.host else "0"
        parts.append("%d:%s:%s:%s" % (cid, b64(c.name), host, room.factions.get(cid, "0")))
    line = "ROOMSTATE|%d|%s|%s|%s|%s|%s|%d|%s" % (
        room.rid, b64(room.name), room.mode, room.lang,
        "1" if room.practice else "0", room.status, room.host, ";".join(parts))
    for cid in room.members:
        c = CLIENTS.get(cid)
        if c:
            c.send(line)
            c.send("ROOMCFG|%d|%d" % (room.melee_bots, room.melee_factions))


def room_players(room):
    out = []
    for cid in room.members:
        c = CLIENTS.get(cid)
        if not c:
            continue
        p = room.players.get(cid, {})
        out.append("%d:%d:%d:%d" % (
            cid, p.get("matched", 0), p.get("wpm", 0), 1 if p.get("done") else 0))
    return ";".join(out)


def start_room(room):
    if not room.members:
        return
    mode = room.mode
    room.status = "playing"
    room.votes.clear()
    room.players = {}
    if mode in ("hack", "melee"):
        room.games = {}
        bots = room.melee_bots if mode == "melee" else 1
        for cid in room.members:
            game = HackGame(mode, bots, room.melee_factions)
            room.games[cid] = game
            c = CLIENTS.get(cid)
            if c:
                c.send("HACK_START|" + "|".join(game.start_fields()))
        send_room_state(room)
        log("room %d start %s" % (room.rid, mode))
        return
    game_mode = "practice" if room.practice and mode == "endless" else mode
    room.game = RaceGame(game_mode, room.lang)
    for cid in room.members:
        room.players[cid] = {"typed": "", "keys": 0, "errors": 0, "matched": 0, "done": False, "wpm": 0}
    payload = "RACE_START|" + "|".join(room.game.start_fields())
    for cid in room.members:
        c = CLIENTS.get(cid)
        if c:
            c.send(payload)
    send_room_state(room)
    log("room %d start %s" % (room.rid, game_mode))


def end_room(room, winner, reason):
    if room.status != "playing":
        return
    room.status = "results"
    if room.games:
        for cid, game in room.games.items():
            c = CLIENTS.get(cid)
            if c:
                c.send("HACK_END|" + "|".join(game.end_fields()))
    else:
        for cid in room.members:
            c = CLIENTS.get(cid)
            if c:
                c.send("RACE_END|%s|%s" % (b64(winner), b64(reason)))
    send_room_state(room)
    log("room %d end %s %s" % (room.rid, winner, reason))


def leave_room(c, notify=True):
    if not c.room_id:
        return
    room = ROOMS.get(c.room_id)
    c.room_id = None
    if not room:
        return
    if c.cid in room.members:
        room.members.remove(c.cid)
    room.players.pop(c.cid, None)
    room.votes.discard(c.cid)
    if not room.members:
        ROOMS.pop(room.rid, None)
        log("room %d closed" % room.rid)
    else:
        if room.host == c.cid:
            room.host = room.members[0]
        if room.status == "playing":
            end_room(room, "—", "player left")
        send_room_state(room)
    if notify:
        c.send("LEFT")
    send_room_list()


def handle(c, line):
    parts = line.rstrip("\r\n").split("|")
    if not parts:
        return
    cmd = parts[0].upper()
    if cmd == "HELLO" and len(parts) >= 2:
        name = unb64(parts[1]).strip()[:12] or "PLAYER"
        c.name = name
        c.send("WELCOME|%d|%s" % (c.cid, b64(c.name)))
        send_room_list()
    elif cmd == "CREATE" and len(parts) >= 5:
        if c.room_id:
            leave_room(c, False)
        mode = parts[2] if parts[2] in ("endless", "timed", "racebot", "hack", "melee") else "endless"
        lang = parts[3] if parts[3] else "mixed"
        practice = parts[4] == "1" and mode == "endless"
        max_players = 8
        melee_bots = 3
        melee_factions = 0
        if len(parts) >= 6:
            try:
                max_players = max(1, min(8, int(parts[5])))
            except Exception:
                max_players = 8
        if len(parts) >= 7:
            try:
                melee_bots = max(1, min(8, int(parts[6])))
            except Exception:
                melee_bots = 3
        if len(parts) >= 8:
            try:
                melee_factions = int(parts[7])
            except Exception:
                melee_factions = 0
        name = unb64(parts[1]).strip()[:20] or (c.name + " 的房间")
        NEXT_ROOM[0] += 1
        room = Room(NEXT_ROOM[0], c.cid, name, mode, lang, practice, max_players, melee_bots, melee_factions)
        room.members.append(c.cid)
        room.players[c.cid] = {"typed": "", "keys": 0, "errors": 0, "matched": 0, "done": False, "wpm": 0}
        ROOMS[room.rid] = room
        c.room_id = room.rid
        c.send("JOINED|%d" % room.rid)
        send_room_state(room)
        send_room_list()
        log("room %d created by %s" % (room.rid, c.name))
    elif cmd == "JOIN" and len(parts) >= 2:
        try:
            rid = int(parts[1])
        except Exception:
            return
        room = ROOMS.get(rid)
        if not room:
            c.send("ERROR|" + b64("房间不存在"))
            return
        if room.status != "idle":
            c.send("ERROR|" + b64("游戏进行中，无法加入"))
            return
        if len(room.members) >= room.max_players:
            c.send("ERROR|" + b64("房间已满（该房间最多 %d 名真人）" % room.max_players))
            return
        if c.room_id:
            leave_room(c, False)
        room.members.append(c.cid)
        room.players[c.cid] = {"typed": "", "keys": 0, "errors": 0, "matched": 0, "done": False, "wpm": 0}
        c.room_id = room.rid
        c.send("JOINED|%d" % room.rid)
        send_room_state(room)
        send_room_list()
    elif cmd == "LEAVE":
        leave_room(c)
        c.send("LOBBY")
        send_room_list()
    elif cmd == "START":
        room = ROOMS.get(c.room_id)
        if room and room.host == c.cid and room.status in ("idle", "results"):
            start_room(room)
    elif cmd == "TYPE":
        room = ROOMS.get(c.room_id)
        if not room or room.status != "playing" or not room.game:
            return
        p = room.players.get(c.cid)
        if not p or p.get("done"):
            return
        typed = unb64(parts[1])[: len(room.game.text)]
        keys = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else len(typed)
        errors = int(parts[3]) if len(parts) > 3 and parts[3].isdigit() else 0
        p["typed"] = typed
        p["keys"] = keys
        p["errors"] = errors
        matched = 0
        while matched < len(typed) and matched < len(room.game.text) and typed[matched] == room.game.text[matched]:
            matched += 1
        p["matched"] = matched
        elapsed = max(0.5, time.monotonic() - room.game.started)
        p["wpm"] = round((matched / 5.0) / (elapsed / 60.0))
        if matched >= len(room.game.text) and len(room.game.text) > 0:
            p["done"] = True
            end_room(room, c.name, "finish")
    elif cmd == "FACTION":
        room = ROOMS.get(c.room_id)
        if not room or room.status == "playing" or room.mode != "melee":
            return
        try:
            n = int(parts[1]) if len(parts) > 1 else 0
        except Exception:
            n = 0
        if n < 0 or n > room.melee_factions:
            n = 0
        room.factions[c.cid] = str(n)
        send_room_state(room)
    elif cmd == "HACK":
        room = ROOMS.get(c.room_id)
        if not room or room.status != "playing" or not room.games:
            return
        game = room.games.get(c.cid)
        if not game or len(parts) < 2:
            return
        game.execute(unb64(parts[1]))
        c.send("HACK_STATE|" + "|".join(game.state_fields(time.monotonic())))
        if game.finished:
            end_room(room, c.name, game.reason or "finish")
    elif cmd == "RESTART":
        room = ROOMS.get(c.room_id)
        if not room or room.status != "results":
            return
        room.votes.add(c.cid)
        if len(room.votes) >= len(room.members):
            start_room(room)
        else:
            for cid in room.members:
                cc = CLIENTS.get(cid)
                if cc:
                    cc.send("VOTES|%d|%d" % (len(room.votes), len(room.members)))
    elif cmd == "PING":
        c.send("PONG")


def client_thread(c):
    try:
        while True:
            data = c.conn.recv(65536)
            if not data:
                break
            c.buf += data
            while b"\n" in c.buf:
                raw, c.buf = c.buf.split(b"\n", 1)
                try:
                    with LOCK:
                        handle(c, raw.decode("utf-8", "replace"))
                except Exception:
                    log("handle " + traceback.format_exc())
    except Exception:
        pass
    finally:
        c.alive = False
        with LOCK:
            leave_room(c, False)
            CLIENTS.pop(c.cid, None)
            send_room_list()
        try:
            c.conn.close()
        except Exception:
            pass
        log("client %d closed" % c.cid)


def tick_loop():
    last_players = 0.0
    while True:
        time.sleep(0.05)
        with LOCK:
            now = time.monotonic()
            for room in list(ROOMS.values()):
                if room.status != "playing":
                    continue
                if room.games:
                    ended = False
                    for cid, game in list(room.games.items()):
                        game.tick(now)
                        c = CLIENTS.get(cid)
                        if c:
                            c.send("HACK_STATE|" + "|".join(game.state_fields(now)))
                        if game.finished and not ended:
                            end_room(room, c.name if c else "—", game.reason or "finish")
                            ended = True
                    continue
                if not room.game:
                    continue
                room.game.tick(now)
                if room.game.finished:
                    winner = room.game.winner or "—"
                    end_room(room, winner, room.game.reason or "finish")
                    continue
                if now - last_players > 0.1:
                    line = "RACE_PLAYERS|%d|%s" % (
                        max(0, int((room.game.end_at - now) * 1000)) if room.game.duration else -1,
                        room_players(room))
                    for cid in room.members:
                        cc = CLIENTS.get(cid)
                        if cc:
                            cc.send(line)
            if now - last_players > 0.1:
                last_players = now


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=3211)
    args = ap.parse_args()
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", args.port))
    srv.listen(32)
    threading.Thread(target=tick_loop, daemon=True).start()
    log("lobby listening %d" % args.port)
    while True:
        conn, addr = srv.accept()
        NEXT_CLIENT[0] += 1
        c = Client(NEXT_CLIENT[0], conn)
        c.buf = b""
        CLIENTS[c.cid] = c
        c.send("WELCOME|%d|%s" % (c.cid, b64(c.name)))
        threading.Thread(target=client_thread, args=(c,), daemon=True).start()


if __name__ == "__main__":
    main()

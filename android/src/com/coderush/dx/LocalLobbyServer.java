package com.coderush.dx;

import android.util.Base64;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Small native LAN lobby hosted by the APK itself.  It speaks the same
 * newline protocol as the desktop lobby for the race room flow.
 */
final class LocalLobbyServer {
    private static final int PORT = 3211;

    interface Listener { void onInfo(String text); }

    private final Listener listener;
    private ServerSocket server;
    private Thread acceptThread;
    private Thread tickThread;
    private volatile boolean running;
    private int nextClient = 0;
    private int nextRoom = 0;
    private final List<Client> clients = Collections.synchronizedList(new ArrayList<Client>());
    private final Map<Integer, Room> rooms = new HashMap<Integer, Room>();

    LocalLobbyServer(Listener listener) { this.listener = listener; }

    synchronized void start() throws Exception {
        if (running) return;
        server = new ServerSocket(PORT);
        running = true;
        acceptThread = new Thread(new Runnable() {
            @Override public void run() { acceptLoop(); }
        }, "local-lobby-accept");
        acceptThread.start();
        tickThread = new Thread(new Runnable() {
            @Override public void run() { tickLoop(); }
        }, "local-lobby-tick");
        tickThread.start();
        info("本机房间已开启 · 端口 " + PORT + " · " + localIp());
    }

    synchronized void stop() {
        running = false;
        try { if (server != null) server.close(); } catch (Exception ignored) {}
        server = null;
        synchronized (clients) {
            for (Client c : clients) c.close();
            clients.clear();
        }
        synchronized (rooms) { rooms.clear(); }
    }

    boolean isRunning() { return running; }

    static String localIp() {
        try {
            Enumeration<NetworkInterface> nis = NetworkInterface.getNetworkInterfaces();
            while (nis.hasMoreElements()) {
                NetworkInterface ni = nis.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress a = addrs.nextElement();
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) return a.getHostAddress();
                }
            }
        } catch (Exception ignored) {}
        return "127.0.0.1";
    }

    private void info(String s) { if (listener != null) listener.onInfo(s); }

    private void acceptLoop() {
        while (running) {
            try {
                Socket s = server.accept();
                s.setTcpNoDelay(true);
                Client c = new Client(++nextClient, s);
                clients.add(c);
                c.send("WELCOME|" + c.id + "|" + b64(c.name));
                sendRoomList();
                new Thread(c, "local-lobby-client-" + c.id).start();
            } catch (Exception e) {
                if (running) info("本机大厅接收失败：" + e.getMessage());
                break;
            }
        }
    }

    private void tickLoop() {
        while (running) {
            try {
                Thread.sleep(100);
                long now = System.currentTimeMillis();
                List<Room> copy;
                synchronized (rooms) { copy = new ArrayList<Room>(rooms.values()); }
                for (Room r : copy) {
                    if (!"playing".equals(r.status)) continue;
                    long left = r.duration > 0 ? Math.max(0, r.started + r.duration - now) : -1;
                    if (r.duration > 0 && left <= 0) {
                        endRoom(r, "—", "time");
                        continue;
                    }
                    StringBuilder sb = new StringBuilder();
                    for (Map.Entry<Integer, Player> e : r.players.entrySet()) {
                        Player p = e.getValue();
                        if (sb.length() > 0) sb.append(';');
                        sb.append(e.getKey()).append(':').append(p.matched).append(':').append(p.wpm);
                    }
                    String line = "RACE_PLAYERS|" + left + "|" + sb;
                    for (Client c : new ArrayList<Client>(r.members)) c.send(line);
                }
            } catch (InterruptedException ignored) {
            } catch (Exception ignored) {}
        }
    }

    private void sendRoomList() {
        List<String> rows = new ArrayList<String>();
        synchronized (rooms) {
            for (Room r : rooms.values()) {
                rows.add("ROOM|" + r.id + "|" + b64(r.name) + "|" + r.mode + "|" + r.lang + "|" +
                        r.status + "|" + r.members.size() + "|" + r.maxPlayers + "|" + b64(r.host.name));
            }
        }
        List<Client> snapshot;
        synchronized (clients) { snapshot = new ArrayList<Client>(clients); }
        for (Client c : snapshot) {
            c.send("ROOMLIST|" + rows.size());
            for (String row : rows) c.send(row);
        }
    }

    private void sendRoomState(Room r) {
        StringBuilder members = new StringBuilder();
        for (Client c : new ArrayList<Client>(r.members)) {
            if (members.length() > 0) members.append(';');
            members.append(c.id).append(':').append(b64(c.name)).append(':')
                    .append(c.id == r.host.id ? "1" : "0");
        }
        String line = "ROOMSTATE|" + r.id + "|" + b64(r.name) + "|" + r.mode + "|" + r.lang + "|" +
                (r.practice ? "1" : "0") + "|" + r.status + "|" + r.host.id + "|" + members;
        for (Client c : new ArrayList<Client>(r.members)) c.send(line);
    }

    private void startRoom(Room r) {
        if (r.members.isEmpty()) return;
        String[] generated = RaceGenerator.generate(r.lang, "medium");
        r.text = generated[1];
        r.textLang = generated[2];
        r.status = "playing";
        r.started = System.currentTimeMillis();
        r.duration = ("timed".equals(r.mode) || "racebot".equals(r.mode)) ? 180000 : 0;
        r.votes.clear();
        r.players.clear();
        for (Client c : r.members) r.players.put(c.id, new Player());
        String payload = "RACE_START|" + r.mode + "|" + r.duration + "|" + b64(r.text) +
                "|0|1|" + r.textLang + "|" + langLabel(r.textLang);
        for (Client c : r.members) c.send(payload);
        sendRoomState(r);
    }

    private void endRoom(Room r, String winner, String reason) {
        if (!"playing".equals(r.status)) return;
        r.status = "results";
        for (Client c : r.members) c.send("RACE_END|" + b64(winner) + "|" + b64(reason));
        sendRoomState(r);
    }

    private static String langLabel(String id) {
        if ("js".equals(id)) return "JavaScript";
        if ("python".equals(id)) return "Python";
        if ("rust".equals(id)) return "Rust";
        if ("cpp".equals(id)) return "C++";
        if ("sql".equals(id)) return "SQL";
        if ("bash".equals(id)) return "Bash";
        if ("css".equals(id)) return "CSS";
        if ("html".equals(id)) return "HTML";
        if ("hacknet".equals(id)) return "Hacknet";
        return "混合";
    }

    private static String b64(String s) {
        return Base64.encodeToString(s.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private static String unb64(String s) {
        try {
            return new String(Base64.decode(s, Base64.NO_WRAP), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }

    private void leave(Client c, boolean notify) {
        Room r = c.room;
        c.room = null;
        if (r == null) return;
        r.members.remove(c);
        r.players.remove(c.id);
        r.votes.remove(c.id);
        synchronized (rooms) {
            if (r.members.isEmpty()) rooms.remove(r.id);
        }
        if (!r.members.isEmpty()) {
            if (r.host == c) r.host = r.members.get(0);
            if ("playing".equals(r.status)) endRoom(r, "—", "player left");
            sendRoomState(r);
        }
        if (notify) c.send("LEFT");
        sendRoomList();
    }

    private void handle(Client c, String line) {
        String[] p = line.split("\\|", -1);
        if (p.length == 0) return;
        String cmd = p[0].toUpperCase();
        if ("HELLO".equals(cmd) && p.length >= 2) {
            c.name = unb64(p[1]).trim();
            if (c.name.length() == 0) c.name = "PLAYER";
            if (c.name.length() > 12) c.name = c.name.substring(0, 12);
            c.send("WELCOME|" + c.id + "|" + b64(c.name));
            sendRoomList();
        } else if ("CREATE".equals(cmd) && p.length >= 5) {
            if (c.room != null) leave(c, false);
            String mode = p[2];
            if (!"endless".equals(mode) && !"timed".equals(mode) && !"racebot".equals(mode)) mode = "endless";
            String lang = p[3].isEmpty() ? "mixed" : p[3];
            int max = 8;
            try { if (p.length > 5) max = Math.max(1, Math.min(8, Integer.parseInt(p[5]))); } catch (Exception ignored) {}
            Room r = new Room(++nextRoom, c, unb64(p[1]).trim(), mode, lang,
                    "1".equals(p[4]) && "endless".equals(mode), max);
            synchronized (rooms) { rooms.put(r.id, r); }
            r.members.add(c);
            r.players.put(c.id, new Player());
            c.room = r;
            c.send("JOINED|" + r.id);
            sendRoomState(r);
            sendRoomList();
        } else if ("JOIN".equals(cmd) && p.length >= 2) {
            int rid;
            try { rid = Integer.parseInt(p[1]); } catch (Exception e) { return; }
            Room r;
            synchronized (rooms) { r = rooms.get(rid); }
            if (r == null) { c.send("ERROR|" + b64("房间不存在")); return; }
            if (!"idle".equals(r.status)) { c.send("ERROR|" + b64("游戏进行中，无法加入")); return; }
            if (r.members.size() >= r.maxPlayers) { c.send("ERROR|" + b64("房间已满")); return; }
            if (c.room != null) leave(c, false);
            r.members.add(c);
            r.players.put(c.id, new Player());
            c.room = r;
            c.send("JOINED|" + r.id);
            sendRoomState(r);
            sendRoomList();
        } else if ("LEAVE".equals(cmd)) {
            leave(c, true);
            c.send("LOBBY");
            sendRoomList();
        } else if ("START".equals(cmd)) {
            Room r = c.room;
            if (r != null && r.host == c && ("idle".equals(r.status) || "results".equals(r.status))) startRoom(r);
        } else if ("TYPE".equals(cmd)) {
            Room r = c.room;
            if (r == null || !"playing".equals(r.status) || p.length < 2) return;
            Player pl = r.players.get(c.id);
            if (pl == null || pl.done) return;
            String typed = unb64(p[1]);
            if (typed.length() > r.text.length()) typed = typed.substring(0, r.text.length());
            int matched = 0;
            while (matched < typed.length() && matched < r.text.length()
                    && typed.charAt(matched) == r.text.charAt(matched)) matched++;
            pl.matched = matched;
            long elapsed = Math.max(500, System.currentTimeMillis() - r.started);
            pl.wpm = (int) Math.round((matched / 5.0) / (elapsed / 60000.0));
            if (matched >= r.text.length() && !r.text.isEmpty()) {
                pl.done = true;
                endRoom(r, c.name, "finish");
            }
        } else if ("RESTART".equals(cmd)) {
            Room r = c.room;
            if (r == null || !"results".equals(r.status)) return;
            r.votes.add(c.id);
            if (r.votes.size() >= r.members.size()) startRoom(r);
            else for (Client cc : r.members) cc.send("VOTES|" + r.votes.size() + "|" + r.members.size());
        } else if ("PING".equals(cmd)) {
            c.send("PONG");
        }
    }

    private final class Client implements Runnable {
        final int id;
        final Socket socket;
        final BufferedWriter writer;
        String name = "手机玩家";
        Room room;
        Client(int id, Socket socket) throws Exception {
            this.id = id;
            this.socket = socket;
            this.writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));
        }
        synchronized void send(String line) {
            try { writer.write(line + "\n"); writer.flush(); } catch (Exception ignored) {}
        }
        @Override public void run() {
            try {
                BufferedReader r = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
                String line;
                while ((line = r.readLine()) != null) handle(this, line);
            } catch (Exception ignored) {
            } finally {
                leave(this, false);
                clients.remove(this);
                close();
                sendRoomList();
            }
        }
        void close() { try { socket.close(); } catch (Exception ignored) {} }
    }

    private static final class Player {
        int matched;
        int wpm;
        boolean done;
    }

    private final class Room {
        final int id;
        Client host;
        final String name;
        final String mode;
        final String lang;
        final boolean practice;
        final int maxPlayers;
        final List<Client> members = new ArrayList<Client>();
        final Map<Integer, Player> players = new HashMap<Integer, Player>();
        final List<Integer> votes = new ArrayList<Integer>();
        String status = "idle";
        String text = "";
        String textLang = "mixed";
        long started;
        long duration;
        Room(int id, Client host, String name, String mode, String lang, boolean practice, int maxPlayers) {
            this.id = id;
            this.host = host;
            this.name = name.isEmpty() ? (host.name + " 的房间") : name;
            this.mode = mode;
            this.lang = lang;
            this.practice = practice;
            this.maxPlayers = maxPlayers;
        }
    }
}

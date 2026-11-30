#include "net.h"
#include <algorithm>

namespace cr {

static bool inited = false;

NetClient::NetClient() {
    if (!inited) {
        WSADATA wsa;
        WSAStartup(MAKEWORD(2, 2), &wsa);
        inited = true;
    }
}

NetClient::~NetClient() { close(); }

bool NetClient::connectTo(const std::string& host, int port) {
    close();
    SOCKET s = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (s == INVALID_SOCKET) return false;
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons((u_short)port);
    if (inet_pton(AF_INET, host.c_str(), &addr.sin_addr) != 1) {
        closesocket(s);
        return false;
    }
    u_long nonblock = 1;
    ioctlsocket(s, FIONBIO, &nonblock);
    connect(s, (sockaddr*)&addr, sizeof(addr));
    fd_set wf, ef;
    FD_ZERO(&wf);
    FD_ZERO(&ef);
    FD_SET(s, &wf);
    FD_SET(s, &ef);
    timeval tv{2, 0};
    int rc = select(0, nullptr, &wf, &ef, &tv);
    if (rc <= 0 || FD_ISSET(s, &ef)) {
        closesocket(s);
        return false;
    }
    int err = 0;
    int len = sizeof(err);
    getsockopt(s, SOL_SOCKET, SO_ERROR, (char*)&err, &len);
    if (err != 0) {
        closesocket(s);
        return false;
    }
    sock_ = s;
    return true;
}

void NetClient::close() {
    if (sock_ != INVALID_SOCKET) {
        closesocket(sock_);
        sock_ = INVALID_SOCKET;
    }
    buf_.clear();
}

bool NetClient::sendLine(const std::string& line) {
    if (sock_ == INVALID_SOCKET) return false;
    std::string data = line + "\n";
    size_t off = 0;
    while (off < data.size()) {
        int n = send(sock_, data.data() + off, (int)(data.size() - off), 0);
        if (n <= 0) return false;
        off += (size_t)n;
    }
    return true;
}

void NetClient::poll(std::vector<std::string>& lines) {
    if (sock_ == INVALID_SOCKET) return;
    char buf[8192];
    for (;;) {
        int n = recv(sock_, buf, sizeof(buf), 0);
        if (n > 0) {
            buf_.append(buf, buf + n);
            continue;
        }
        if (n == 0) {
            close();
            return;
        }
        int err = WSAGetLastError();
        if (err == WSAEWOULDBLOCK) break;
        close();
        return;
    }
    size_t pos;
    while ((pos = buf_.find('\n')) != std::string::npos) {
        std::string line = buf_.substr(0, pos);
        buf_.erase(0, pos + 1);
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (!line.empty()) lines.push_back(line);
    }
}

} // namespace cr

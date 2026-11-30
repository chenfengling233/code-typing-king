#pragma once
#include <winsock2.h>
#include <ws2tcpip.h>
#include <string>
#include <vector>

namespace cr {

class NetClient {
public:
    NetClient();
    ~NetClient();

    bool connectTo(const std::string& host, int port);
    void close();
    bool connected() const { return sock_ != INVALID_SOCKET; }
    bool sendLine(const std::string& line);
    void poll(std::vector<std::string>& lines);

private:
    SOCKET sock_ = INVALID_SOCKET;
    std::string buf_;
};

} // namespace cr

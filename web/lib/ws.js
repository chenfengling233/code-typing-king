'use strict';

/**
 * 极简 WebSocket 服务端（RFC 6455 子集，零依赖）。
 * 仅支持：文本消息、分片续帧、ping/pong、close。
 * 足够游戏使用，避免 npm 依赖。
 */

const crypto = require('crypto');
const { EventEmitter } = require('events');

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE = 1024 * 1024; // 单条消息上限 1MB

class Connection extends EventEmitter {
  constructor(socket) {
    super();
    this.socket = socket;
    this.closed = false;
    this._buf = Buffer.alloc(0);
    this._frags = null;
    this._fragOp = 0;
    this._fragSize = 0;
    this._alive = true;

    socket.setNoDelay(true);
    socket.setTimeout(0);

    socket.on('data', (chunk) => {
      try {
        this._onData(chunk);
      } catch (err) {
        this.terminate();
      }
    });
    socket.on('close', () => this._finish());
    socket.on('error', () => this._finish());
    socket.on('end', () => this._finish());

    this._pingTimer = setInterval(() => {
      if (!this._alive) {
        this.terminate();
        return;
      }
      this._alive = false;
      this._sendFrame(0x9, Buffer.alloc(0));
    }, 25000);
  }

  send(obj) {
    if (this.closed) return;
    const data = Buffer.from(JSON.stringify(obj), 'utf8');
    this._sendFrame(0x1, data);
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const body = Buffer.alloc(2 + Buffer.byteLength(reason));
    body.writeUInt16BE(code, 0);
    body.write(reason, 2);
    this._sendFrame(0x8, body);
    try {
      this.socket.end();
    } catch (_) {}
    this._finish();
  }

  terminate() {
    try {
      this.socket.destroy();
    } catch (_) {}
    this._finish();
  }

  _finish() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this._pingTimer);
    this.emit('close');
  }

  _sendFrame(opcode, payload) {
    if (this.closed) return;
    if (this.socket.writableLength > 4 * 1024 * 1024) return; // 背压保护
    try {
      this.socket.write(encodeFrame(opcode, payload));
    } catch (_) {
      this.terminate();
    }
  }

  _onData(chunk) {
    if (this.closed) return;
    this._buf = this._buf.length ? Buffer.concat([this._buf, chunk]) : chunk;

    while (!this.closed) {
      const buf = this._buf;
      if (buf.length < 2) return;

      const b0 = buf[0];
      const b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const rsv = b0 & 0x70;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        this.close(1002, 'RSV not supported');
        return;
      }

      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > BigInt(MAX_MESSAGE)) {
          this.close(1009, 'message too big');
          return;
        }
        len = Number(big);
        offset = 10;
      }

      if (len > MAX_MESSAGE) {
        this.close(1009, 'message too big');
        return;
      }

      let mask = null;
      if (masked) {
        if (buf.length < offset + 4) return;
        mask = buf.subarray(offset, offset + 4);
        offset += 4;
      }

      if (buf.length < offset + len) return;

      let payload = buf.subarray(offset, offset + len);
      if (masked) {
        payload = Buffer.from(payload);
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }

      this._buf = buf.subarray(offset + len);
      this._handleFrame(fin, opcode, payload);
    }
  }

  _handleFrame(fin, opcode, payload) {
    if (opcode === 0x8) {
      this.close(1000, '');
      return;
    }
    if (opcode === 0x9) {
      this._sendFrame(0xa, payload);
      return;
    }
    if (opcode === 0xa) {
      this._alive = true;
      return;
    }

    if (opcode === 0x0) {
      if (!this._frags) {
        this.close(1002, 'unexpected continuation');
        return;
      }
      this._frags.push(payload);
      this._fragSize += payload.length;
      if (this._fragSize > MAX_MESSAGE) {
        this.close(1009, 'message too big');
        return;
      }
      if (fin) {
        const full = Buffer.concat(this._frags);
        const op = this._fragOp;
        this._frags = null;
        this._fragSize = 0;
        this._emitMessage(op, full);
      }
      return;
    }

    if (opcode === 0x1 || opcode === 0x2) {
      if (this._frags) {
        this.close(1002, 'interleaved fragments');
        return;
      }
      if (!fin) {
        this._frags = [payload];
        this._fragOp = opcode;
        this._fragSize = payload.length;
        return;
      }
      this._emitMessage(opcode, payload);
      return;
    }

    this.close(1002, 'bad opcode');
  }

  _emitMessage(opcode, payload) {
    if (opcode !== 0x1) return; // 只接受文本
    this.emit('message', payload.toString('utf8'));
  }
}

function encodeFrame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attachWS(httpServer, pathname = '/ws') {
  const wss = new EventEmitter();

  httpServer.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const upgrade = String(req.headers.upgrade || '').toLowerCase();
    const url = req.url || '/';

    if (upgrade !== 'websocket' || !key || url.split('?')[0] !== pathname) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key + GUID)
      .digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        'Sec-WebSocket-Accept: ' +
        accept +
        '\r\n\r\n'
    );

    const conn = new Connection(socket);
    wss.emit('connection', conn, req);
  });

  return wss;
}

module.exports = { attachWS, Connection };

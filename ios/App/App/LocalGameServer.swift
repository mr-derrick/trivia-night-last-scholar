import Foundation
import Network
import CryptoKit
import Darwin

final class LocalGameServer {
    static let shared = LocalGameServer()

    private let queue = DispatchQueue(label: "com.lastscholar.localserver")
    private var listener: NWListener?
    private(set) var port: UInt16 = 3000
    private var rooms: [String: Room] = [:]
    private var httpConnections: [ObjectIdentifier: HttpClient] = [:]
    private var wsClients: [ObjectIdentifier: WsClient] = [:]

    private final class Room {
        weak var host: WsClient?
        var players: [String: WsClient] = [:]
    }

    private static let mimeTypes: [String: String] = [
        "html": "text/html; charset=utf-8",
        "js": "application/javascript; charset=utf-8",
        "mjs": "application/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "ico": "image/x-icon",
        "woff2": "font/woff2",
        "mp3": "audio/mpeg",
        "wav": "audio/wav",
        "ogg": "audio/ogg",
        "webmanifest": "application/manifest+json"
    ]

    private init() {}

    func start(preferredPort: UInt16 = 3000) {
        queue.async {
            if self.listener != nil { return }
            self.bindListener(port: preferredPort)
        }
    }

    private func bindListener(port: UInt16) {
        do {
            let params = NWParameters.tcp
            params.allowLocalEndpointReuse = true
            let nwPort = NWEndpoint.Port(rawValue: port) ?? .any
            let newListener = try NWListener(using: params, on: nwPort)
            newListener.stateUpdateHandler = { [weak self] state in
                guard let self else { return }
                switch state {
                case .ready:
                    if let assigned = newListener.port?.rawValue {
                        self.port = assigned
                    }
                case .failed:
                    newListener.cancel()
                    self.listener = nil
                    if port != 0 && port < 3010 {
                        self.bindListener(port: port + 1)
                    }
                default:
                    break
                }
            }
            newListener.newConnectionHandler = { [weak self] conn in
                self?.handleNewConnection(conn)
            }
            newListener.start(queue: queue)
            self.listener = newListener
        } catch {
            if port != 0 && port < 3010 {
                bindListener(port: port + 1)
            }
        }
    }

    private func handleNewConnection(_ conn: NWConnection) {
        let client = HttpClient(connection: conn, server: self)
        let key = ObjectIdentifier(client)
        httpConnections[key] = client
        client.start()
    }

    fileprivate func removeHttpClient(_ client: HttpClient) {
        httpConnections.removeValue(forKey: ObjectIdentifier(client))
    }

    fileprivate func upgradeToWebSocket(conn: NWConnection, requestPath: String, secKey: String) {
        let ws = WsClient(connection: conn, server: self)
        wsClients[ObjectIdentifier(ws)] = ws
        ws.handshakeAndRun(requestPath: requestPath, secKey: secKey)
    }

    fileprivate func removeWsClient(_ client: WsClient) {
        let key = ObjectIdentifier(client)
        wsClients.removeValue(forKey: key)
        guard let roomCode = client.roomCode, let room = rooms[roomCode] else { return }
        if client.role == "host" {
            if room.host === client {
                room.host = nil
            }
        } else if let connId = client.connId {
            room.players.removeValue(forKey: connId)
            if let host = room.host {
                host.sendJSON(["type": "player_disconnected", "connId": connId])
            }
        }
        if room.host == nil && room.players.isEmpty {
            rooms.removeValue(forKey: roomCode)
        }
    }

    fileprivate func registerWsClient(_ client: WsClient, role: String, roomCode: String) {
        let room = rooms[roomCode] ?? {
            let r = Room()
            rooms[roomCode] = r
            return r
        }()
        client.role = role
        client.roomCode = roomCode

        if role == "host" {
            if let oldHost = room.host, oldHost !== client {
                oldHost.close(code: 1000)
            }
            room.host = client
        } else {
            let connId = UUID().uuidString.lowercased()
            client.connId = connId
            room.players[connId] = client
        }
    }

    fileprivate func handleWsText(_ text: String, from client: WsClient) {
        guard let roomCode = client.roomCode, let room = rooms[roomCode] else { return }
        guard let data = text.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return
        }

        if client.role == "host" {
            let isBroadcast = (json["broadcast"] as? Bool) ?? false
            guard let payload = json["payload"] else { return }
            if isBroadcast {
                if let serialized = serializeJSON(payload) {
                    for player in room.players.values {
                        player.sendText(serialized)
                    }
                }
            } else if let targetConnId = json["targetConnId"] as? String,
                      let target = room.players[targetConnId],
                      let serialized = serializeJSON(payload) {
                target.sendText(serialized)
            }
        } else if let connId = client.connId {
            if let host = room.host {
                host.sendJSON([
                    "type": "player_message",
                    "connId": connId,
                    "payload": json
                ])
            } else {
                client.sendJSON([
                    "type": "join_error",
                    "message": "Room not found or host has not opened the lobby yet."
                ])
            }
        }
    }

    fileprivate func serializeJSON(_ obj: Any) -> String? {
        guard JSONSerialization.isValidJSONObject(obj),
              let data = try? JSONSerialization.data(withJSONObject: obj),
              let str = String(data: data, encoding: .utf8) else {
            return nil
        }
        return str
    }

    fileprivate func handleHttpRequest(method: String, rawPath: String) -> (status: Int, statusText: String, headers: [String: String], body: Data) {
        let corsHeaders: [String: String] = [
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type"
        ]

        if method.uppercased() == "OPTIONS" {
            return (204, "No Content", corsHeaders, Data())
        }

        let pathOnly = rawPath.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? "/"
        let decodedPath = pathOnly.removingPercentEncoding ?? pathOnly

        if decodedPath == "/api/network-info" {
            let ip = Self.getLanIp()
            let info: [String: Any] = [
                "app": "trivia-murder-party-classroom",
                "ip": ip,
                "port": Int(port),
                "url": "http://\(ip):\(port)",
                "localUrl": "http://localhost:\(port)"
            ]
            let body = (try? JSONSerialization.data(withJSONObject: info)) ?? Data("{}".utf8)
            var headers = corsHeaders
            headers["Content-Type"] = "application/json; charset=utf-8"
            headers["Cache-Control"] = "no-store"
            return (200, "OK", headers, body)
        }

        guard let publicDir = Bundle.main.resourceURL?.appendingPathComponent("public").standardizedFileURL else {
            return (404, "Not Found", corsHeaders, Data("Public bundle not found".utf8))
        }

        let relPath = decodedPath == "/" ? "index.html" : String(decodedPath.drop(while: { $0 == "/" }))
        var targetUrl = publicDir.appendingPathComponent(relPath).standardizedFileURL

        if !targetUrl.path.hasPrefix(publicDir.path) {
            return (403, "Forbidden", corsHeaders, Data("Forbidden".utf8))
        }

        var isDir: ObjCBool = false
        if !FileManager.default.fileExists(atPath: targetUrl.path, isDirectory: &isDir) || isDir.boolValue {
            targetUrl = publicDir.appendingPathComponent("index.html")
        }

        guard let fileData = try? Data(contentsOf: targetUrl) else {
            return (404, "Not Found", corsHeaders, Data("Not Found".utf8))
        }

        let ext = targetUrl.pathExtension.lowercased()
        var headers = corsHeaders
        headers["Content-Type"] = Self.mimeTypes[ext] ?? "application/octet-stream"
        headers["Accept-Ranges"] = "bytes"
        return (200, "OK", headers, fileData)
    }

    static func getLanIp() -> String {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr else {
            return "localhost"
        }
        defer { freeifaddrs(ifaddr) }

        var candidates: [(name: String, ip: String)] = []
        var ptr: UnsafeMutablePointer<ifaddrs>? = firstAddr
        while let current = ptr {
            let flags = Int32(current.pointee.ifa_flags)
            let isUp = (flags & IFF_UP) != 0
            let isLoopback = (flags & IFF_LOOPBACK) != 0
            if isUp && !isLoopback, let addr = current.pointee.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) {
                var hostname = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                if getnameinfo(addr, socklen_t(addr.pointee.sa_len), &hostname, socklen_t(hostname.count), nil, 0, NI_NUMERICHOST) == 0 {
                    let ip = String(cString: hostname)
                    let name = String(cString: current.pointee.ifa_name)
                    candidates.append((name: name, ip: ip))
                }
            }
            ptr = current.pointee.ifa_next
        }

        return candidates.first(where: { $0.name == "en0" })?.ip ?? candidates.first?.ip ?? "localhost"
    }

    private final class HttpClient {
        private let conn: NWConnection
        private unowned let server: LocalGameServer
        private var buffer = Data()

        init(connection: NWConnection, server: LocalGameServer) {
            self.conn = connection
            self.server = server
        }

        func start() {
            conn.stateUpdateHandler = { [weak self] state in
                guard let self else { return }
                switch state {
                case .ready:
                    self.receiveHeaders()
                case .failed, .cancelled:
                    self.server.removeHttpClient(self)
                default:
                    break
                }
            }
            conn.start(queue: server.queue)
        }

        private func receiveHeaders() {
            conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
                guard let self else { return }
                if let data, !data.isEmpty {
                    self.buffer.append(data)
                }
                if let range = self.buffer.range(of: Data("\r\n\r\n".utf8)) {
                    let headerData = self.buffer.subdata(in: 0..<range.lowerBound)
                    self.processHeader(headerData)
                    return
                }
                if isComplete || error != nil || self.buffer.count > 65536 {
                    self.conn.cancel()
                    self.server.removeHttpClient(self)
                    return
                }
                self.receiveHeaders()
            }
        }

        private func processHeader(_ headerData: Data) {
            guard let headerStr = String(data: headerData, encoding: .utf8) else {
                conn.cancel()
                server.removeHttpClient(self)
                return
            }
            let lines = headerStr.components(separatedBy: "\r\n")
            guard let requestLine = lines.first else {
                conn.cancel()
                server.removeHttpClient(self)
                return
            }
            let parts = requestLine.split(separator: " ")
            guard parts.count >= 2 else {
                conn.cancel()
                server.removeHttpClient(self)
                return
            }
            let method = String(parts[0])
            let rawPath = String(parts[1])

            var headers: [String: String] = [:]
            for line in lines.dropFirst() {
                if let idx = line.firstIndex(of: ":") {
                    let k = line[..<idx].trimmingCharacters(in: .whitespaces).lowercased()
                    let v = line[line.index(after: idx)...].trimmingCharacters(in: .whitespaces)
                    headers[k] = v
                }
            }

            if headers["upgrade"]?.lowercased() == "websocket", let secKey = headers["sec-websocket-key"] {
                server.removeHttpClient(self)
                server.upgradeToWebSocket(conn: conn, requestPath: rawPath, secKey: secKey)
                return
            }

            let res = server.handleHttpRequest(method: method, rawPath: rawPath)
            var responseHead = "HTTP/1.1 \(res.status) \(res.statusText)\r\n"
            for (k, v) in res.headers {
                responseHead += "\(k): \(v)\r\n"
            }
            responseHead += "Content-Length: \(res.body.count)\r\n"
            responseHead += "Connection: close\r\n\r\n"

            var out = Data(responseHead.utf8)
            out.append(res.body)
            conn.send(content: out, completion: .contentProcessed { [weak self] _ in
                self?.conn.cancel()
                if let self {
                    self.server.removeHttpClient(self)
                }
            })
        }
    }

    private final class WsClient {
        private let conn: NWConnection
        private unowned let server: LocalGameServer
        private var buffer = Data()
        private var closed = false
        var role: String = ""
        var roomCode: String?
        var connId: String?

        init(connection: NWConnection, server: LocalGameServer) {
            self.conn = connection
            self.server = server
        }

        func handshakeAndRun(requestPath: String, secKey: String) {
            guard let comps = URLComponents(string: "http://localhost" + requestPath),
                  comps.path == "/ws",
                  let role = comps.queryItems?.first(where: { $0.name == "role" })?.value,
                  let rawRoom = comps.queryItems?.first(where: { $0.name == "room" })?.value else {
                conn.cancel()
                server.removeWsClient(self)
                return
            }

            let roomCode = rawRoom.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            guard !roomCode.isEmpty, role == "host" || role == "player" else {
                conn.cancel()
                server.removeWsClient(self)
                return
            }

            let magic = secKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
            let digest = Insecure.SHA1.hash(data: Data(magic.utf8))
            let acceptKey = Data(digest).base64EncodedString()

            let response = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: \(acceptKey)\r\n\r\n"
            conn.stateUpdateHandler = { [weak self] state in
                guard let self else { return }
                switch state {
                case .failed, .cancelled:
                    self.cleanup()
                default:
                    break
                }
            }
            conn.send(content: Data(response.utf8), completion: .contentProcessed { [weak self] err in
                guard let self else { return }
                if err != nil {
                    self.cleanup()
                    return
                }
                self.server.registerWsClient(self, role: role, roomCode: roomCode)
                self.readLoop()
            })
        }

        private func readLoop() {
            conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
                guard let self, !self.closed else { return }
                if let data, !data.isEmpty {
                    self.buffer.append(data)
                    self.parseFrames()
                }
                if isComplete || error != nil {
                    self.cleanup()
                    return
                }
                self.readLoop()
            }
        }

        private func parseFrames() {
            while buffer.count >= 2 {
                let b0 = buffer[buffer.startIndex]
                let b1 = buffer[buffer.startIndex + 1]
                let opcode = b0 & 0x0F
                let masked = (b1 & 0x80) != 0
                var payloadLen = UInt64(b1 & 0x7F)
                var offset = 2

                if payloadLen == 126 {
                    guard buffer.count >= 4 else { return }
                    payloadLen = (UInt64(buffer[buffer.startIndex + 2]) << 8) | UInt64(buffer[buffer.startIndex + 3])
                    offset = 4
                } else if payloadLen == 127 {
                    guard buffer.count >= 10 else { return }
                    var len: UInt64 = 0
                    for i in 0..<8 {
                        len = (len << 8) | UInt64(buffer[buffer.startIndex + 2 + i])
                    }
                    payloadLen = len
                    offset = 10
                }

                let maskLen = masked ? 4 : 0
                let totalLen = offset + maskLen + Int(payloadLen)
                guard buffer.count >= totalLen else { return }

                var payload = Data(count: Int(payloadLen))
                if masked {
                    let maskStart = buffer.startIndex + offset
                    let dataStart = maskStart + 4
                    for i in 0..<Int(payloadLen) {
                        payload[i] = buffer[dataStart + i] ^ buffer[maskStart + (i % 4)]
                    }
                } else {
                    let dataStart = buffer.startIndex + offset
                    payload = buffer.subdata(in: dataStart..<(dataStart + Int(payloadLen)))
                }

                buffer.removeFirst(totalLen)

                switch opcode {
                case 0x1: // Text
                    if let text = String(data: payload, encoding: .utf8) {
                        server.handleWsText(text, from: self)
                    }
                case 0x8: // Close
                    close(code: 1000)
                    return
                case 0x9: // Ping
                    sendFrame(opcode: 0xA, payload: payload)
                default:
                    break
                }
            }
        }

        func sendJSON(_ dict: [String: Any]) {
            if let str = server.serializeJSON(dict) {
                sendText(str)
            }
        }

        func sendText(_ text: String) {
            sendFrame(opcode: 0x1, payload: Data(text.utf8))
        }

        private func sendFrame(opcode: UInt8, payload: Data) {
            guard !closed else { return }
            var frame = Data()
            frame.append(0x80 | opcode)
            let len = payload.count
            if len < 126 {
                frame.append(UInt8(len))
            } else if len <= 65535 {
                frame.append(126)
                frame.append(UInt8((len >> 8) & 0xFF))
                frame.append(UInt8(len & 0xFF))
            } else {
                frame.append(127)
                let ulen = UInt64(len)
                for shift in stride(from: 56, through: 0, by: -8) {
                    frame.append(UInt8((ulen >> shift) & 0xFF))
                }
            }
            frame.append(payload)
            conn.send(content: frame, completion: .contentProcessed { _ in })
        }

        func close(code: UInt16) {
            guard !closed else { return }
            var payload = Data()
            payload.append(UInt8((code >> 8) & 0xFF))
            payload.append(UInt8(code & 0xFF))
            sendFrame(opcode: 0x8, payload: payload)
            cleanup()
        }

        private func cleanup() {
            guard !closed else { return }
            closed = true
            conn.cancel()
            server.removeWsClient(self)
        }
    }
}

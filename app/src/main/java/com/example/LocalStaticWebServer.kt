package com.example

import android.content.Context
import android.content.res.AssetManager
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URL
import java.net.URLDecoder
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Lightweight embedded HTTP/1.1 static file server + local WebRTC signaling relay
 * serving the shared `web/` assets directly over the local Wi-Fi / Hotspot network
 * so friends can join immediately via WebRTC without GitHub Pages or external signaling servers.
 */
class LocalStaticWebServer(
    context: Context,
    private val preferredPorts: List<Int> = (8080..8090).toList()
) {
    private val assets: AssetManager = context.applicationContext.assets
    private val running = AtomicBoolean(false)
    private var serverSocket: ServerSocket? = null
    private var acceptThread: Thread? = null
    private var workerPool: ExecutorService? = null

    // In-memory local WebRTC signaling broker: roomCode -> SignalingRoom
    private val signalRooms = ConcurrentHashMap<String, SignalingRoom>()

    @Volatile
    var port: Int = 8080
        private set

    @Volatile
    var preferredConnectionMode: String = "webrtc"
        private set

    fun setConnectionMode(mode: String) {
        preferredConnectionMode = normalizeConnectionMode(mode)
    }

    fun createRoom(rawRoomCode: String): String {
        val roomCode = normalizeRoomCode(rawRoomCode)
        require(roomCode.isNotEmpty()) { "Missing room code" }
        if (signalRooms.size > 32) {
            val oldestKey = signalRooms.entries.minByOrNull { it.value.lastActiveMs }?.key
            if (oldestKey != null) signalRooms.remove(oldestKey)
        }
        signalRooms[roomCode] = SignalingRoom()
        return roomCode
    }

    fun closeRoom(rawRoomCode: String) {
        val roomCode = normalizeRoomCode(rawRoomCode)
        if (roomCode.isNotEmpty()) {
            signalRooms.remove(roomCode)
        }
    }

    fun sendSignal(rawRoomCode: String, toPeer: String, rawJsonMessage: String): Boolean {
        val roomCode = normalizeRoomCode(rawRoomCode)
        val target = toPeer.trim()
        val payload = rawJsonMessage.trim()
        if (roomCode.isEmpty() || target.isEmpty() || payload.isEmpty()) return false
        val room = signalRooms[roomCode] ?: return false
        room.enqueue(target, payload)
        return true
    }

    fun pollSignalsJson(rawRoomCode: String, peer: String): String {
        val roomCode = normalizeRoomCode(rawRoomCode)
        val cleanPeer = peer.trim()
        if (roomCode.isEmpty() || cleanPeer.isEmpty()) return """{"ok":false,"error":"Missing room or peer"}"""
        val room = signalRooms[roomCode] ?: return """{"ok":false,"notFound":true,"messages":[]}"""
        val drained = room.drain(cleanPeer)
        return """{"ok":true,"messages":[${drained.joinToString(",")}]}"""
    }

    fun start(): Int {
        if (running.get()) return port
        val socket = bindAvailableSocket()
        serverSocket = socket
        port = socket.localPort
        running.set(true)
        workerPool = Executors.newCachedThreadPool()

        acceptThread = Thread({
            while (running.get()) {
                try {
                    val client = socket.accept()
                    workerPool?.execute { handleClient(client) }
                } catch (_: Exception) {
                    if (!running.get()) break
                }
            }
        }, "TuneLine-LocalWebServer").apply {
            isDaemon = true
            start()
        }
        return port
    }

    fun stop() {
        running.set(false)
        signalRooms.clear()
        try {
            serverSocket?.close()
        } catch (_: Exception) {
        }
        serverSocket = null
        workerPool?.shutdownNow()
        workerPool = null
        acceptThread = null
    }

    fun getLocalhostUrl(): String = "http://127.0.0.1:$port/index.html"

    fun getLanBaseUrl(): String? {
        val ip = detectLocalIpv4Addresses().firstOrNull() ?: return null
        return "http://$ip:$port"
    }

    private fun bindAvailableSocket(): ServerSocket {
        val wildcard = InetAddress.getByName("0.0.0.0")
        for (candidate in preferredPorts) {
            try {
                return ServerSocket(candidate, 50, wildcard).apply {
                    reuseAddress = true
                }
            } catch (_: Exception) {
                // Try next port
            }
        }
        return ServerSocket(0, 50, wildcard).apply {
            reuseAddress = true
        }
    }

    private fun handleClient(socket: Socket) {
        socket.use { client ->
            try {
                client.soTimeout = 10_000
                try { client.tcpNoDelay = true } catch (_: Exception) {}
                val input = BufferedInputStream(client.getInputStream())
                val requestLine = readAsciiLine(input) ?: return
                if (requestLine.isEmpty()) return

                var contentLength = 0
                while (true) {
                    val headerLine = readAsciiLine(input) ?: break
                    if (headerLine.isEmpty()) break
                    val colon = headerLine.indexOf(':')
                    if (colon > 0) {
                        val name = headerLine.substring(0, colon).trim().lowercase()
                        if (name == "content-length") {
                            contentLength = headerLine.substring(colon + 1).trim().toIntOrNull()?.coerceIn(0, MAX_BODY_BYTES) ?: 0
                        }
                    }
                }

                val parts = requestLine.split(" ")
                if (parts.size < 2) {
                    writeTextResponse(client, 400, "Bad Request", "text/plain", "Bad Request")
                    return
                }
                val method = parts[0].uppercase()
                if (method == "OPTIONS") {
                    writeBytesResponse(
                        client = client,
                        statusCode = 204,
                        statusText = "No Content",
                        contentType = "text/plain; charset=utf-8",
                        body = ByteArray(0),
                        cacheControl = "no-store",
                        headOnly = true
                    )
                    return
                }

                val fullTarget = parts[1]
                val rawPath = fullTarget.substringBefore("?")
                val rawQuery = if (fullTarget.contains("?")) fullTarget.substringAfter("?") else ""
                val decoded = try {
                    URLDecoder.decode(rawPath, "UTF-8")
                } catch (_: Exception) {
                    rawPath
                }
                val cleanPath = sanitizeAssetPath(decoded)
                if (cleanPath == null) {
                    writeTextResponse(client, 403, "Forbidden", "text/plain", "Forbidden")
                    return
                }

                if (cleanPath == "__tuneline_signal") {
                    val bodyText = if (method == "POST" && contentLength > 0) {
                        readExactBytes(input, contentLength).toString(StandardCharsets.UTF_8)
                    } else {
                        ""
                    }
                    handleSignalingRequest(client, method, parseQueryParams(rawQuery), bodyText)
                    return
                }

                if (cleanPath == "__tuneline_ytm") {
                    if (method != "GET") {
                        writeTextResponse(client, 405, "Method Not Allowed", "text/plain", "Method Not Allowed")
                        return
                    }
                    val query = parseQueryParams(rawQuery)
                    val listId = query["list"].orEmpty()
                    try {
                        val result = YouTubeMusicFetcher.fetchPlaylist(listId)
                        writeJson(client, 200, "OK", YouTubeMusicFetcher.toJson(result))
                    } catch (e: Exception) {
                        val msg = escapeJson(e.message ?: "YouTube-Music-Playlist konnte nicht geladen werden.")
                        writeJson(client, 400, "Bad Request", """{"ok":false,"error":"$msg"}""")
                    }
                    return
                }

                if (cleanPath == "__tuneline_wikidata") {
                    if (method != "GET") {
                        writeTextResponse(client, 405, "Method Not Allowed", "text/plain", "Method Not Allowed")
                        return
                    }
                    val query = parseQueryParams(rawQuery)
                    val sparql = query["query"].orEmpty().trim()
                    if (sparql.isEmpty() || sparql.length > 4096) {
                        writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Invalid query"}""")
                        return
                    }
                    val targetUrl = "https://query.wikidata.org/sparql?format=json&query=${URLEncoder.encode(sparql, "UTF-8")}"
                    proxyReadOnlyJson(client, targetUrl, "application/sparql-results+json")
                    return
                }

                if (cleanPath == "__tuneline_wiki") {
                    if (method != "GET") {
                        writeTextResponse(client, 405, "Method Not Allowed", "text/plain", "Method Not Allowed")
                        return
                    }
                    val query = parseQueryParams(rawQuery)
                    val lang = query["lang"].orEmpty().lowercase()
                    if (lang != "de" && lang != "en") {
                        writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Unsupported wiki language"}""")
                        return
                    }
                    val forwarded = buildString {
                        for ((k, v) in query) {
                            if (k == "lang" || k.isEmpty()) continue
                            if (isNotEmpty()) append('&')
                            append(URLEncoder.encode(k, "UTF-8"))
                            append('=')
                            append(URLEncoder.encode(v, "UTF-8"))
                        }
                    }
                    if (forwarded.isEmpty() || forwarded.length > 4096) {
                        writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Missing parameters"}""")
                        return
                    }
                    val targetUrl = "https://$lang.wikipedia.org/w/api.php?$forwarded"
                    proxyReadOnlyJson(client, targetUrl, "application/json")
                    return
                }

                if (method != "GET" && method != "HEAD") {
                    writeTextResponse(client, 405, "Method Not Allowed", "text/plain", "Method Not Allowed")
                    return
                }

                if (cleanPath == "__tuneline_lan.json") {
                    val ips = detectLocalIpv4Addresses()
                    val lanBase = ips.firstOrNull()?.let { "http://$it:$port" }
                    val ipsJson = ips.joinToString(",") { "\"${escapeJson(it)}\"" }
                    val lanBaseJson = if (lanBase != null) "\"${escapeJson(lanBase)}\"" else "null"
                    val modeJson = escapeJson(preferredConnectionMode)
                    val payload = """{"isLocalHostServer":true,"localSignaling":true,"preferredMode":"$modeJson","port":$port,"lanBaseUrl":$lanBaseJson,"ips":[$ipsJson]}"""
                    writeBytesResponse(
                        client = client,
                        statusCode = 200,
                        statusText = "OK",
                        contentType = "application/json; charset=utf-8",
                        body = payload.toByteArray(StandardCharsets.UTF_8),
                        cacheControl = "no-store",
                        headOnly = method == "HEAD"
                    )
                    return
                }

                if (cleanPath == "favicon.ico") {
                    writeBytesResponse(
                        client = client,
                        statusCode = 204,
                        statusText = "No Content",
                        contentType = "image/x-icon",
                        body = ByteArray(0),
                        cacheControl = "public, max-age=86400",
                        headOnly = true
                    )
                    return
                }

                val bodyBytes = try {
                    assets.open(cleanPath).use { it.readBytes() }
                } catch (_: Exception) {
                    writeTextResponse(client, 404, "Not Found", "text/plain", "Not Found")
                    return
                }

                val cacheControl = if (cleanPath.startsWith("decks/")) {
                    "public, max-age=3600"
                } else {
                    "no-cache"
                }
                writeBytesResponse(
                    client = client,
                    statusCode = 200,
                    statusText = "OK",
                    contentType = mimeTypeForPath(cleanPath),
                    body = bodyBytes,
                    cacheControl = cacheControl,
                    headOnly = method == "HEAD"
                )
            } catch (_: Exception) {
                // Ignore transient client disconnects
            }
        }
    }

    private fun handleSignalingRequest(
        client: Socket,
        method: String,
        query: Map<String, String>,
        bodyText: String
    ) {
        val action = query["action"].orEmpty()
        val roomCode = normalizeRoomCode(query["room"].orEmpty())
        if (roomCode.isEmpty()) {
            writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Missing room"}""")
            return
        }

        when {
            method == "POST" && action == "create" -> {
                val created = createRoom(roomCode)
                writeJson(client, 200, "OK", """{"ok":true,"room":"${escapeJson(created)}"}""")
            }
            method == "POST" && action == "close" -> {
                closeRoom(roomCode)
                writeJson(client, 200, "OK", """{"ok":true}""")
            }
            method == "POST" && action == "send" -> {
                val toPeer = query["to"].orEmpty().trim()
                if (toPeer.isEmpty() || bodyText.isBlank()) {
                    writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Missing target or payload"}""")
                    return
                }
                if (!sendSignal(roomCode, toPeer, bodyText)) {
                    writeJson(client, 404, "Not Found", """{"ok":false,"error":"Room not found"}""")
                    return
                }
                writeJson(client, 200, "OK", """{"ok":true}""")
            }
            method == "GET" && action == "poll" -> {
                val peer = query["peer"].orEmpty().trim()
                if (peer.isEmpty()) {
                    writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Missing peer"}""")
                    return
                }
                val json = pollSignalsJson(roomCode, peer)
                if (json.contains("\"notFound\":true")) {
                    writeJson(client, 404, "Not Found", """{"ok":false,"error":"Room not found"}""")
                } else {
                    writeJson(client, 200, "OK", json)
                }
            }
            else -> {
                writeJson(client, 400, "Bad Request", """{"ok":false,"error":"Unsupported signaling action"}""")
            }
        }
    }

    private fun proxyReadOnlyJson(client: Socket, targetUrl: String, acceptHeader: String) {
        var conn: HttpURLConnection? = null
        try {
            conn = (URL(targetUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8_000
                readTimeout = 16_000
                instanceFollowRedirects = true
                setRequestProperty("User-Agent", "TuneLine/1.0 (https://tuneline.app)")
                setRequestProperty("Accept", acceptHeader)
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val bytes = stream?.use { it.readBytes() } ?: ByteArray(0)
            val statusText = if (code in 200..299) "OK" else "Upstream Error"
            writeBytesResponse(
                client = client,
                statusCode = code,
                statusText = statusText,
                contentType = "application/json; charset=utf-8",
                body = bytes,
                cacheControl = "no-store",
                headOnly = false
            )
        } catch (e: Exception) {
            val msg = escapeJson(e.message ?: "Upstream request failed")
            writeJson(client, 502, "Bad Gateway", """{"ok":false,"error":"$msg"}""")
        } finally {
            try { conn?.disconnect() } catch (_: Exception) {}
        }
    }

    private fun writeJson(client: Socket, statusCode: Int, statusText: String, json: String) {
        writeBytesResponse(
            client = client,
            statusCode = statusCode,
            statusText = statusText,
            contentType = "application/json; charset=utf-8",
            body = json.toByteArray(StandardCharsets.UTF_8),
            cacheControl = "no-store",
            headOnly = false
        )
    }

    private fun writeTextResponse(
        socket: Socket,
        statusCode: Int,
        statusText: String,
        contentType: String,
        text: String
    ) {
        writeBytesResponse(
            client = socket,
            statusCode = statusCode,
            statusText = statusText,
            contentType = "$contentType; charset=utf-8",
            body = text.toByteArray(StandardCharsets.UTF_8),
            cacheControl = "no-store",
            headOnly = false
        )
    }

    private fun writeBytesResponse(
        client: Socket,
        statusCode: Int,
        statusText: String,
        contentType: String,
        body: ByteArray,
        cacheControl: String,
        headOnly: Boolean
    ) {
        val out = BufferedOutputStream(client.getOutputStream())
        val headers = buildString {
            append("HTTP/1.1 ").append(statusCode).append(' ').append(statusText).append("\r\n")
            append("Content-Type: ").append(contentType).append("\r\n")
            append("Content-Length: ").append(body.size).append("\r\n")
            append("Cache-Control: ").append(cacheControl).append("\r\n")
            append("Access-Control-Allow-Origin: *\r\n")
            append("Access-Control-Allow-Methods: GET, POST, HEAD, OPTIONS\r\n")
            append("Access-Control-Allow-Headers: Content-Type\r\n")
            append("Connection: close\r\n")
            append("\r\n")
        }
        out.write(headers.toByteArray(StandardCharsets.US_ASCII))
        if (!headOnly && body.isNotEmpty()) {
            out.write(body)
        }
        out.flush()
    }

    private class SignalingRoom {
        @Volatile
        var lastActiveMs: Long = System.currentTimeMillis()
        private val mailboxes = HashMap<String, ArrayDeque<String>>()

        @Synchronized
        fun enqueue(toPeer: String, rawJsonMessage: String) {
            lastActiveMs = System.currentTimeMillis()
            val q = mailboxes.getOrPut(toPeer) { ArrayDeque() }
            if (q.size >= 256) q.removeFirst()
            q.addLast(rawJsonMessage)
        }

        @Synchronized
        fun drain(peer: String): List<String> {
            lastActiveMs = System.currentTimeMillis()
            val q = mailboxes[peer] ?: return emptyList()
            if (q.isEmpty()) return emptyList()
            val out = q.toList()
            q.clear()
            return out
        }
    }

    companion object {
        private const val MAX_BODY_BYTES = 262_144

        private fun readAsciiLine(input: BufferedInputStream): String? {
            val buf = ByteArrayOutputStream(128)
            var readAny = false
            while (true) {
                val b = input.read()
                if (b == -1) {
                    return if (readAny) buf.toString("UTF-8") else null
                }
                readAny = true
                if (b == '\n'.code) break
                if (b != '\r'.code) {
                    buf.write(b)
                    if (buf.size() > 8192) break
                }
            }
            return buf.toString("UTF-8")
        }

        private fun readExactBytes(input: BufferedInputStream, length: Int): ByteArray {
            val out = ByteArray(length)
            var offset = 0
            while (offset < length) {
                val n = input.read(out, offset, length - offset)
                if (n <= 0) break
                offset += n
            }
            return if (offset == length) out else out.copyOf(offset)
        }

        fun parseQueryParams(rawQuery: String): Map<String, String> {
            if (rawQuery.isEmpty()) return emptyMap()
            val map = LinkedHashMap<String, String>()
            for (pair in rawQuery.split("&")) {
                if (pair.isEmpty()) continue
                val eq = pair.indexOf('=')
                val k = if (eq >= 0) pair.substring(0, eq) else pair
                val v = if (eq >= 0) pair.substring(eq + 1) else ""
                val key = try { URLDecoder.decode(k, "UTF-8") } catch (_: Exception) { k }
                val value = try { URLDecoder.decode(v, "UTF-8") } catch (_: Exception) { v }
                map[key] = value
            }
            return map
        }

        fun normalizeRoomCode(raw: String): String =
            raw.uppercase().replace(Regex("[^A-Z0-9]"), "").take(12)

        fun normalizeConnectionMode(raw: String?): String =
            if (raw.equals("direct", ignoreCase = true) || raw.equals("ip", ignoreCase = true)) "direct" else "webrtc"

        fun sanitizeAssetPath(rawPath: String): String? {
            val normalized = rawPath.replace('\\', '/').trimStart('/')
            if (normalized.isEmpty() || normalized == "/") return "index.html"
            val segments = normalized.split("/")
            if (segments.any { it == ".." || it == "." || it.isEmpty() }) return null
            return segments.joinToString("/")
        }

        fun detectLocalIpv4Addresses(): List<String> {
            val preferred = mutableListOf<Pair<Int, String>>()
            try {
                val interfaces = NetworkInterface.getNetworkInterfaces() ?: return emptyList()
                while (interfaces.hasMoreElements()) {
                    val nif = interfaces.nextElement()
                    if (!nif.isUp || nif.isLoopback || nif.isVirtual) continue
                    val name = (nif.name ?: "").lowercase()
                    val priority = when {
                        name.startsWith("wlan") || name.startsWith("wifi") -> 0
                        name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("softap") -> 1
                        name.startsWith("eth") || name.startsWith("en") -> 2
                        name.contains("tun") || name.contains("vpn") || name.contains("rmnet") || name.contains("ccmni") -> 10
                        else -> 5
                    }
                    val addrs = nif.inetAddresses
                    while (addrs.hasMoreElements()) {
                        val addr = addrs.nextElement()
                        if (addr is Inet4Address && !addr.isLoopbackAddress && addr.isSiteLocalAddress) {
                            val host = addr.hostAddress ?: continue
                            preferred.add(priority to host)
                        }
                    }
                }
            } catch (_: Exception) {
                return emptyList()
            }
            return preferred
                .sortedBy { it.first }
                .map { it.second }
                .distinct()
        }

        fun mimeTypeForPath(path: String): String = when {
            path.endsWith(".html", ignoreCase = true) -> "text/html; charset=utf-8"
            path.endsWith(".js", ignoreCase = true) -> "application/javascript; charset=utf-8"
            path.endsWith(".css", ignoreCase = true) -> "text/css; charset=utf-8"
            path.endsWith(".json", ignoreCase = true) -> "application/json; charset=utf-8"
            path.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
            path.endsWith(".png", ignoreCase = true) -> "image/png"
            path.endsWith(".jpg", ignoreCase = true) || path.endsWith(".jpeg", ignoreCase = true) -> "image/jpeg"
            else -> "application/octet-stream"
        }

        private fun escapeJson(value: String): String =
            value.replace("\\", "\\\\").replace("\"", "\\\"")
    }
}

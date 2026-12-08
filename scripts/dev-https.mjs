#!/usr/bin/env node
/*
 * `pnpm dev:https`: the dev servers behind one local HTTPS origin.
 *
 * Phones only expose motion sensors (accelerometer/gyroscope) to HTTPS pages, so the
 * motion games need it even on the LAN. This script:
 *   1. creates a self-signed certificate for localhost and this PC's LAN IPs (.certs/);
 *   2. starts `pnpm dev` (web on :3000, realtime on :2567) with the realtime URL set to
 *      the `/realtime` path of the page's own origin;
 *   3. serves https://<ip>:3443, forwarding `/realtime/*` (HTTP and WebSocket) to the
 *      Colyseus server and everything else to Next.
 * One origin means one certificate warning to accept, also on iOS (where a WebSocket to
 * a second untrusted origin would fail silently).
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import selfsigned from "selfsigned";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CERT_DIR = path.join(ROOT, ".certs");
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;
const WEB_PORT = 3000;
const REALTIME_PORT = 2567;
const REALTIME_PREFIX = "/realtime";

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((info) => info && info.family === "IPv4" && !info.internal)
    .map((info) => info.address);
}

/** Reuses the certificate while it covers every current address. */
async function ensureCertificate(ips) {
  const hosts = ["localhost", "127.0.0.1", ...ips];
  const keyFile = path.join(CERT_DIR, "dev-key.pem");
  const certFile = path.join(CERT_DIR, "dev-cert.pem");
  const metaFile = path.join(CERT_DIR, "hosts.json");
  if (existsSync(keyFile) && existsSync(certFile) && existsSync(metaFile)) {
    const meta = JSON.parse(readFileSync(metaFile, "utf8"));
    const fresh = Date.now() < meta.expiresAt - 7 * 24 * 3600 * 1000;
    if (fresh && hosts.every((host) => meta.hosts.includes(host))) {
      return { key: readFileSync(keyFile), cert: readFileSync(certFile) };
    }
  }
  console.log("[dev:https] gerando certificado autoassinado para", hosts.join(", "));
  const notBeforeDate = new Date();
  const notAfterDate = new Date(notBeforeDate.getTime() + 365 * 24 * 3600 * 1000);
  const pems = await selfsigned.generate([{ name: "commonName", value: "party-games dev" }], {
    keySize: 2048,
    algorithm: "sha256",
    notBeforeDate,
    notAfterDate,
    extensions: [
      { name: "basicConstraints", cA: false },
      { name: "keyUsage", digitalSignature: true, keyEncipherment: true },
      { name: "extKeyUsage", serverAuth: true },
      {
        name: "subjectAltName",
        altNames: hosts.map((host) =>
          net.isIP(host) ? { type: 7, ip: host } : { type: 2, value: host },
        ),
      },
    ],
  });
  mkdirSync(CERT_DIR, { recursive: true });
  writeFileSync(keyFile, pems.private);
  writeFileSync(certFile, pems.cert);
  writeFileSync(metaFile, JSON.stringify({ hosts, expiresAt: notAfterDate.getTime() }));
  return { key: pems.private, cert: pems.cert };
}

/** Which dev server handles `url`, and the path it expects. */
function route(url = "/") {
  const isRealtime =
    url === REALTIME_PREFIX ||
    url.startsWith(`${REALTIME_PREFIX}/`) ||
    url.startsWith(`${REALTIME_PREFIX}?`);
  if (!isRealtime) return { port: WEB_PORT, path: url };
  const rest = url.slice(REALTIME_PREFIX.length);
  return { port: REALTIME_PORT, path: rest.startsWith("/") ? rest : `/${rest}` };
}

function startProxy(credentials) {
  const server = https.createServer(credentials, (req, res) => {
    const target = route(req.url);
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: target.port,
        path: target.path,
        method: req.method,
        headers: { ...req.headers, "x-forwarded-proto": "https" },
      },
      (response) => {
        res.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
      res.end("Servidor de desenvolvimento ainda subindo… recarregue em instantes.");
    });
    req.pipe(upstream);
  });

  // WebSockets (Colyseus rooms and Next's hot reload): replay the handshake, then pipe bytes.
  server.on("upgrade", (req, socket, head) => {
    const target = route(req.url);
    const upstream = net.connect(target.port, "127.0.0.1", () => {
      let handshake = `${req.method} ${target.path} HTTP/${req.httpVersion}\r\n`;
      for (let i = 0; i < req.rawHeaders.length; i += 2) {
        handshake += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
      }
      upstream.write(`${handshake}\r\n`);
      if (head.length > 0) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });

  server.listen(HTTPS_PORT, "0.0.0.0");
  return server;
}

const ips = lanAddresses();
const credentials = await ensureCertificate(ips);
const proxy = startProxy(credentials);

// A single command string: Windows needs a shell to find pnpm.cmd.
const dev = spawn("pnpm dev", {
  cwd: ROOT,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NEXT_PUBLIC_REALTIME_URL: REALTIME_PREFIX },
});

const urls = [`https://localhost:${HTTPS_PORT}`, ...ips.map((ip) => `https://${ip}:${HTTPS_PORT}`)];
console.log(`
[dev:https] Abra na TV/PC e entre pelo celular usando um destes endereços:
${urls.map((url) => `  ${url}`).join("\n")}
[dev:https] O certificado é autoassinado: no primeiro acesso de cada aparelho, aceite o aviso
            ("Avançado" → "Continuar"/"Visitar este site").
`);

const stop = () => {
  proxy.close();
  dev.kill();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
dev.on("exit", (code) => {
  proxy.close();
  process.exit(code ?? 0);
});

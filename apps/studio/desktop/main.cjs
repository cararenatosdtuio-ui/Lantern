const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");

const API_ORIGIN = "https://lantern-api-tir3.onrender.com";
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8"
};

function sendFile(root, requestPath, response) {
  let decoded;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }

  const safeRoot = path.resolve(root);
  let filePath = path.resolve(safeRoot, "." + decoded);
  if (filePath !== safeRoot && !filePath.startsWith(safeRoot + path.sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      filePath = path.join(safeRoot, "index.html");
    }
    if (!fs.existsSync(filePath)) {
      response.writeHead(404).end("Studio application files are missing.");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Cache-Control": extension === ".html" ? "no-store" : "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff"
    });
    fs.createReadStream(filePath).pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(500);
    response.end("Unable to load Studio files.");
  }
}

function createLocalServer() {
  const staticRoot = app.isPackaged
    ? path.join(process.resourcesPath, "app")
    : path.resolve(__dirname, "../dist");

  return http.createServer((request, response) => {
    const requestUrl = new URL(request.url || "/", "http://127.0.0.1");

    if (requestUrl.pathname.startsWith("/_proxy/")) {
      const apiPath = requestUrl.pathname.slice("/_proxy".length);
      const target = new URL(apiPath + requestUrl.search, API_ORIGIN);
      const headers = {};
      for (const [key, value] of Object.entries(request.headers)) {
        if (["host", "origin", "referer", "connection"].includes(key)) continue;
        headers[key] = value;
      }
      headers.host = target.host;

      const proxyRequest = https.request(target, {
        method: request.method,
        headers
      }, (proxyResponse) => {
        const responseHeaders = {};
        for (const [key, value] of Object.entries(proxyResponse.headers)) {
          if (["connection", "keep-alive", "transfer-encoding"].includes(key)) continue;
          responseHeaders[key] = value;
        }
        response.writeHead(proxyResponse.statusCode || 502, responseHeaders);
        proxyResponse.pipe(response);
      });

      proxyRequest.on("error", () => {
        if (!response.headersSent) response.writeHead(502, { "Content-Type": "application/json" });
        response.end(JSON.stringify({
          error: "STUDIO_API_UNAVAILABLE",
          message: "LANTERN 서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."
        }));
      });
      request.pipe(proxyRequest);
      return;
    }

    const requestPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
    sendFile(staticRoot, requestPath, response);
  });
}

async function createWindow(port) {
  const localOrigin = "http://127.0.0.1:" + port;
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#090810",
    title: "LANTERN Studio",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(localOrigin + "/")) event.preventDefault();
  });

  await window.loadURL(localOrigin);
  window.once("ready-to-show", () => window.show());
}

let server;

app.whenReady().then(async () => {
  server = createLocalServer();
  server.listen(0, "127.0.0.1", async () => {
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Could not allocate the local Studio port.");
    }
    try {
      await createWindow(address.port);
    } catch (error) {
      console.error("LANTERN Studio failed to start:", error);
      app.quit();
    }
  });
}).catch((error) => {
  console.error(error);
  app.quit();
});

app.on("before-quit", () => {
  if (server) server.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0 && server) {
    const address = server.address();
    if (address && typeof address !== "string") createWindow(address.port);
  }
});
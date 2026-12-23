const { app, BrowserWindow, dialog, shell } = require("electron");
const path = require("path");
const http = require("http");
const fs = require("fs");
const { spawn } = require("child_process");

const PORT = process.env.CAREERPILOT_PORT || 3847;
const HOSTNAME = process.env.CAREERPILOT_HOST || "0.0.0.0";
const SERVER_URL = `http://127.0.0.1:${PORT}`;
let serverProcess = null;
let mainWindow = null;
let serverErrorLog = "";

function waitForServer(url, retries = 60) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const check = () => {
      attempts++;
      http
        .get(url, () => resolve())
        .on("error", () => {
          if (attempts >= retries) {
            reject(new Error("CareerPilot local server failed to start in time."));
          } else {
            setTimeout(check, 350);
          }
        });
    };
    check();
  });
}

function startEmbeddedServer() {
  const isPackaged = app.isPackaged;
  const standaloneDir = isPackaged
    ? path.join(process.resourcesPath, "standalone")
    : path.join(__dirname, "..", ".next", "standalone");

  const serverScript = path.join(standaloneDir, "server.js");
  const userDataDir = path.join(app.getPath("userData"), "data");

  serverProcess = spawn(process.execPath, [serverScript], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      PORT: String(PORT),
      HOSTNAME,
      CAREERPILOT_PORT: String(PORT),
      CAREERPILOT_DATA_DIR: userDataDir,
    },
    stdio: "pipe",
  });

  serverProcess.stdout?.on("data", (d) => console.log("[server]", d.toString().trim()));
  serverProcess.stderr?.on("data", (d) => {
    const msg = d.toString().trim();
    console.error("[server]", msg);
    serverErrorLog = (serverErrorLog + "\n" + msg).slice(-2000);
  });
}

async function createWindow() {
  try {
    startEmbeddedServer();
    await waitForServer(SERVER_URL);
  } catch (err) {
    dialog.showErrorBox(
      "CareerPilot Failed to Start",
      `${err instanceof Error ? err.message : String(err)}\n${serverErrorLog ? `\nServer log:\n${serverErrorLog}` : ""}`
    );
    app.quit();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 680,
    title: "CareerPilot — AI Job Search & Resume Command Center",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    backgroundColor: "#F8FAFC",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(SERVER_URL);

  // Open external links (job portals, mailto:) in the user's default browser/mail app
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(SERVER_URL)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});

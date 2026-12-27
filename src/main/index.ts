import {
  app,
  BrowserWindow,
  session,
  ipcMain,
  Notification,
  Tray,
  Menu,
  nativeImage,
  clipboard,
} from "electron";
import { join } from "node:path";
import { profile, remember, settings, persist } from "./profile";
import { validId, type Settings } from "../shared/settings";
import { registerCapture } from "./capture";
const clone = process.argv.includes("--clone");
if (clone) app.setPath("userData", app.getPath("userData") + "-clone");
if (process.platform === "win32") app.setAppUserModelId("2peer");
let win: BrowserWindow;
let tray: Tray | undefined;
let active = false;
let quitting = false;
let config = settings();
function show() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  void app.dock?.show();
}
function regenerate() {
  if (active) return null;
  const p = profile(true);
  refreshTray();
  return p;
}
function refreshTray() {
  if (!tray) return;
  const { id, lastCalledId } = profile();
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Your ID: " + id, enabled: false },
      { label: "Copy ID", click: () => clipboard.writeText(id) },
      {
        label: "Update ID",
        enabled: !active,
        click: () => {
          const p = regenerate();
          if (p) win.webContents.send("profile-updated", p);
        },
      },
      { type: "separator" },
      { label: "Show 2peer", click: show },
      {
        label: "Call last peer",
        enabled: !!lastCalledId && !active,
        click: () => {
          show();
          win.webContents.send("set-remote-id", lastCalledId);
        },
      },
      { label: "Quit", click: () => app.quit() },
    ]),
  );
}
function configure(next: Settings) {
  if (
    app.isPackaged &&
    !clone &&
    ["darwin", "win32"].includes(process.platform)
  ) {
    app.setLoginItemSettings({
      openAtLogin: next.startAtLogin,
      args: next.trayEnabled ? ["--hidden"] : [],
    });
  }
  config = next;
  if (!config.trayEnabled) {
    tray?.destroy();
    tray = undefined;
    return;
  }
  if (!tray) {
    tray = new Tray(
      nativeImage
        .createFromPath(join(__dirname, "../assets/icon.png"))
        .resize({ width: 16, height: 16 }),
    );
    tray.on("double-click", show);
    tray.setToolTip("2peer");
  }
  refreshTray();
}
function start() {
  win = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 720,
    minHeight: 540,
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hidden", trafficLightPosition: { x: 13, y: 13 } }
      : { frame: false }),
    backgroundColor: "#101214",
    autoHideMenuBar: true,
    show: !(config.trayEnabled && process.argv.includes("--hidden")),
    webPreferences: {
      backgroundThrottling: false,
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.on("close", (e) => {
    if (!quitting && tray && config.minimizeToTray) {
      e.preventDefault();
      win.hide();
      app.dock?.hide();
    }
  });
  configure(config);
  registerCapture(win, session.defaultSession);
  ipcMain.handle("profile:get", () => profile());
  ipcMain.handle("profile:regen", regenerate);
  ipcMain.handle("profile:set-last-called", (_, id) => {
    remember(id);
    refreshTray();
  });
  ipcMain.handle("app:set-call-active", (_, value) => {
    active = value === true;
    refreshTray();
  });
  ipcMain.handle("window:close", () => win.close());
  ipcMain.handle("window:minimize", () => win.minimize());
  ipcMain.handle("settings:get", () => config);
  ipcMain.handle("settings:set", (_, value) => {
    configure(persist(value));
    return config;
  });
  ipcMain.handle("app:notify", (_, id) => {
    if (
      !validId(id) ||
      !config.callNotifications ||
      !Notification.isSupported() ||
      win.isFocused()
    )
      return;
    const n = new Notification({ title: "Incoming call", body: "From: " + id });
    n.on("click", show);
    n.show();
  });
  void win.loadFile(join(__dirname, "index.html"));
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("window-all-closed", () => app.quit());
  app.on("activate", show);
  app.on("second-instance", show);
  void app.whenReady().then(start);
}

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const path = require("node:path");

// Verknüpfungen bei Installation/Deinstallation unter Windows
if (require("electron-squirrel-startup")) app.quit();

const REPO = "https://github.com/Fladimir97/ZOW-Tabelle-DepV";

ipcMain.on("dialog", (event, type, message) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  const isConfirm = type === "confirm";
  const button = dialog.showMessageBoxSync(window, {
    type: isConfirm ? "question" : "info",
    title: app.getName(),
    message,
    buttons: isConfirm ? ["OK", "Abbrechen"] : ["OK"],
    defaultId: 0,
    cancelId: isConfirm ? 1 : 0,
    noLink: true,
  });
  event.returnValue = button === 0;
});

function createMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "Datei",
      submenu: [
        {
          label: "Drucken …",
          accelerator: "CmdOrCtrl+P",
          click: (_, window) => window?.webContents.executeJavaScript("window.print()"),
        },
        { type: "separator" },
        { role: "quit", label: "Beenden" },
      ],
    },
    {
      label: "Bearbeiten",
      submenu: [
        { role: "undo", label: "Rückgängig" },
        { role: "redo", label: "Wiederholen" },
        { type: "separator" },
        { role: "cut", label: "Ausschneiden" },
        { role: "copy", label: "Kopieren" },
        { role: "paste", label: "Einfügen" },
        { role: "selectAll", label: "Alles auswählen" },
      ],
    },
    {
      label: "Ansicht",
      submenu: [
        { role: "zoomIn", label: "Vergrößern" },
        { role: "zoomOut", label: "Verkleinern" },
        { role: "resetZoom", label: "Originalgröße" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Vollbild" },
      ],
    },
    {
      label: "Hilfe",
      submenu: [
        { label: "Anleitung und Quellcode", click: () => shell.openExternal(REPO) },
        { label: `Version ${app.getVersion()}`, enabled: false },
      ],
    },
  ]));
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: { preload: path.join(__dirname, "preload.js") },
  });
  window.maximize();
  // Die App besteht nur aus der lokalen Seite
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.loadFile(path.join(__dirname, "..", "app", "index.html"));
}

// Nur eine Instanz: Alle Fenster würden sich denselben Zwischenspeicher teilen
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => {
    createMenu();
    createWindow();
  });
}

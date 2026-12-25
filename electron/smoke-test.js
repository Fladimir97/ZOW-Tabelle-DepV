// Startet die gepackte App zweimal und prüft Darstellung, Auswertung,
// Offline-Betrieb und Zwischenspeicher. Aufruf: npm run package && npm run smoke-test
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const executable = path.join(__dirname, "..", "out",
  `zow-depv-${process.platform}-${process.arch}`,
  process.platform === "win32" ? "zow-depv.exe" : "zow-depv");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "zow-depv-test-"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withApp(test) {
  const portFile = path.join(profile, "DevToolsActivePort");
  fs.rmSync(portFile, { force: true });
  const args = [`--user-data-dir=${profile}`, "--remote-debugging-port=0"];
  if (process.env.NO_SANDBOX) args.push("--no-sandbox");
  const child = spawn(executable, args, { stdio: "inherit" });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  try {
    let target;
    for (let i = 0; i < 60 && !target; i++) {
      await sleep(500);
      try {
        const port = fs.readFileSync(portFile, "utf8").split("\n")[0];
        const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
        target = targets.find((t) => t.type === "page" && t.url.endsWith("/app/index.html"));
      } catch { /* App startet noch */ }
    }
    assert(target, "App-Fenster nicht gefunden");
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let id = 0;
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const current = ++id;
      const listener = ({ data }) => {
        const message = JSON.parse(data);
        if (message.id !== current) return;
        socket.removeEventListener("message", listener);
        const error = message.error ?? message.result.exceptionDetails;
        if (error) reject(new Error(JSON.stringify(error)));
        else resolve(message.result);
      };
      socket.addEventListener("message", listener);
      socket.send(JSON.stringify({ id: current, method, params }));
    });
    const evaluate = async (expression) => (await send("Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true })).result.value;
    await evaluate(`new Promise((r) => document.readyState === "complete" ? r() : addEventListener("load", () => r()))`);
    await test(evaluate, send);
    // Nicht abwarten: Mit dem Beenden der App entfällt auch die Antwort
    send("Browser.close").catch(() => {});
    await Promise.race([exited, sleep(10000)]);
  } finally {
    child.kill();
    await exited;
  }
}

async function main() {
  await withApp(async (evaluate, send) => {
    const result = await evaluate(`(async () => {
      const set = (id, value) => {
        const el = document.getElementById(id);
        el.value = value;
        el.dispatchEvent(new Event("change"));
      };
      const name = ParaList.find((p) => !(p instanceof DoubleParameter)).Name;
      document.getElementById("GO").value = ParaList.findIndex((p) => p.Name === name);
      set("Abfallbezeichnung", "Testhaufwerk");
      set("Abfallmenge", "500");
      set("Inp" + name + "0", "0");
      set("Inp" + name + "1", "999999");
      await document.fonts.ready;
      return {
        low: document.getElementById("Erg" + name + "0").textContent,
        high: document.getElementById("Erg" + name + "1").textContent,
        plot: !!document.querySelector("#myDiv .main-svg"),
        font: [...document.fonts].some((f) => f.family.includes("IBM Plex Sans") && f.status === "loaded"),
        online: performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith("file:")),
        dialogs: typeof desktop.confirm + typeof showSaveFilePicker + typeof showOpenFilePicker,
        title: document.querySelector("#Bericht h2").textContent,
      };
    })()`);
    console.log(result);
    assert.equal(result.low, "DK0");
    assert.equal(result.high, ">DKIII");
    assert(result.plot, "Diagramm fehlt");
    assert(result.font, "Schrift nicht geladen");
    assert.deepEqual(result.online, []);
    assert.equal(result.dialogs, "functionfunctionfunction");
    assert.equal(result.title, "Detailbericht - Testhaufwerk");
    if (process.env.SCREENSHOT) {
      const { data } = await send("Page.captureScreenshot");
      fs.writeFileSync(process.env.SCREENSHOT, Buffer.from(data, "base64"));
    }
    // localStorage wird verzögert auf die Platte geschrieben
    await sleep(6000);
  });
  await withApp(async (evaluate) => {
    assert.equal(await evaluate(`document.getElementById("Abfallbezeichnung").value`), "Testhaufwerk");
  });
  console.log("Smoke-Test erfolgreich");
}

// Gilt als fehlgeschlagen, bis alle Prüfungen durchgelaufen sind
process.exitCode = 1;
main().then(
  () => {
    process.exitCode = 0;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  },
  (error) => { console.error(error); },
);

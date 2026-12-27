import { app, BrowserWindow } from "electron";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync } from "node:fs";
app.setPath("userData", mkdtempSync(join(tmpdir(), "2peer-test-")));
setTimeout(() => {
  console.error("Loopback timed out");
  app.exit(1);
}, 30000);
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: { backgroundThrottling: false },
    });
    await win.loadURL("about:blank");
    const script = readFileSync(join(__dirname, "loopback.js"), "utf8");
    console.log(
      await win.webContents.executeJavaScript(script + "\nloopback.run()"),
    );
    app.exit(0);
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });

import {
  desktopCapturer,
  ipcMain,
  type BrowserWindow,
  type Session,
} from "electron";
export function registerCapture(win: BrowserWindow, session: Session) {
  let pending = "";
  const sources = () =>
    desktopCapturer.getSources({
      types: ["screen", "window"],
      thumbnailSize: { width: 320, height: 180 },
    });
  ipcMain.handle("sources:get", async () =>
    (await sources()).map((s) => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.toDataURL(),
      isScreen: s.id.startsWith("screen:"),
    })),
  );
  ipcMain.handle("sources:set-pending", (event, id) => {
    if (event.sender === win.webContents)
      pending = typeof id === "string" ? id : "";
  });
  session.setDisplayMediaRequestHandler(async (request, grant) => {
    const id = pending;
    pending = "";
    if (!id || request.frame !== win.webContents.mainFrame) return grant({});
    try {
      const video = (await sources()).find((s) => s.id === id);
      if (!video) return grant({});
      grant({
        video,
        ...(request.audioRequested ? { audio: "loopback" as const } : {}),
      });
    } catch {
      grant({});
    }
  });
}

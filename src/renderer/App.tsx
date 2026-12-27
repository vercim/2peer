import { useState, useRef, useEffect } from "react";
import { TitleBar } from "./components/TitleBar";
import { Sidebar } from "./components/Sidebar";
import { VideoPanel } from "./components/VideoPanel";
import { SourcePicker } from "./components/SourcePicker";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { StatusGlow } from "./components/StatusGlow";
import { IncomingCallDialog } from "./components/IncomingCallDialog";
import { CallingOverlay } from "./components/CallingOverlay";
import { SettingsDialog } from "./components/SettingsDialog";
import { CallHistoryDialog } from "./components/CallHistoryDialog";
import { soundManager } from "./utils/soundManager";

import { SettingsContext } from "./contexts/SettingsContext";
import { defaults, type Settings } from "../shared/settings";
import { useCalls } from "./call/useCalls";
import { capture } from "./call/media";
const SIDEBAR_MIN = 248,
  SIDEBAR_MAX = 360;
export default function App({ version = "" }) {
  const [selfId, setSelfId] = useState("");
  const [remoteId, setRemoteId] = useState("");
  const [appSettings, apply] = useState(defaults);
  const [dialog, open] = useState("");
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const isResizing = useRef(false),
    resizeStartX = useRef(0),
    resizeStartWidth = useRef(0);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const { view, status, history, messages, log, dial, call, clear } = useCalls(
    selfId,
    appSettings,
  );
  const { phase, peer, remote, local } = view;
  const active = phase === "connected";
  useEffect(() => {
    if (phase === "idle") open((d) => (d === "source" || d === "end" ? "" : d));
  }, [phase]);
  const api = window.electronAPI;
  useEffect(() => {
    if (!api) return;
    void Promise.all([api.getProfile(), api.getSettings()])
      .then(([profile, settings]) => {
        apply(settings);
        setSelfId(profile.id);
      })
      .catch(() => log("Cannot load profile.", true));
    return api.onProfileUpdated((p) => setSelfId(p.id));
  }, [api]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = appSettings.theme;
    root.style.setProperty("--t-base", appSettings.fontSize + "px");
    root.classList.toggle("reduce-motion", appSettings.reduceMotion);
    root.classList.toggle("monochromatic", appSettings.monochromatic);
    soundManager.setEnabled(appSettings.soundEnabled);
  }, [appSettings]);
  useEffect(() => {
    const video = remoteVideoRef.current;
    if (video) video.srcObject = remote;
  }, [remote]);
  async function save(settings: Settings) {
    try {
      apply(await api.saveSettings(settings));
    } catch {
      log("Cannot save settings.", true);
    }
  }
  async function confirm() {
    open("");
    if (dialog === "end") call?.end();
    else if (dialog === "reset") {
      const profile = await api.regenerateProfile();
      if (profile) {
        setSelfId(profile.id);
        soundManager.playIdChange();
      }
    }
  }
  const close = () => open("");
  const picker = () => open("source");
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const delta = e.clientX - resizeStartX.current;
      setSidebarWidth(
        Math.min(
          SIDEBAR_MAX,
          Math.max(SIDEBAR_MIN, resizeStartWidth.current + delta),
        ),
      );
    };
    const onMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const handleResizeStart = (e: React.MouseEvent) => {
    isResizing.current = true;
    resizeStartX.current = e.clientX;
    resizeStartWidth.current = sidebarWidth;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    e.preventDefault();
  };

  return (
    <SettingsContext.Provider value={appSettings}>
      <div className="h-screen flex flex-col bg-bg text-text font-sans t-body antialiased overflow-hidden">
        <StatusGlow
          state={
            active ? "connected" : phase === "idle" ? "idle" : "connecting"
          }
          trigger={phase === "idle" ? 0 : active ? 2 : 1}
        />
        <TitleBar
          connectionStatus={phase}
          hasActiveCall={active}
          version={version}
        />
        <div className="h-[calc(100vh-38px)] flex p-[10px] overflow-hidden">
          <div
            style={{ width: sidebarWidth }}
            className="flex flex-col overflow-hidden shrink-0"
          >
            <Sidebar
              selfId={selfId}
              onCopyId={() => navigator.clipboard.writeText(selfId)}
              onRegenId={() => open("reset")}
              onCall={dial}
              onHangup={() => open("end")}
              onCancelCall={() => call?.end()}
              hasActiveCall={active}
              connectionStatus={phase}
              isInCall={phase !== "idle"}
              signalingStatus={status}
              statusMessages={messages}
              remoteId={remoteId}
              onRemoteIdChange={setRemoteId}
              localStream={local}
              onBroadcast={picker}
              onChangeSource={picker}
              onStopBroadcast={() => void call?.broadcast(null)}
              onPiP={() =>
                void (
                  document.pictureInPictureElement
                    ? document.exitPictureInPicture()
                    : remoteVideoRef.current?.requestPictureInPicture()
                )?.catch(() => log("Picture-in-picture unavailable.", true))
              }
              onFullscreen={() =>
                void remoteVideoRef.current
                  ?.requestFullscreen()
                  .catch(() => log("Fullscreen unavailable.", true))
              }
              onOpenSettings={() => open("settings")}
              onOpenHistory={() => open("history")}
            />
          </div>

          <div
            className="w-[10px] shrink-0 flex items-center justify-center cursor-col-resize group"
            onMouseDown={handleResizeStart}
          >
            <div className="w-[2px] h-[32px] rounded-full bg-border opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
          </div>
          <main className="flex flex-col min-h-0 overflow-hidden flex-1">
            <VideoPanel
              title="Peer Screen"
              meta={view.meta}
              bitrate={view.bitrate}
              warning={view.warning && !!local}
              showPlaceholder={!remote}
              videoRef={remoteVideoRef}
              overlay={
                phase === "connecting" ? (
                  <CallingOverlay
                    peerId={peer}
                    onCancel={() => call?.end("Call cancelled.")}
                    isOutgoing={view.outgoing}
                  />
                ) : null
              }
            />
          </main>
        </div>
        {phase === "incoming" && (
          <IncomingCallDialog
            callerId={peer}
            onAccept={() => {
              soundManager.stopIncomingLoop();
              call?.accept();
            }}
            onDecline={() => call?.end("Call declined.", true, true)}
          />
        )}
        <CallHistoryDialog
          isOpen={dialog === "history"}
          onClose={close}
          history={history}
          onClear={clear}
        />
        <SettingsDialog
          isOpen={dialog === "settings"}
          onClose={close}
          settings={appSettings}
          onSave={save}
        />
        <SourcePicker
          isOpen={dialog === "source" && active}
          onClose={close}
          onSelect={(id) => void call?.broadcast(capture(id, appSettings))}
        />
        <ConfirmDialog
          isOpen={dialog === "reset" || dialog === "end"}
          message={
            dialog === "reset"
              ? "Reset ID? Your old ID will stop working."
              : "End call?"
          }
          onConfirm={confirm}
          onCancel={close}
        />
      </div>
    </SettingsContext.Provider>
  );
}

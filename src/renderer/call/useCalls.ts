import { useEffect, useRef, useState } from "react";
import { type Settings, validId } from "../../shared/settings";
import { connect, online, type Channel } from "./transport";
import { idle, Session, type Outcome, type View } from "./session";
import { soundManager as sound } from "../utils/soundManager";
export type Entry = {
  id: number;
  timestamp: string;
  peerId: string;
  direction: "incoming" | "outgoing";
  outcome: Outcome;
};
export type Message = { id: number; text: string; isError: boolean };
function load(): Entry[] {
  try {
    const data = JSON.parse(localStorage.callHistory || "[]");
    return Array.isArray(data)
      ? data.filter((e) => validId(e?.peerId)).slice(-200)
      : [];
  } catch {
    return [];
  }
}
export function useCalls(self: string, settings: Settings) {
  const [view, set] = useState(idle);
  const [status, setStatus] = useState("connecting");
  const [history, save] = useState(load);
  const [messages, append] = useState<Message[]>([]);
  const current = useRef<Session>();
  const options = useRef(settings);
  options.current = settings;
  const log = (text: string, isError = false) =>
    append((prev) => [
      ...prev.slice(-49),
      { id: performance.now() + Math.random(), text, isError },
    ]);
  useEffect(() => {
    try {
      localStorage.callHistory = JSON.stringify(history);
    } catch {
      log("Cannot save history.", true);
    }
  }, [history]);
  function begin(peer: string, outgoing: boolean, id: string) {
    const update = (patch: Partial<View>) =>
      set((prev) => ({ ...prev, ...patch }));
    const call = new Session(
      self,
      peer,
      outgoing,
      id,
      options.current,
      update,
      (outcome, message) => {
        if (current.current !== call) return;
        current.current = undefined;
        set(idle);
        sound.stopIncomingLoop();
        sound.playDisconnect();
        log(message);
        save((prev) => [
          ...prev.slice(-199),
          {
            id: Date.now(),
            timestamp: new Date().toISOString(),
            peerId: peer,
            direction: outgoing ? ("outgoing" as const) : ("incoming" as const),
            outcome,
          },
        ]);
      },
      log,
    );
    current.current = call;
    set({
      ...idle,
      phase: outgoing ? "connecting" : "incoming",
      peer,
      outgoing,
    });
    return call;
  }
  function dial(peer: string) {
    if (current.current || !self) return;
    if (!validId(peer) || peer === self) {
      log("Enter another valid peer ID.", true);
      return;
    }
    const call = begin(peer, true, crypto.randomUUID());
    sound.playCall();
    log("Calling " + peer + "…");
    call.channel = connect(
      peer,
      (m, p) => call.receive(m, p),
      (p) => call.join(p),
    );
    void window.electronAPI.setLastCalledId(peer);
  }
  useEffect(() => {
    if (!self) return;
    const recent = new Set<string>();
    const channel: Channel = connect(self, (m, p) => {
      if (m.to !== self || m.from === self) return;
      if (!current.current && m.type === "offer" && !recent.has(m.session)) {
        if (recent.size >= 256) recent.delete(recent.values().next().value!);
        recent.add(m.session);
        const call = begin(m.from, false, m.session);
        call.channel = channel;
        call.join(p, m.description);
        sound.playIncomingLoop();
        log("Incoming call from " + m.from + ".");
        void window.electronAPI.showNotification(m.from);
      }
      if (current.current && !current.current.outgoing)
        current.current.receive(m, p);
    });
    const unsub = window.electronAPI.onSetRemoteId(dial);
    const start = Date.now();
    const timer = setInterval(
      () =>
        setStatus(
          online()
            ? "connected"
            : Date.now() - start > 9000
              ? "error"
              : "connecting",
        ),
      1500,
    );
    log("Share your ID to receive a call.");
    return () => {
      unsub();
      clearInterval(timer);
      current.current?.end();
      channel.leave();
    };
  }, [self]);
  useEffect(() => {
    void window.electronAPI?.setCallActive(view.phase !== "idle");
    if (view.phase === "connected") {
      sound.playConnect();
      log("Connected. Choose Share to broadcast.");
    }
  }, [view.phase]);
  return {
    view,
    status,
    history,
    messages,
    log,
    dial,
    clear: () => save([]),
    call: current.current,
  };
}

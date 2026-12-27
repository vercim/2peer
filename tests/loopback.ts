import { Session, idle, type View } from "../src/renderer/call/session";
import { rtcConfig } from "../src/renderer/utils/rtcConfig";
import { defaults } from "../src/shared/settings";
import { decode, type Signal } from "../src/renderer/call/protocol";
async function waitFor(predicate: () => boolean) {
  const deadline = Date.now() + 10000;
  while (!predicate()) {
    if (Date.now() > deadline) throw Error("Timed out waiting for WebRTC");
    await new Promise((r) => setTimeout(r, 50));
  }
}
export async function run() {
  rtcConfig.iceServers = [];
  const id = "00000000-0000-4000-8000-000000000001";
  const a = "AAAAAAAAAAAA",
    b = "BBBBBBBBBBBB";
  const left: View = { ...idle },
    right: View = { ...idle };
  const caller = new Session(
    a,
    b,
    true,
    id,
    defaults,
    (p) => Object.assign(left, p),
    () => (left.phase = "idle"),
    console.log,
  );
  const callee = new Session(
    b,
    a,
    false,
    id,
    defaults,
    (p) => Object.assign(right, p),
    () => (right.phase = "idle"),
    console.log,
  );
  function link(target: Session, peer: string) {
    return {
      leave() {},
      send(m: Signal) {
        const signal = decode(JSON.stringify(m));
        if (!signal) throw Error("Invalid signal");
        if (signal.type === "offer") {
          target.join(peer, signal.description);
          target.accept();
        }
        target.receive(signal, peer);
        target.receive(signal, peer);
      },
    };
  }
  caller.channel = link(callee, a);
  callee.channel = link(caller, b);
  caller.join(b);
  await waitFor(
    () => left.phase === "connected" && right.phase === "connected",
  );
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const interval = setInterval(() => ctx.fillRect(0, 0, 100, 100), 50);
  const video = document.createElement("video");
  video.muted = true;
  for (let round = 0; round < 2; round++) {
    const stream = canvas.captureStream(15);
    await caller.broadcast(Promise.resolve(stream));
    await waitFor(() => !!right.remote);
    video.srcObject = right.remote;
    await video.play();
    await waitFor(() => video.videoWidth === canvas.width);
    await caller.broadcast(null);
    await waitFor(() => !right.remote && !stream.active);
    video.srcObject = null;
  }
  clearInterval(interval);
  caller.end();
  await waitFor(() => right.phase === "idle");
  return "Connected, received video twice and disconnected.";
}

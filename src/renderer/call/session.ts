import type { Settings } from "../../shared/settings";
import { Deadline, Inbox, type Payload, type Signal } from "./protocol";
import type { Channel } from "./transport";
import { Media } from "./media";
export type Phase = "idle" | "incoming" | "connecting" | "connected";
export type View = {
  phase: Phase;
  peer: string;
  outgoing: boolean;
  remote: MediaStream | null;
  local: MediaStream | null;
  meta: string;
  warning: boolean;
  bitrate: number;
};
export const idle: View = {
  phase: "idle",
  peer: "",
  outgoing: false,
  remote: null,
  local: null,
  meta: "",
  warning: false,
  bitrate: 0,
};
export type Outcome =
  "declined" | "cancelled" | "missed" | "connected" | "called";
export class Session {
  private media?: Media;
  private deadline = new Deadline();
  private monitor?: ReturnType<typeof setInterval>;
  private candidates: RTCIceCandidateInit[] = [];
  private outgoingIce: RTCIceCandidateInit[] = [];
  private sentDescription = false;
  private seq = 0;
  private queue = Promise.resolve();
  private inbox?: Inbox;
  private offer?: RTCSessionDescriptionInit;
  private closed = false;
  private connected = false;
  private share = false;
  private local: MediaStream | null = null;
  private pending = new Set<MediaStream>();
  private generation = 0;
  channel?: Channel;
  constructor(
    readonly self: string,
    readonly peer: string,
    readonly outgoing: boolean,
    readonly id: string,
    private settings: Settings,
    private update: (patch: Partial<View>) => void,
    private done: (outcome: Outcome, message: string) => void,
    private log: (message: string) => void,
  ) {
    this.deadline.arm(() => this.end("Call timed out."));
  }
  private send(payload: Payload) {
    if (!this.closed && this.inbox)
      this.channel?.send(
        {
          ...payload,
          from: this.self,
          to: this.peer,
          session: this.id,
          seq: this.seq++,
        },
        this.inbox.peer,
      );
  }
  private enqueue(task: () => Promise<void>) {
    this.queue = this.queue
      .then(async () => {
        if (!this.closed) await task();
      })
      .catch((e) => {
        console.warn("Call failed", e);
        this.end("Connection failed.");
      });
  }
  join(peer: string, offer?: RTCSessionDescriptionInit) {
    if (this.inbox || this.closed) return;
    this.inbox = new Inbox(this.id, peer, this.peer, this.self);
    this.offer = offer;
    if (this.outgoing) this.enqueue(() => this.negotiate());
  }
  accept() {
    if (!this.offer || this.closed) return;
    const offer = this.offer;
    this.offer = undefined;
    this.update({ phase: "connecting" });
    this.enqueue(() => this.negotiate(offer));
  }
  private create() {
    const media = new Media();
    this.media = media;
    const pc = media.pc;
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) return;
      if (this.sentDescription)
        this.send({ type: "ice", candidate: candidate.toJSON() });
      else this.outgoingIce.push(candidate.toJSON());
    };
    pc.onconnectionstatechange = () => {
      if (this.closed) return;
      if (pc.connectionState === "connected") {
        this.deadline.clear();
        this.connected = true;
        this.update({ phase: "connected" });
        clearInterval(this.monitor);
        this.monitor = setInterval(
          () =>
            void media
              .stats(this.settings)
              .then(({ exceeded, ...stats }) => {
                if (this.closed) return;
                if (exceeded) this.log("Traffic limit exceeded.");
                if (this.share) this.update(stats);
                else this.update({ warning: stats.warning });
              })
              .catch(console.warn),
          2500,
        );
      } else if (["failed", "disconnected"].includes(pc.connectionState)) {
        this.update({ phase: "connecting" });
        this.deadline.arm(() => this.end("Connection lost."));
        if (this.outgoing) this.enqueue(() => this.negotiate());
        else this.send({ type: "restart" });
      }
    };
    return media;
  }
  private async negotiate(remote?: RTCSessionDescriptionInit) {
    const media = this.media ?? this.create();
    const pc = media.pc;
    if (remote) {
      await pc.setRemoteDescription(remote);
      for (const candidate of this.candidates.splice(0))
        await pc.addIceCandidate(candidate).catch(console.warn);
      if (remote.type === "answer") return;
    } else if (pc.signalingState !== "stable") return;
    this.sentDescription = false;
    const description = remote
      ? await pc.createAnswer()
      : await pc.createOffer({ iceRestart: this.connected });
    await pc.setLocalDescription(description);
    this.send({ type: remote ? "answer" : "offer", description });
    this.sentDescription = true;
    for (const candidate of this.outgoingIce.splice(0))
      this.send({ type: "ice", candidate });
  }
  receive(m: Signal, peer: string) {
    if (this.closed || !this.inbox?.accept(m, peer)) return;
    if (m.type === "end" || m.type === "decline") {
      this.end(
        m.type === "decline" ? "Call declined." : "Peer ended the call.",
        false,
        m.type === "decline",
      );
      return;
    }
    this.enqueue(async () => {
      const pc = this.media?.pc;
      if (m.type === "ice") {
        if (pc?.remoteDescription)
          await pc.addIceCandidate(m.candidate).catch(console.warn);
        else if (this.candidates.length < 256)
          this.candidates.push(m.candidate);
      } else if (
        m.type === "answer" &&
        this.outgoing &&
        pc?.signalingState === "have-local-offer"
      )
        await this.negotiate(m.description);
      else if (m.type === "offer" && !this.outgoing && this.connected)
        await this.negotiate(m.description);
      else if (m.type === "restart" && this.outgoing && this.connected)
        await this.negotiate();
      else if (m.type === "start" || m.type === "stop") {
        this.share = m.type === "start";
        this.update({
          remote: this.share ? (this.media?.remote ?? null) : null,
          meta: "",
          bitrate: 0,
        });
      }
    });
  }
  async broadcast(source: Promise<MediaStream> | null) {
    const token = ++this.generation;
    let stream: MediaStream | null = null;
    try {
      stream = await source;
      if (!this.media || this.closed || token !== this.generation) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      const next = stream;
      if (next) this.pending.add(next);
      this.enqueue(async () => {
        if (next) this.pending.delete(next);
        if (token !== this.generation) {
          next?.getTracks().forEach((t) => t.stop());
          return;
        }
        const previous = this.local;
        this.local = next;
        previous?.getTracks().forEach((t) => t.stop());
        await this.media?.replace(next, this.settings);
        if (this.closed) return;
        if (next)
          next.getVideoTracks()[0].onended = () => {
            if (this.local === next) void this.broadcast(null);
          };
        this.update({ local: next });
        this.send({ type: next ? "start" : "stop" });
        this.log(next ? "Sharing started." : "Sharing stopped.");
      });
    } catch {
      this.log(
        "Source unavailable. Select another window or disable stream audio.",
      );
    }
  }
  end(message = "Call ended.", notify = true, decline = false) {
    if (this.closed) return;
    if (notify) this.send({ type: decline ? "decline" : "end" });
    this.closed = true;
    this.deadline.clear();
    clearInterval(this.monitor);
    this.local?.getTracks().forEach((t) => t.stop());
    for (const s of this.pending) s.getTracks().forEach((t) => t.stop());
    this.pending.clear();
    this.media?.pc.close();
    if (this.outgoing) this.channel?.leave();
    this.done(
      this.connected
        ? "connected"
        : decline
          ? "declined"
          : this.outgoing
            ? "cancelled"
            : "missed",
      message,
    );
  }
}

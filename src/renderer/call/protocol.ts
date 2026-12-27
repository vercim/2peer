import { validId } from "../../shared/settings.ts";
export type Payload =
  | { type: "offer" | "answer"; description: RTCSessionDescriptionInit }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "end" | "decline" | "start" | "stop" | "restart" };
export type Signal = Payload & {
  from: string;
  to: string;
  session: string;
  seq: number;
};
export function decode(value: unknown): Signal | null {
  if (typeof value !== "string" || value.length > 131072) return null;
  try {
    const m = JSON.parse(value);
    if (
      !validId(m.from) ||
      !validId(m.to) ||
      typeof m.session !== "string" ||
      m.session.length !== 36 ||
      !Number.isSafeInteger(m.seq) ||
      m.seq < 0
    )
      return null;
    switch (m.type) {
      case "offer":
      case "answer":
        return m.description?.type === m.type &&
          typeof m.description.sdp === "string"
          ? m
          : null;
      case "ice":
        return typeof m.candidate?.candidate === "string" ? m : null;
      case "end":
      case "decline":
      case "start":
      case "stop":
      case "restart":
        return m;
      default:
        return null;
    }
  } catch {
    return null;
  }
}
export class Deadline {
  private timer?: ReturnType<typeof setTimeout>;
  arm(fn: () => void, ms = 30000) {
    this.clear();
    this.timer = setTimeout(fn, ms);
  }
  clear() {
    clearTimeout(this.timer);
  }
}
export class Inbox {
  private seen = new Set<number>();
  private latestShare = -1;
  constructor(
    readonly session: string,
    readonly peer: string,
    readonly from: string,
    readonly to: string,
  ) {}
  accept(m: Signal, peer: string) {
    if (
      peer !== this.peer ||
      m.session !== this.session ||
      m.from !== this.from ||
      m.to !== this.to ||
      this.seen.has(m.seq) ||
      this.seen.size >= 8192
    )
      return false;
    this.seen.add(m.seq);
    if (m.type === "start" || m.type === "stop") {
      if (m.seq <= this.latestShare) return false;
      this.latestShare = m.seq;
    }
    return true;
  }
}

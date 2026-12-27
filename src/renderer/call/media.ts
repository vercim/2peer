import {
  rtcConfig,
  DEFAULT_BITRATES,
  getResolutionByValue,
} from "../utils/rtcConfig";
import type { Settings } from "../../shared/settings";
let selecting = false;
export async function capture(id: string, settings: Settings) {
  const { width, height } = getResolutionByValue(settings.resolution);
  if (selecting) throw Error("Capture already pending");
  selecting = true;
  try {
    await window.electronAPI.setPendingSource(id);
    return await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: width },
        height: { ideal: height },
        frameRate: { ideal: settings.fps },
      },
      audio: settings.streamAudio,
    });
  } finally {
    selecting = false;
    void window.electronAPI.setPendingSource("");
  }
}
export class Media {
  readonly pc = new RTCPeerConnection(rtcConfig);
  readonly remote = new MediaStream();
  private video = this.pc.addTransceiver("video", { direction: "sendrecv" })
    .sender;
  private audio = this.pc.addTransceiver("audio", { direction: "sendrecv" })
    .sender;
  private previous = 0;
  private previousTime = performance.now();
  private warned = false;
  private limited = 0;
  private target = 0;
  constructor() {
    this.pc.ontrack = ({ track }) => this.remote.addTrack(track);
  }
  async replace(stream: MediaStream | null, settings: Settings) {
    await this.audio.replaceTrack(stream?.getAudioTracks()[0] ?? null);
    await this.video.replaceTrack(stream?.getVideoTracks()[0] ?? null);
    if (stream) {
      this.target =
        DEFAULT_BITRATES[settings.resolution] * (settings.fps <= 30 ? 0.7 : 1);
      await this.encode(settings.fps, this.target);
    }
  }
  private async encode(fps: number, maxBitrate: number) {
    const params = this.video.getParameters();
    for (const encoding of params.encodings)
      Object.assign(encoding, {
        maxBitrate,
        maxFramerate: fps,
        priority: "high",
      });
    params.degradationPreference = "maintain-resolution";
    await this.video
      .setParameters(params)
      .catch((e) => console.warn("Cannot apply quality preset", e));
  }
  async stats(settings: Settings) {
    let received = 0,
      sent = 0,
      meta = "",
      limited = false,
      rtt = 0;
    const report = await this.pc.getStats();
    report.forEach((s) => {
      if (s.type === "inbound-rtp") {
        received += s.bytesReceived || 0;
        if (s.frameWidth)
          meta =
            s.frameWidth +
            " × " +
            s.frameHeight +
            " · " +
            Math.round(s.framesPerSecond || 0) +
            " fps";
      }
      if (s.type === "outbound-rtp") {
        sent += s.bytesSent || 0;
        if (s.qualityLimitationReason === "bandwidth") limited = true;
      }
      if (s.type === "candidate-pair" && s.nominated)
        rtt = s.currentRoundTripTime || 0;
    });
    const now = performance.now();
    const bitrate = Math.max(
      0,
      (8000 * (received - this.previous)) / (now - this.previousTime),
    );
    this.previous = received;
    this.previousTime = now;
    this.limited = limited
      ? Math.min(3, this.limited + 1)
      : Math.max(0, this.limited - 1);
    if (this.video.track && this.target)
      await this.encode(
        settings.fps,
        this.target * (rtt > 0.3 ? 0.5 : rtt > 0.2 ? 0.7 : 1),
      );
    const limits = settings.trafficLimits;
    const exceeded =
      !this.warned &&
      limits.enabled &&
      (sent > limits.uploadGB * 2 ** 30 ||
        received > limits.downloadGB * 2 ** 30);
    if (exceeded) this.warned = true;
    return { bitrate, meta, warning: this.limited >= 2, exceeded };
  }
}

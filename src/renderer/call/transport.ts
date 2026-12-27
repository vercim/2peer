import {
  joinRoom as joinTorrentRoom,
  getRelaySockets as getTorrentSockets,
} from "@trystero-p2p/torrent";
import {
  joinRoom as joinNostrRoom,
  getRelaySockets as getNostrSockets,
} from "@trystero-p2p/nostr";
import { rtcConfig } from "../utils/rtcConfig";
import { decode, type Signal } from "./protocol";
const TORRENT_CONFIG = {
  appId: "2peer",
  relayConfig: {
    urls: ["wss://tracker.openwebtorrent.com", "wss://tracker.btorrent.xyz"],
  },
  rtcConfig,
};

const NOSTR_CONFIG = {
  appId: "2peer",
  relayConfig: {
    urls: [
      "wss://nos.lol",
      "wss://relay.primal.net",
      "wss://relay.snort.social",
      "wss://relay.mostr.pub",
      "wss://offchain.pub",
      "wss://nostr.mom",
    ],
  },
  rtcConfig,
};

const TRANSPORTS = [
  { join: joinTorrentRoom, config: TORRENT_CONFIG },
  { join: joinNostrRoom, config: NOSTR_CONFIG },
];

export function online() {
  return [
    ...Object.values(getTorrentSockets()),
    ...Object.values(getNostrSockets()),
  ].some((s) => s instanceof WebSocket && s.readyState === 1);
}
export function connect(
  id: string,
  receive: (m: Signal, peer: string) => void,
  joined?: (peer: string) => void,
) {
  const links = TRANSPORTS.flatMap(({ join, config }) => {
    try {
      const room = join(config, id);
      const action = room.makeAction<string>("call-v3");
      action.onMessage = (raw, { peerId }) => {
        const m = decode(raw);
        if (m) receive(m, peerId);
      };
      room.onPeerJoin = joined ?? null;
      return [{ room, action }];
    } catch (e) {
      console.warn("Relay unavailable", e);
      return [];
    }
  });
  return {
    send(m: Signal, target: string) {
      for (const { action } of links)
        void action
          .send(JSON.stringify(m), { target })
          .catch((e) => console.warn("Signal delivery failed", e));
    },
    leave() {
      for (const { room, action } of links) {
        room.onPeerJoin = null;
        action.onMessage = null;
        void room.leave();
      }
    },
  };
}
export type Channel = ReturnType<typeof connect>;

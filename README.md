# 2peer

Share a screen or window with one other person over WebRTC. Each desktop has a 12-character ID. Exchange IDs, accept a call, then choose what to share. Either side can start or stop sharing without ending the call.

**Archived project · Source only.** This repository preserves the desktop app and its design decisions. There are no maintained installers. Both peers need the same revision because the signaling protocol changed after the last tag.

![2peer on Windows with a sample ID, call controls and the peer screen](docs/main.png)

## Run locally

Use Node.js 24 and npm on Windows or macOS. Run these commands from the repository root.

```sh
npm ci
npm start
```

The first launch downloads Electron. To try both sides on one machine, leave the first window open and run `npm run clone` in a second terminal. The second instance has its own profile and ID. Both instances still need a reachable discovery network.

1. Click **Copy** in the receiving window. Paste the ID into **Peer ID** in the other window and click **Call**.
2. Choose **Accept** on the receiving side. A call alone does not capture the screen.
3. Click **Share** and select a screen or window. Use **Change source** to switch, or **Stop** to end just the broadcast.
4. Use the controls beside **Settings** for picture-in-picture or fullscreen playback. Choose **Hang up** to close the connection.

On macOS, grant screen recording permission when prompted. System audio support varies by OS and capture source. Turn off **Stream audio** if capture fails. The window minimizes to the tray by default. Choose **Quit** from the tray menu to exit.

<details>
<summary>Appearance and settings</summary>

![Settings with theme, text size, sound and motion controls](docs/settings.png)

Four themes, adjustable text size, reduced motion and monochrome mode are available. The Network tab lets you select resolution, frame rate and traffic warnings. Presets are targets. Actual quality depends on capture hardware and network conditions.

</details>

## How peers connect

2peer has no application backend. It uses [Trystero](https://github.com/dmotz/trystero) to discover peers over public BitTorrent WebSocket trackers and Nostr relays in parallel. Once a signaling channel opens, the two clients negotiate a separate WebRTC connection for screen video and optional audio.

```mermaid
sequenceDiagram
    participant A as Caller
    participant R as Trackers and relays
    participant B as Receiver
    B->>R: Listen in own ID room
    A->>R: Join receiver's room
    R-->>A: Discover peer
    A->>B: Offer over Trystero
    B->>A: Accept and answer
    A->>B: ICE candidates
    B->>A: ICE candidates
    A->>B: Direct WebRTC media after Share
```

**Limitations.** Public STUN services help establish a direct route. There is no TURN fallback, so some NAT and firewall combinations prevent calls. The readiness indicator reports relay connectivity. It cannot guarantee that a specific peer is reachable. A peer ID is a rendezvous address, not proof of identity. Exchange IDs with someone you trust and verify the caller before sharing.

[Architecture, protocol and local data](docs/architecture.md) · [Call lifecycle](src/renderer/call/session.ts) · [Electron capture handler](src/main/capture.ts)

## Development

| Command | Purpose |
| --- | --- |
| `npm run check` | Strict TypeScript, ESLint and formatting checks |
| `npm test` | Test settings, IDs, signal validation, duplicate delivery and call deadlines |
| `npm run test:rtc` | Connect two WebRTC peers in Electron and receive a synthetic video stream twice |
| `npm run build` | Build the renderer, main process and preload into `dist/` |
| `npm run build:win` / `npm run build:mac` | Package locally on the corresponding platform |

The [Windows workflow](.github/workflows/check.yml) runs checks, tests and a build. The WebRTC test uses local signaling and a canvas source. It does not depend on public relays or require permission to capture a real desktop.

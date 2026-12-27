# Architecture

The main design constraint is that a call must outlive a change of screen source but must never outlive its own cancellation. Each call owns a session with its own deadline, signaling identity, media tracks and statistics timer.

## Process boundaries

| Area | Responsibility |
| --- | --- |
| [Main](../src/main/index.ts) | Window, tray, single-instance lock, notifications and operating system integration |
| [Capture](../src/main/capture.ts) | Enumerate windows and screens, then match the selected source to one display request |
| [Preload](../src/preload/index.ts) | Expose named operations and removable event listeners through the context bridge |
| [Renderer](../src/renderer/App.tsx) | Compose the React interface and bind the remote stream to the video element |
| [Shared settings](../src/shared/settings.ts) | Normalize persisted preferences and validate ID syntax |

The renderer runs with the Chromium sandbox and context isolation enabled. Node integration is disabled. The main process blocks new windows and navigation. The capture handler consumes a selection once and denies the request if that source no longer exists.

## Discovery and signaling

[Transport](../src/renderer/call/transport.ts) joins the same room through two Trystero strategies. This allows discovery when only one network is reachable at both ends. The trade-off is duplicate delivery and extra relay connections. The first responding transport peer is pinned for the call. A second participant cannot replace it by joining the room.

[Protocol](../src/renderer/call/protocol.ts) uses JSON messages on the `call-v3` action. Each message carries a session UUID, a sequence number, a sender and a destination. The inbox accepts a sequence number once per call. Media state changes also have an ordering check so a delayed stop cannot undo a later start. The peer ID and session fields are routing checks. There is no user account or identity verification.

## Call lifecycle

[useCalls](../src/renderer/call/useCalls.ts) owns the listening room and bridges session events into React. A profile change leaves the previous room and joins the new one. An outgoing call additionally joins the receiver's room. Only that temporary room is left on hangup.

[Session](../src/renderer/call/session.ts) serializes asynchronous negotiation steps. It buffers ICE candidates until the remote description exists. The caller initiates offers and ICE restarts. The receiver can request a restart. Closing a session cancels its deadline, clears monitoring, stops local capture and closes the peer connection. Late capture results are discarded.

[Media](../src/renderer/call/media.ts) reserves a video and an audio transceiver at connection time. Starting or switching a share replaces sender tracks. Stopping replaces them with null tracks, leaving the connection available for another share. Sender encoding limits follow the selected preset and measured round-trip time. Traffic warnings use WebRTC statistics and do not enforce a quota.

## Privacy and storage

- Electron stores `profile.json` and `settings.json` under its user data directory. The profile includes the local ID and last dialed ID. The clone uses a separate directory.
- The renderer keeps up to 200 history entries in local storage. Clearing history does not remove the last dialed ID used by the tray.
- Public discovery and STUN services can observe connection metadata. Direct connections expose network addresses to the other peer. The app does not record screen content.
- Local tests cover protocol rules and WebRTC media. For a full manual check, run the same revision on two machines, exercise decline, cancellation and redial, then share a window in each direction. Verify that closing a selected window ends capture, that switching sources never shares an unintended screen, and that tray actions respect call state.

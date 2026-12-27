import { MorphicLoader } from "./MorphicLoader";

function formatId(id: string) {
  if (!id) return "—";
  return id.replace(/(.{3})/g, "$1·").replace(/·$/, "");
}

export function CallingOverlay({
  peerId,
  onCancel,
  isOutgoing = true,
}: {
  peerId: string;
  onCancel: () => void;
  isOutgoing: boolean;
}) {
  return (
    <div
      className="relative flex flex-col items-center justify-center gap-[32px] select-none w-full h-full"
      style={{
        background: "var(--color-bg)",
        animation: "callOverlayIn 0.4s ease-out",
      }}
    >
      <MorphicLoader size={140} />

      <div className="relative z-10 flex flex-col items-center gap-[7px] text-center">
        <span
          className="t-micro tracking-[0.15em] uppercase"
          style={{ color: "var(--color-overlay-label)" }}
        >
          {isOutgoing ? "Calling" : "Connecting"}
        </span>
        <span
          className="font-mono t-display tracking-[0.05em]"
          style={{ color: "var(--color-overlay-label)" }}
        >
          {formatId(peerId)}
        </span>
        <span className="t-body" style={{ color: "var(--color-overlay-sub)" }}>
          {isOutgoing
            ? "Waiting for peer to answer…"
            : "Establishing P2P connection…"}
        </span>
      </div>

      <button
        className="relative z-10 bg-danger text-[#e8b4b4] rounded-[8px] py-[10px] px-[32px] t-body font-semibold cursor-pointer transition-all duration-120 hover:bg-danger-h active:opacity-70 tracking-[0.04em]"
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  );
}

export default CallingOverlay;

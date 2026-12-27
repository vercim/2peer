import { useEffect, useRef } from "react";
import { X, PhoneOutgoing, PhoneIncoming, Copy, Trash2 } from "lucide-react";
import { ICON } from "../utils/icons";

function formatTimestamp(iso: string) {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const mon = String(d.getMonth() + 1).padStart(2, "0");
  return `${hh}:${mm}  ${day}.${mon}`;
}

function formatId(id: string) {
  return (id.match(/.{1,3}/g) || []).join(".");
}

const OUTCOME_LABEL = {
  connected: "Connected",
  declined: "Declined",
  cancelled: "Cancelled",
  missed: "Missed",
  called: "Called",
};

const OUTCOME_COLOR = {
  connected: "text-[#6abf8a]",
  declined: "text-[#b86060]",
  cancelled: "text-[#888]",
  missed: "text-[#b86060]",
  called: "text-[#888]",
};

export function CallHistoryDialog({
  isOpen,
  onClose,
  history = [],
  onClear,
}: {
  isOpen: boolean;
  history: import("../call/useCalls").Entry[];
  onClose: () => void;
  onClear: () => void;
}) {
  const overlayRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
    } catch (_) {}
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
    >
      <div className="bg-panel border border-border rounded-[10px] w-[340px] max-h-[480px] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-[16px] py-[12px] border-b border-border shrink-0">
          <span className="t-body font-semibold text-text tracking-[0.04em]">
            Call History
          </span>
          <button
            className="text-[#555] hover:text-text transition-colors duration-120 cursor-pointer"
            onClick={onClose}
          >
            <X size={ICON.md} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {history.length === 0 ? (
            <div className="flex items-center justify-center h-[120px]">
              <span className="t-body text-faint-2">No calls yet</span>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {[...history].reverse().map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center gap-[10px] px-[14px] py-[10px] group"
                >
                  <div className="shrink-0 text-[#555]">
                    {entry.direction === "outgoing" ? (
                      <PhoneOutgoing size={ICON.sm} />
                    ) : (
                      <PhoneIncoming size={ICON.sm} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-mono t-body text-text tracking-[0.04em]">
                      {formatId(entry.peerId)}
                    </div>
                    <div
                      className={`t-micro mt-[1px] ${OUTCOME_COLOR[entry.outcome] ?? "text-muted"}`}
                    >
                      {OUTCOME_LABEL[entry.outcome] ?? entry.outcome}
                    </div>
                  </div>
                  <div className="flex items-center gap-[8px] shrink-0">
                    <span className="t-micro font-mono text-faint-2 tabular-nums">
                      {formatTimestamp(entry.timestamp)}
                    </span>
                    <button
                      className="text-[#333] hover:text-accent transition-colors duration-120 cursor-pointer opacity-0 group-hover:opacity-100"
                      onClick={() => handleCopy(entry.peerId)}
                      title="Copy ID"
                    >
                      <Copy size={ICON.sm} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {history.length > 0 && (
          <div className="border-t border-border px-[14px] py-[10px] shrink-0 flex justify-end">
            <button
              className="flex items-center gap-[5px] t-body text-faint hover:text-danger-fg transition-colors duration-120 cursor-pointer"
              onClick={onClear}
            >
              <Trash2 size={ICON.sm} />
              Clear history
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CallHistoryDialog;

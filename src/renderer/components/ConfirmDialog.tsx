import { useEffect } from "react";

export function ConfirmDialog({
  isOpen,
  message,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        onCancel();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center"
      style={{
        background: "var(--color-overlay)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
      }}
    >
      <div
        className="bg-panel border border-border rounded-[10px] p-[20px_22px] w-[min(340px,90vw)] flex flex-col gap-[16px]"
        style={{ boxShadow: "0 16px 48px var(--color-dialog-shadow)" }}
      >
        <div className="t-body text-text leading-[1.5]">{message}</div>
        <div className="flex gap-[6px]">
          <button
            className="bg-accent text-[#0a0a0a] border-none rounded-[5px] py-[7px] px-[10px] t-body font-semibold cursor-pointer transition-opacity duration-120 hover:opacity-[0.82] active:opacity-[0.65]"
            onClick={onConfirm}
          >
            Confirm
          </button>
          <button
            className="bg-[var(--color-surface)] text-text border border-border rounded-[5px] py-[7px] px-[10px] t-body font-semibold cursor-pointer transition-opacity duration-120 hover:opacity-[0.82] active:opacity-[0.65]"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;

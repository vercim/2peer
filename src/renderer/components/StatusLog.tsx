import { useRef, useEffect } from "react";

export function StatusLog({
  messages = [],
}: {
  messages: import("../call/useCalls").Message[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-[4px] scrollbar-none"
      role="log"
      id="statusLog"
    >
      {messages.map((msg, i) => {
        const id = msg.id || i;
        const shouldAnimate = i === messages.length - 1;
        return (
          <div
            key={id}
            className={`entry t-body text-muted leading-[1.4] py-[2px] break-word ${msg.isError ? "text-red-400" : ""} ${shouldAnimate ? "animate-pulse-once" : ""}`}
          >
            {msg.text}
          </div>
        );
      })}
    </div>
  );
}

export default StatusLog;

import { useEffect, useState, useRef } from "react";
import { GLOW_COLORS, DEFAULT_GLOW_COLOR } from "../utils/statusStates";

export function StatusGlow({
  state = "idle",
  trigger = 0,
}: {
  state: keyof typeof GLOW_COLORS;
  trigger: number;
}) {
  const color = GLOW_COLORS[state] || DEFAULT_GLOW_COLOR;
  const [active, setActive] = useState(false);
  const keyRef = useRef(0);

  useEffect(() => {
    if (trigger === 0) return;
    keyRef.current += 1;
    setActive(false);
    const timer = setTimeout(() => setActive(true), 10);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (!active || !trigger) return null;

  const isLight =
    document.documentElement.getAttribute("data-theme") === "light";
  const alpha = isLight ? "40" : "1A";
  const blur = isLight ? 90 : 78;
  const spread = isLight ? 34 : 28;

  return (
    <div
      key={keyRef.current}
      className="animate-glow"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        pointerEvents: "none",
        border: `1px solid transparent`,
        outline: `1px solid transparent`,
        boxShadow: `inset 0 0 ${blur}px ${spread}px ${color}${alpha}`,
        transform: "translate3d(0,0,0)",
        isolation: "isolate",
      }}
    />
  );
}

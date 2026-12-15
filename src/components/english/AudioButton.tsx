"use client";

import { useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Botón redondo que reproduce un audio (la palabra o su frase). */
export default function AudioButton({
  url,
  label,
  className,
}: {
  url: string | null | undefined;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  if (!url) return null;

  const play = () => {
    if (!ref.current) {
      ref.current = new Audio(url);
      ref.current.onended = () => setPlaying(false);
      ref.current.onerror = () => setPlaying(false);
    }
    ref.current.currentTime = 0;
    setPlaying(true);
    ref.current.play().catch(() => setPlaying(false));
  };

  return (
    <button
      type="button"
      onClick={play}
      aria-label={label}
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform active:scale-95",
        playing && "ring-2 ring-primary",
        className,
      )}
    >
      <Volume2 size={19} />
    </button>
  );
}

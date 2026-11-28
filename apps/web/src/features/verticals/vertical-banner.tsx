import type { Vertical } from "./verticals";

// These two illustrations must not be cropped; the tint fills the space around them.
const containedArt = new Set<Vertical["id"]>(["governance", "safety"]);

export function VerticalArt({ vertical, className = "" }: Readonly<{ vertical: Vertical; className?: string }>) {
  return (
    <div className={`overflow-hidden ${className}`} style={{ background: vertical.tint }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        className={`h-full w-full ${containedArt.has(vertical.id) ? "object-contain object-bottom" : "object-cover"}`}
        src={`/verticals/${vertical.id}.webp`}
      />
    </div>
  );
}

export function VerticalBanner({ vertical }: Readonly<{ vertical: Vertical }>) {
  return (
    <div className="mb-6 flex overflow-hidden rounded-2xl shadow-sm">
      <div className="flex min-w-0 flex-1 flex-col justify-center px-5 py-4 text-white" style={{ background: vertical.color }}>
        <p className="text-lg font-bold">{vertical.title}</p>
        <p className="mt-1 text-sm text-white/90">{vertical.summary}</p>
      </div>
      <VerticalArt className="hidden h-28 w-80 shrink-0 md:block" vertical={vertical} />
    </div>
  );
}

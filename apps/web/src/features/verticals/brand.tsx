export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-lg font-bold text-white">
        G
      </div>
      <div>
        <p className="font-bold leading-5">GramSakhi AI</p>
        <p className="text-xs text-slate-500">Gram Vista Verticals</p>
      </div>
    </div>
  );
}

export function VistaTitle({ as: Tag = "h1", className = "" }: Readonly<{ as?: "h1" | "h2"; className?: string }>) {
  return (
    <Tag className={`font-bold tracking-tight ${className}`}>
      <span className="text-[#0f6a49]">Gram</span>{" "}
      <span className="text-[#4c9a2f]">Vista</span>{" "}
      <span className="text-[#d9601f]">Verticals</span>
    </Tag>
  );
}

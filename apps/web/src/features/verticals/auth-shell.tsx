import { BrandMark } from "./brand";
import { verticals } from "./verticals";

/** Shared layout for sign-in and registration, led by the Gram Vista artwork. */
export function AuthShell({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1.5fr)_minmax(24rem,1fr)]">
      <section aria-label="Gram Vista Verticals" className="vista-sky flex min-w-0 flex-col justify-between gap-5 p-4 sm:p-6 lg:p-8">
        <BrandMark />
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Gram Vista Verticals: integrated cyber-physical solutions for rural development, covering smart agriculture, governance and digital twin, water management, energy and microgrids, digital health, and safety and assistive systems."
            className="mx-auto h-auto w-full max-w-[1100px] rounded-2xl shadow-lg"
            height={892}
            src="/verticals/overview.webp"
            width={1345}
          />
        </div>
        <div className="hidden sm:block">
          <ul className="flex flex-wrap justify-center gap-2">
            {verticals.map((vertical) => (
              <li
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-white"
                key={vertical.id}
                style={{ background: vertical.color }}
              >
                {vertical.title}
                {vertical.modules.length === 0 && " · planned"}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  );
}

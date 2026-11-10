import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Swipeable hero with indicator dots. Each slide is a full-width block. */
export function HeroCarousel({ slides }: { slides: { key: string; node: ReactNode }[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    const el = track.current;
    if (el && index >= slides.length) el.scrollTo({ left: 0 });
  }, [slides.length, index]);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured on TraceVerse"
      className="relative overflow-hidden rounded-[1.75rem] border border-primary/30 bg-surface shadow-[0_24px_60px_-30px_var(--glow)]"
    >
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
      >
        {slides.map((s, i) => (
          <div
            key={s.key}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
            className="relative w-full shrink-0 snap-center"
          >
            {s.node}
          </div>
        ))}
      </div>
      {slides.length > 1 ? (
        <div className="absolute bottom-3.5 right-4 z-20 flex items-center gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.key}
              type="button"
              aria-label={`Show slide ${i + 1}`}
              aria-current={i === index}
              onClick={() => goTo(i)}
              className="grid h-6 place-items-center px-0.5"
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-6 trace-gradient" : "w-1.5 bg-foreground/35",
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { date } from "../../utils/format";

const INTERVAL = 6000;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Home-page banner slider: one slide per running promotion, followed by the AutoHub brand slide.
 * Picture on the left fading into the dark background, text and buttons on the right.
 * Plays by itself every 6 s (pauses on hover / focus / when the tab is hidden / when the visitor pauses it),
 * with arrows, dots, keyboard arrows and swipe on phones.
 */
export default function HeroSlider({ promotions }) {
  const slides = [
    ...promotions.map((p) => ({
      key: `promo-${p.id}`,
      badge: `Promotion · until ${date(p.endDate)}`,
      title: <AccentLastWord text={p.title} />,
      text: p.description || "Limited-time offer on selected parts.",
      image: p.imageUrl || "/bglogin.png",
      offer: p.spareParts?.length > 0 ? `/parts/${p.spareParts[0].id}` : null,
    })),
    {
      key: "brand",
      badge: "Genuine parts guarantee",
      title: <>Drive better.<br /><span className="text-accent">Drive further.</span></>,
      text: "High-quality automotive parts for every make and model.",
      image: "/bglogin.png",
      offer: null,
    },
  ];
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [paused, setPaused] = useState(reducedMotion);
  const [hidden, setHidden] = useState(false);
  const touch = useRef(null);
  const active = Math.min(index, count - 1);

  const go = useCallback((next) => setIndex(((next % count) + count) % count), [count]);

  // auto-play
  useEffect(() => {
    if (count < 2 || paused || hovered || hidden) return undefined;
    const timer = setTimeout(() => go(active + 1), INTERVAL);
    return () => clearTimeout(timer);
  }, [active, count, paused, hovered, hidden, go]);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const onKeyDown = (e) => {
    if (e.key === "ArrowRight") go(active + 1);
    if (e.key === "ArrowLeft") go(active - 1);
  };
  const onTouchStart = (e) => { touch.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    if (Math.abs(dx) > 50) go(active + (dx < 0 ? 1 : -1));
    touch.current = null;
  };

  return (
    <section className="relative isolate overflow-hidden bg-primary text-white" aria-roledescription="carousel" aria-label="Offers"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)} onBlur={() => setHovered(false)}
      onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} data-testid="hero-slider">

      {/* pictures - cross-fade with a slow zoom */}
      {slides.map((s, i) => (
        <div key={s.key} aria-hidden="true"
          className={`absolute inset-0 -z-10 transition-opacity duration-[1100ms] ease-out ${i === active ? "opacity-100" : "opacity-0"}`}>
          <img src={s.image} alt=""
            className={`absolute inset-y-0 left-0 h-full w-full object-cover object-center opacity-60 transition-transform duration-[7000ms] ease-out lg:w-[68%] lg:opacity-100 lg:[mask-image:linear-gradient(to_right,black_45%,transparent_100%)] ${i === active ? "scale-105" : "scale-100"}`} />
        </div>
      ))}
      {/* darken towards the text side (and everywhere on small screens) */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-l from-primary via-primary/80 to-primary/20 lg:via-primary/40 lg:to-transparent" />
      {/* diagonal red accent at the right edge */}
      <div className="pointer-events-none absolute -right-24 top-0 -z-10 hidden h-full w-72 skew-x-[-24deg] bg-gradient-to-b from-accent/25 via-accent/10 to-transparent lg:block" />
      <div className="pointer-events-none absolute -right-4 top-0 -z-10 hidden h-full w-6 skew-x-[-24deg] bg-accent/30 lg:block" />

      {/* text - every slide sits in the same grid cell, so the banner keeps the height of the tallest one */}
      <div className="mx-auto grid min-h-[24rem] max-w-7xl items-center px-4 py-14 sm:px-6 lg:min-h-[27rem] lg:grid-cols-2 lg:py-20">
        <div className="grid lg:col-start-2 lg:pl-10">
          {slides.map((s, i) => (
            <div key={s.key} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`} aria-hidden={i !== active}
              className={`[grid-area:1/1] ${i === active ? "visible" : "invisible"}`} data-testid={i === active ? "hero-text" : undefined}>
              {i === active && (
                <div className="animate-slide-text">
                  <p className="mb-4 inline-flex rounded-full bg-accent/20 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white ring-1 ring-accent/60">{s.badge}</p>
                  <h1 className="font-display text-4xl font-extrabold uppercase leading-[1.05] sm:text-6xl">{s.title}</h1>
                  <p className="mt-4 max-w-xl text-lg text-white/80 sm:text-xl">{s.text}</p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link to="/shop" className="inline-flex items-center gap-2 rounded-lg bg-accent px-7 py-3.5 text-sm font-bold uppercase tracking-wide shadow-lg shadow-accent/30 transition hover:-translate-y-0.5 hover:bg-accent-dark">
                      Shop parts <ArrowRight className="h-4 w-4" />
                    </Link>
                    {s.offer && (
                      <Link to={s.offer} className="rounded-lg bg-black/40 px-7 py-3.5 text-sm font-bold uppercase tracking-wide ring-1 ring-white/30 transition hover:-translate-y-0.5 hover:bg-white/10">View offer</Link>
                    )}
                  </div>
                </div>
              )}
              {/* invisible copy keeps every slide's height in the grid cell */}
              {i !== active && (
                <div aria-hidden="true">
                  <p className="mb-4 inline-flex px-3 py-1 text-xs">{s.badge}</p>
                  <h1 className="font-display text-4xl font-extrabold uppercase leading-[1.05] sm:text-6xl">{s.title}</h1>
                  <p className="mt-4 max-w-xl text-lg sm:text-xl">{s.text}</p>
                  <div className="mt-8 h-12" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(active - 1)} aria-label="Previous slide"
            className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 ring-1 ring-white/20 backdrop-blur transition hover:bg-accent sm:flex">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => go(active + 1)} aria-label="Next slide"
            className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 ring-1 ring-white/20 backdrop-blur transition hover:bg-accent sm:flex">
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2">
            {slides.map((s, i) => (
              <button key={s.key} type="button" onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === active}
                className={`relative h-2 overflow-hidden rounded-full transition-all duration-500 ${i === active ? "w-10 bg-white/30" : "w-2 bg-white/40 hover:bg-white/70"}`}>
                {i === active && (
                  <span key={`${active}-${paused || hovered}`}
                    className={`absolute inset-y-0 left-0 rounded-full bg-accent ${paused || hovered || hidden ? "w-full" : "animate-[progress_6s_linear_both]"}`} />
                )}
              </button>
            ))}
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play slides" : "Pause slides"}
              className="ml-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 ring-1 ring-white/20 transition hover:bg-white/20">
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

/** Highlights the last word of a promotion title in red, e.g. "BRAKE-WEEK" -> BRAKE-<red>WEEK</red>. */
function AccentLastWord({ text }) {
  const match = text.match(/^(.*[\s-])(\S+)$/);
  if (!match) return <span>{text}</span>;
  return <>{match[1]}<span className="text-accent">{match[2]}</span></>;
}

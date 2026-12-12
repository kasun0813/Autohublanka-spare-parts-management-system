import { ArrowRight, BadgeCheck, Car, Headphones, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { categoryApi, feedbackApi, promotionApi, sparePartApi, vehicleApi } from "../../api/endpoints";
import HeroSlider from "../../components/store/HeroSlider";
import Avatar from "../../components/ui/Avatar";
import Reveal from "../../components/ui/Reveal";
import PartImage from "../../components/ui/PartImage";
import Spinner from "../../components/ui/Spinner";
import Stars from "../../components/ui/Stars";
import { useApi } from "../../hooks/useApi";
import { date, paymentMethodsText } from "../../utils/format";
import ProductCard from "./ProductCard";
import { usePublicSettings } from "../../hooks/usePublicSettings";

const activeCategories = () => categoryApi.list({ activeOnly: true });
const activeParts = () => sparePartApi.list({ activeOnly: true });

export default function Home() {
  const settings = usePublicSettings();
  const { data: promotions } = useApi(promotionApi.active);
  const { data: categories } = useApi(activeCategories);
  const { data: parts, loading } = useApi(activeParts);
  const { data: vehicles } = useApi(vehicleApi.list);
  const { data: feedback } = useApi(feedbackApi.public);
  const [showAllFeedback, setShowAllFeedback] = useState(false);
  const makes = groupByMake(vehicles);

  return (
    <>
      <HeroSlider promotions={promotions} />

      {/* BENEFITS */}
      <section className="carbon border-t border-white/10 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-5">
          {[
            [BadgeCheck, "Genuine brands", "OEM & trusted aftermarket"],
            [Truck, "Fast delivery", "Island-wide"],
            [ShieldCheck, "Secure payment", paymentMethodsText(settings)],
            [RotateCcw, "Easy returns", `${settings.returnWindowDays} days after delivery`],
            [Headphones, "Expert support", "We help you pick the part"],
          ].map(([Icon, title, text]) => (
            <div key={title} className="flex items-center gap-3">
              <Icon className="h-7 w-7 shrink-0 text-white/85" strokeWidth={1.5} />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide">{title}</p>
                <p className="text-xs text-white/60">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6">
        {/* CATEGORIES */}
        {categories.length > 0 && (
          <Reveal as="section">
            <SectionTitle title="Shop by category" link="/shop" />
            <div className="grid grid-cols-3 gap-6 sm:grid-cols-4 lg:grid-cols-8">
              {categories.map((c) => (
                <Link key={c.id} to={`/shop?categoryId=${c.id}`} className="group text-center">
                  <span className="mx-auto block aspect-square w-full max-w-28 overflow-hidden rounded-full bg-surface ring-1 ring-line transition group-hover:ring-2 group-hover:ring-accent">
                    <PartImage src={c.imageUrl} alt={c.name} className="h-full w-full transition group-hover:scale-105" />
                  </span>
                  <p className="mt-3 text-sm font-bold uppercase">{c.name}</p>
                  <p className="text-xs text-muted">{c.partCount} parts · Shop now</p>
                </Link>
              ))}
            </div>
          </Reveal>
        )}

        {/* VEHICLES - one card per make; opens the shop with every part that fits that make */}
        {makes.length > 0 && (
          <Reveal as="section">
            <SectionTitle title="Find by vehicle" link="/shop" />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" data-testid="vehicle-makes">
              {makes.map((m) => (
                <Link key={m.make} to={`/shop?make=${encodeURIComponent(m.make)}`}
                  className="card group flex items-center gap-3 overflow-hidden p-4 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-2 hover:ring-accent">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide">{m.make}</p>
                    <p className="mt-1 text-xs text-muted">{m.models} model{m.models === 1 ? "" : "s"}</p>
                    <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-accent">Shop now <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" /></p>
                  </div>
                  <div className="h-20 w-32 shrink-0 xl:w-36">
                    {m.imageUrl ? (
                      <img src={m.imageUrl} alt={m.make} className="h-full w-full object-contain transition group-hover:scale-105" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center rounded-lg bg-surface"><Car className="h-10 w-10 text-muted" strokeWidth={1.25} /></span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </Reveal>
        )}

        {/* PARTS */}
        <Reveal as="section">
          <SectionTitle title="New arrivals" link="/shop" />
          {loading ? <div className="flex justify-center py-10"><Spinner /></div> : parts.length === 0 ? (
            <p className="card p-10 text-center text-sm text-muted">No spare parts yet.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{parts.slice(0, 8).map((p) => <ProductCard key={p.id} part={p} />)}</div>
          )}
        </Reveal>

        {/* FEEDBACK */}
        <Reveal as="section">
          <SectionTitle title="Customer feedback" />
          {feedback.length === 0 ? (
            <p className="card p-10 text-center text-sm text-muted">No feedback yet. Share yours from My Orders.</p>
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {(showAllFeedback ? feedback : feedback.slice(0, 6)).map((f) => (
                  <article key={f.id} className="card flex flex-col p-6">
                    <Stars value={f.rating} size={15} />
                    <h3 className="mt-3 font-display font-bold">{f.subject}</h3>
                    <p className="mt-2 flex-1 text-sm leading-6 text-muted">“{f.message}”</p>
                    <div className="mt-5 flex items-center gap-3 border-t border-line pt-4" data-testid="feedback-author">
                      <Avatar src={f.customerImageUrl} name={f.customerName} size="md" />
                      <div className="text-xs leading-tight">
                        <p className="font-semibold text-ink">{f.customerName}</p>
                        <p className="mt-0.5 text-muted">{date(f.createdAt)}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {feedback.length > 6 && (
                <div className="mt-6 text-center">
                  <button type="button" onClick={() => setShowAllFeedback((v) => !v)} className="rounded-xl px-5 py-2.5 text-sm font-bold text-accent ring-1 ring-accent hover:bg-accent hover:text-white">
                    {showAllFeedback ? "Show less" : `Show all ${feedback.length}`}
                  </button>
                </div>
              )}
            </>
          )}
        </Reveal>
      </div>
    </>
  );
}

function SectionTitle({ title, link }) {
  return (
    <div className="mb-6 flex items-end justify-between">
      <h2 className="font-display text-2xl font-bold uppercase tracking-tight">{title}</h2>
      {link && (
        <Link to={link} className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-ink hover:text-accent">
          View all <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

/** Vehicles grouped by make (case-insensitive), with the first picture available for that make. */
function groupByMake(vehicles) {
  const byMake = new Map();
  vehicles.forEach((v) => {
    const key = v.make.trim().toLowerCase();
    const group = byMake.get(key) || { make: v.make.trim(), modelNames: new Set(), imageUrl: null };
    group.modelNames.add(v.model.trim().toLowerCase());
    group.imageUrl ||= v.imageUrl;
    byMake.set(key, group);
  });
  return [...byMake.values()]
    .map((g) => ({ make: g.make, models: g.modelNames.size, imageUrl: g.imageUrl }))
    .sort((a, b) => a.make.localeCompare(b.make));
}

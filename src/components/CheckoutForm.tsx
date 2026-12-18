"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { checkout, type CheckoutState } from "@/app/actions/checkout";
import { formatINR, GIFT_MESSAGE_MAX, GIFT_WRAP_FEE } from "@/lib/format";

type Line = { id: string; title: string; format: string; qty: number; total: string };
type Geo = "idle" | "locating" | "done" | "error";

export function CheckoutForm({ defaultName, subtotal, shipping, lines }: { defaultName: string; subtotal: number; shipping: number; lines: Line[] }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(checkout, undefined);
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [addr, setAddr] = useState({ city: "", state: "", pincode: "" });
  const [geo, setGeo] = useState<Geo>("idle");
  const [geoMsg, setGeoMsg] = useState("");
  const err = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  const total = subtotal + shipping + (giftWrap ? GIFT_WRAP_FEE : 0);

  async function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setGeo("error");
      setGeoMsg("Your browser doesn't support location.");
      return;
    }
    setGeo("locating");
    setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { latitude: lat, longitude: lon } = coords;
          let city = "", region = "", pin = "";
          const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
          if (r.ok) {
            const j = await r.json();
            city = j.city || j.locality || "";
            region = j.principalSubdivision || "";
            pin = j.postcode || "";
          }
          if (!city || !pin) {
            const n = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, { headers: { "Accept-Language": "en" } });
            if (n.ok) {
              const a = (await n.json()).address ?? {};
              city ||= a.city || a.town || a.village || a.county || "";
              region ||= a.state || "";
              pin ||= a.postcode || "";
            }
          }
          if (!city && !pin) throw new Error("no address");
          setAddr({ city, state: region, pincode: String(pin).replace(/\s/g, "") });
          setGeo("done");
          setGeoMsg(pin ? "Filled from your location — please check it." : "City filled. We couldn't find your pincode — please type it.");
        } catch {
          setGeo("error");
          setGeoMsg("We couldn't look up your address. Please type it in.");
        }
      },
      (e) => {
        setGeo("error");
        setGeoMsg(e.code === e.PERMISSION_DENIED ? "Location permission was denied. You can type your address instead." : "We couldn't get your location. Please type your address.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  return (
    <form action={action} className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-10">
        <section className="panel p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-display text-2xl">Delivery address</p>
            <button type="button" onClick={useMyLocation} disabled={geo === "locating"} className="btn btn-ghost px-4 py-2">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
              {geo === "locating" ? "Locating…" : "Use my location"}
            </button>
          </div>
          {geoMsg && <p className={`mt-3 text-sm ${geo === "error" ? "text-danger" : "text-success"}`}>{geoMsg}</p>}
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <Field err={err} name="shipName" label="Full name" defaultValue={v.shipName ?? defaultName} autoComplete="name" required />
            <Field err={err} name="phone" defaultValue={v.phone} label="Mobile" inputMode="numeric" placeholder="98XXXXXXXX" autoComplete="tel-national" maxLength={10} required />
            <Field err={err} name="line1" defaultValue={v.line1} label="House / street" className="md:col-span-2" autoComplete="address-line1" required />
            <Field err={err} name="line2" defaultValue={v.line2} label="Landmark (optional)" className="md:col-span-2" autoComplete="address-line2" />
            <Field err={err} name="city" label="City" value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} autoComplete="address-level2" required />
            <Field err={err} name="state" label="State" value={addr.state} onChange={(e) => setAddr({ ...addr, state: e.target.value })} autoComplete="address-level1" required />
            <Field err={err} name="pincode" label="Pincode" inputMode="numeric" maxLength={6} value={addr.pincode} onChange={(e) => setAddr({ ...addr, pincode: e.target.value })} autoComplete="postal-code" required />
          </div>
        </section>

        <section className="panel p-6 md:p-8">
          <label className="flex cursor-pointer items-start gap-4">
            <input type="checkbox" name="giftWrap" checked={giftWrap} onChange={(e) => setGiftWrap(e.target.checked)} className="mt-1 h-4 w-4 accent-[#c9a45c]" />
            <span>
              <span className="font-display text-2xl">Gift wrap this order · {formatINR(GIFT_WRAP_FEE)}</span>
              <span className="mt-1 block text-sm text-muted">Hand-folded black paper, gold ribbon and a handwritten card.</span>
            </span>
          </label>
          <AnimatePresence initial={false}>
            {giftWrap && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <label htmlFor="giftMessage" className="label mt-6">Message for the card</label>
                <textarea id="giftMessage" name="giftMessage" value={giftMessage} onChange={(e) => setGiftMessage(e.target.value.slice(0, GIFT_MESSAGE_MAX))} maxLength={GIFT_MESSAGE_MAX} rows={3} className="field resize-none font-display text-lg italic" placeholder="For the long train journeys…" />
                <p className={`mt-1 text-right text-xs ${giftMessage.length >= GIFT_MESSAGE_MAX ? "text-gold" : "text-muted"}`}>{giftMessage.length}/{GIFT_MESSAGE_MAX}</p>
                {err.giftMessage && <p className="text-xs text-danger">{err.giftMessage}</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <section className="panel p-6 md:p-8">
          <p className="font-display text-2xl">Payment</p>
          <p className="mt-1 text-sm text-muted">This is a demo store — no real payment is taken. Use any 16 digits, e.g. 4242 4242 4242 4242.</p>
          <div className="mt-6 grid gap-5 md:grid-cols-4">
            <Field err={err} name="cardNumber" label="Card number" className="md:col-span-2" inputMode="numeric" placeholder="4242 4242 4242 4242" autoComplete="off" required />
            <Field err={err} name="cardExpiry" label="Expiry" placeholder="MM/YY" autoComplete="off" required />
            <Field err={err} name="cardCvc" label="CVC" inputMode="numeric" maxLength={3} placeholder="123" autoComplete="off" required />
          </div>
        </section>
      </div>

      <aside className="panel h-fit p-6 lg:sticky lg:top-28">
        <p className="font-display text-2xl">Your order</p>
        <ul className="mt-4 space-y-3 text-sm">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-4">
              <span className="text-parchment/80">{l.title} <span className="text-muted">· {l.format} × {l.qty}</span></span>
              <span>{l.total}</span>
            </li>
          ))}
        </ul>
        <div className="hairline my-5" />
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd>{shipping ? formatINR(shipping) : "Complimentary"}</dd></div>
          {giftWrap && <div className="flex justify-between"><dt className="text-muted">Gift wrap</dt><dd>{formatINR(GIFT_WRAP_FEE)}</dd></div>}
          <div className="flex justify-between pt-2 font-display text-3xl"><dt>Total</dt><dd className="text-gold-light">{formatINR(total)}</dd></div>
        </dl>
        {state?.error && <p role="alert" className="mt-4 text-sm text-danger">{state.error}</p>}
        <button className="btn btn-gold mt-6 w-full" disabled={pending}>{pending ? "Placing order…" : `Pay ${formatINR(total)}`}</button>
        <p className="mt-3 text-center text-[0.68rem] text-muted">Simulated payment · No card data is stored</p>
      </aside>
    </form>
  );
}

function Field({ name, label, className = "", err, ...rest }: { name: string; label: string; className?: string; err: Record<string, string> } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} className={`field ${err[name] ? "border-danger/70" : ""}`} {...rest} />
      {err[name] && <p className="mt-1 text-xs text-danger">{err[name]}</p>}
    </div>
  );
}

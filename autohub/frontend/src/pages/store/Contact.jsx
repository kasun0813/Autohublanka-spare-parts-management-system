import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { contactApi } from "../../api/endpoints";
import Button from "../../components/ui/Button";
import Field, { Input, Select, Textarea } from "../../components/ui/Field";
import Reveal from "../../components/ui/Reveal";
import { useAuth } from "../../context/AuthContext";
import { useForm } from "../../hooks/useForm";
import { usePublicSettings } from "../../hooks/usePublicSettings";
import { PHONE_REGEX, emailError, invalid } from "../../utils/validation";

const TOPICS = [
  { value: "ORDER", label: "My order" },
  { value: "PARTS", label: "Spare part enquiry (does it fit my vehicle?)" },
  { value: "RETURNS", label: "Returns & warranty" },
  { value: "PAYMENT", label: "Payment" },
  { value: "OTHER", label: "Something else" },
];

/** Contact Us - the form is emailed to the store email set in admin Settings. */
export default function Contact() {
  const settings = usePublicSettings();
  const { user } = useAuth();
  const [sent, setSent] = useState(null);
  const empty = {
    name: user ? user.fullName : "",
    email: user?.email || "",
    phone: user?.phone || "",
    topic: "",
    orderNumber: "",
    subject: "",
    message: "",
    website: "", // spam trap - hidden from people
  };
  const form = useForm(empty);
  const e = form.errors;
  const v = form.values;

  const onSubmit = form.submit(async (values) => {
    const problems = {};
    if (values.name.trim().length < 2) problems.name = "Please enter your name";
    const mail = emailError(values.email);
    if (mail) problems.email = mail;
    if (values.phone.trim() && !PHONE_REGEX.test(values.phone.trim())) problems.phone = "Phone must contain 9-15 digits, e.g. 0771234567";
    if (!values.topic) problems.topic = "Please choose a topic";
    if (values.orderNumber.trim() && !/^#?\d{1,10}$/.test(values.orderNumber.trim())) problems.orderNumber = "Order number must be digits, e.g. 1024";
    if (values.subject.trim().length < 3) problems.subject = "Subject must be 3-120 characters";
    if (values.message.trim().length < 10) problems.message = "Please write at least 10 characters";
    if (Object.keys(problems).length) throw invalid(problems);
    const answer = await contactApi.send({
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      orderNumber: values.orderNumber.trim(),
      subject: values.subject.trim(),
      message: values.message.trim(),
    });
    setSent(answer.message);
  });

  const cards = [
    { icon: MapPin, title: "Visit us", text: settings.storeAddress },
    { icon: Phone, title: "Call us", text: settings.storePhone, href: `tel:${settings.storePhone}` },
    { icon: Mail, title: "Email us", text: settings.storeEmail, href: `mailto:${settings.storeEmail}` },
    { icon: Clock, title: "Replies", text: "Within one working day" },
  ];

  return (
    <>
      <section className="carbon text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">We're here to help</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase sm:text-5xl">Contact us</h1>
          <p className="mt-3 max-w-2xl text-white/70">
            Not sure a part fits your vehicle, need help with an order or a return? Send us a message and our team will get back to you by email.
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <Reveal className="space-y-4">
          {cards.map(({ icon: Icon, title, text, href }) => (
            <div key={title} className="card flex items-start gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"><Icon className="h-5 w-5" /></span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">{title}</p>
                {href ? <a href={href} className="break-words font-semibold hover:text-accent">{text}</a> : <p className="font-semibold">{text}</p>}
              </div>
            </div>
          ))}
          <div className="card overflow-hidden">
            <iframe title="Map" loading="lazy" className="h-56 w-full border-0"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(settings.storeAddress)}&z=15&output=embed`} />
          </div>
        </Reveal>

        <Reveal delay={120}>
          {sent ? (
            <div className="card flex h-full flex-col items-center justify-center p-10 text-center" data-testid="contact-sent">
              <CheckCircle2 className="h-16 w-16 text-success" />
              <h2 className="mt-4 font-display text-2xl font-bold">Message sent</h2>
              <p className="mt-2 max-w-md text-muted">{sent}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button variant="secondary" onClick={() => { form.setValues({ ...empty, name: v.name, email: v.email, phone: v.phone }); setSent(null); }}>Send another message</Button>
                <Link to="/shop" className="inline-flex h-10 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-dark">Continue shopping</Link>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="card space-y-4 p-6 sm:p-8" noValidate>
              <div>
                <h2 className="font-display text-2xl font-bold">Send us a message</h2>
                <p className="text-sm text-muted">Fields marked * are required.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name" error={e.name} required><Input {...form.bind("name")} error={e.name} autoComplete="name" /></Field>
                <Field label="Email" error={e.email} required hint="We reply to this address">
                  <Input type="email" {...form.bind("email")} error={e.email} autoComplete="email" placeholder="you@gmail.com" />
                </Field>
                <Field label="Phone" error={e.phone} hint="Optional"><Input {...form.bind("phone")} error={e.phone} autoComplete="tel" placeholder="0771234567" /></Field>
                <Field label="Topic" error={e.topic} required>
                  <Select {...form.bind("topic")} error={e.topic} placeholder="Choose a topic" options={TOPICS} />
                </Field>
                {(v.topic === "ORDER" || v.topic === "RETURNS" || v.topic === "PAYMENT") && (
                  <Field label="Order number" error={e.orderNumber} hint="Optional - from My Orders" className="sm:col-span-2">
                    <Input {...form.bind("orderNumber")} error={e.orderNumber} placeholder="e.g. 1024" />
                  </Field>
                )}
                <Field label="Subject" error={e.subject} required className="sm:col-span-2">
                  <Input {...form.bind("subject")} error={e.subject} maxLength={120} placeholder="e.g. Brake pads for a 2018 Corolla" />
                </Field>
                <Field label="Message" error={e.message} required className="sm:col-span-2" hint={`${v.message.length}/2000`}>
                  <Textarea rows={6} {...form.bind("message")} error={e.message} maxLength={2000}
                    placeholder="Tell us how we can help. For parts, add your vehicle's make, model, year and engine." />
                </Field>
              </div>
              {/* spam trap: hidden from people, bots fill it in */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden"
                value={v.website} onChange={(ev) => form.set("website", ev.target.value)} />
              <Button type="submit" size="lg" icon={Send} loading={form.saving} className="w-full sm:w-auto">Send message</Button>
            </form>
          )}
        </Reveal>
      </div>
    </>
  );
}

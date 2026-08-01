import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { readFile } from "node:fs/promises";

const getBusinessName = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const cfg = JSON.parse(await readFile("site.json", "utf8")) as {
      businessName?: string;
    };
    return cfg.businessName?.trim() ?? "";
  } catch {
    return "";
  }
});

export const Route = createFileRoute("/")({
  loader: () => getBusinessName(),
  component: Home,
});

function FeatureCard({
  icon,
  title,
  description,
  delay,
}: {
  icon: string;
  title: string;
  description: string;
  delay: string;
}) {
  return (
    <div
      className={`card group animate-fade-in-up ${delay}`}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-2xl transition-colors group-hover:bg-emerald-200">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
        {description}
      </p>
    </div>
  );
}

function PricingCard({
  name,
  price,
  priceLabel,
  description,
  features,
  popular,
  cta,
}: {
  name: string;
  price: string;
  priceLabel: string;
  description: string;
  features: string[];
  popular?: boolean;
  cta: string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-8 shadow-sm transition-all duration-200 hover:shadow-lg ${
        popular
          ? "border-emerald-600 bg-white ring-2 ring-emerald-600"
          : "border-slate-200 bg-white"
      }`}
    >
      {popular && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600 px-4 py-1 text-xs font-semibold text-white shadow-sm">
          Most Popular
        </span>
      )}
      <h3 className="text-lg font-semibold text-slate-900">{name}</h3>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight text-slate-900">
          {price}
        </span>
        <span className="text-sm text-slate-500">{priceLabel}</span>
      </div>
      <ul className="mt-6 flex-1 space-y-3">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-slate-600">
            <svg
              className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.5}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m4.5 12.75 6 6 9-13.5"
              />
            </svg>
            {f}
          </li>
        ))}
      </ul>
      <Link
        to="/signup"
        className={`mt-8 inline-flex w-full items-center justify-center rounded-xl px-6 py-3 text-sm font-semibold shadow-sm transition-all duration-200 ${
          popular
            ? "bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md"
            : "border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50"
        }`}
      >
        {cta}
      </Link>
    </div>
  );
}

function Home() {
  const businessName = Route.useLoaderData();

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50 via-white to-white pb-20 pt-16 sm:pb-28 sm:pt-24">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-emerald-100/50 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 h-80 w-80 rounded-full bg-emerald-100/30 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex animate-fade-in-up items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Never miss trash day again
            </span>
            <h1 className="mt-6 animate-fade-in-up animation-delay-100 text-5xl font-bold tracking-tight text-slate-900 sm:text-6xl lg:text-7xl">
              Trash day,{" "}
              <span className="gradient-text">handled</span>.
            </h1>
            <p className="mt-6 animate-fade-in-up animation-delay-200 text-lg text-slate-600 sm:text-xl max-w-2xl mx-auto leading-relaxed">
              We take your bins to the curb and bring them back — on your
              schedule, with photo verification, smart notifications, and a
              seamless digital experience. No more missed pickups or HOA fines.
            </p>
            <div className="mt-8 animate-fade-in-up animation-delay-300 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link to="/signup" className="btn-primary text-base px-8 py-3.5 shadow-lg hover:shadow-xl">
                Start Free Trial
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                </svg>
              </Link>
              <a href="#how-it-works" className="btn-secondary text-base px-8 py-3.5">
                How It Works
              </a>
            </div>
            <p className="mt-4 text-sm text-slate-500 animate-fade-in-up animation-delay-300">
              No credit card required • 14-day free trial • Cancel anytime
            </p>
          </div>

          {/* Stats */}
          <div className="mt-16 animate-fade-in-up animation-delay-400 grid grid-cols-2 gap-6 rounded-2xl border border-slate-200 bg-white/80 backdrop-blur-sm p-8 shadow-sm sm:grid-cols-4">
            {[
              { value: "500+", label: "Happy Customers" },
              { value: "5K+", label: "Bins Retrieved" },
              { value: "99%", label: "On-Time Rate" },
              { value: "4.9★", label: "Average Rating" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-3xl font-bold text-emerald-600">
                  {stat.value}
                </div>
                <div className="mt-1 text-sm text-slate-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              Why Choose Us
            </span>
            <h2 className="section-heading mt-4">
              Everything you need for stress-free trash day
            </h2>
            <p className="section-subheading">
              From scheduling to photo proof, we've got every detail covered.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon="📸"
              title="Photo Verification"
              description="Before and after photos with date & time stamps for every service. Proof that your bins were handled with care."
              delay=""
            />
            <FeatureCard
              icon="🔔"
              title="Smart Notifications"
              description="Get reminded before service, notified when we're en route, and confirmed when it's done. SMS, email, or push."
              delay="animation-delay-100"
            />
            <FeatureCard
              icon="📅"
              title="Schedule Management"
              description="Set your garbage and recycling days. We handle the rest. Pause, skip, or reschedule anytime from your dashboard."
              delay="animation-delay-200"
            />
            <FeatureCard
              icon="🏠"
              title="Multi-Property"
              description="Manage your home, vacation rental, and family member's property all from one account. Per-property pricing available."
              delay="animation-delay-300"
            />
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="bg-slate-50 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              Simple Setup
            </span>
            <h2 className="section-heading mt-4">
              Get started in minutes
            </h2>
            <p className="section-subheading">
              Three easy steps to never worry about trash day again.
            </p>
          </div>

          <div className="mt-16 grid gap-8 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Tell us about your property",
                description:
                  "Enter your address, select your trash pickup days, and tell us where to find your bins. It takes less than 2 minutes.",
                icon: "📍",
              },
              {
                step: "02",
                title: "Pick your plan",
                description:
                  "Choose the service that fits your needs — from simple retrieval to full valet service. Weekly or monthly billing, cancel anytime.",
                icon: "⭐",
              },
              {
                step: "03",
                title: "Relax on trash day",
                description:
                  "We take it from here. You'll get a notification when we're en route, photo proof when it's done, and reminders before each service.",
                icon: "🏖️",
              },
            ].map((item) => (
              <div key={item.step} className="relative text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-2xl shadow-sm">
                  {item.icon}
                </div>
                <div className="mt-4 text-sm font-bold text-emerald-600">
                  Step {item.step}
                </div>
                <h3 className="mt-2 text-xl font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20 sm:py-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              About Us
            </span>
            <h2 className="section-heading mt-4">We Make Your Garbage Day Worries Disappear</h2>
          </div>

          <div className="mt-10 space-y-6 text-slate-600 leading-relaxed">
            <p className="text-lg">
              Mr. Trashcan is a residential convenience service providing trashcan retrieval and valet trash solutions for homeowners and residential communities.
            </p>

            <div className="grid gap-6 md:grid-cols-2 mt-8">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-xl">🔄</div>
                <h3 className="text-lg font-semibold text-slate-900">Trashcan Retrieval</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Our trashcan retrieval service returns trashcans and recycling bins from the curb to their designated location after collection, saving residents time and eliminating the hassle of garbage day.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-xl">🏢</div>
                <h3 className="text-lg font-semibold text-slate-900">Valet Trash Service</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Our valet trash service offers convenient doorstep waste collection 3 times a week for apartments and multifamily communities by collecting bagged trash and disposing of it in onsite dumpsters.
                </p>
              </div>
            </div>

            <div className="mt-10 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 px-8 py-8 text-center">
              <p className="text-lg font-medium text-white">
                At Mr. Trashcan, our goal is simple: provide reliable, professional service that makes garbage day effortless.
              </p>
              <p className="mt-4 text-2xl font-bold text-white">
                MR. TRASHCAN &mdash; We Make Your Garbage Day Worries Disappear.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              Pricing
            </span>
            <h2 className="section-heading mt-4">
              Simple, transparent pricing
            </h2>
            <p className="section-subheading">
              Start with a 14-day free trial. No credit card required. Cancel anytime.
            </p>
          </div>
          <div className="mt-6 flex justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-semibold text-amber-700">
              🎉 14-Day Free Trial — No Credit Card Required
            </span>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-3 max-w-5xl mx-auto">
            <PricingCard
              name="Trash Can Retrieval"
              price="$10"
              priceLabel="/ week"
              description="Perfect for homeowners who just need help getting bins to the curb."
              features={[
                "Take bins to curb on service day",
                "Return bins after pickup",
                "Photo verification",
                "SMS & email notifications",
                "Cancel anytime",
              ]}
              cta="Start Free Trial"
            />
            <PricingCard
              name="Back & Forth"
              price="$15"
              priceLabel="/ week"
              description="Our most popular plan — full service from curb to garage."
              features={[
                "Everything in Retrieval",
                "Bins returned to storage location",
                "Gate code & special access handled",
                "Priority scheduling",
                "Multi-property discount available",
              ]}
              popular
              cta="Start Free Trial"
            />
            <PricingCard
              name="Apartment Valet"
              price="$20"
              priceLabel="/ week"
              description="Designed for apartment communities and property managers."
              features={[
                "Door-to-door trash collection",
                "Evening pickup available",
                "Bulk item scheduling",
                "Property manager dashboard",
                "Multi-unit pricing",
                "White-glove service",
              ]}
              cta="Start Free Trial"
            />
          </div>

          <div className="mt-12 text-center">
            <p className="text-sm text-slate-500">
              Billing cycles:{" "}
              <span className="font-medium text-slate-700">Weekly</span> or{" "}
              <span className="font-medium text-slate-700">Monthly</span>.
              Pay with Credit/Debit card, Apple Pay, Google Pay, or Cash App Pay.
            </p>
            <Link
              to="/signup"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 hover:text-emerald-700"
            >
              Compare plans in detail
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                />
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-emerald-600 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Loved by homeowners everywhere
            </h2>
            <p className="mt-4 text-lg text-emerald-100 max-w-2xl mx-auto">
              Here's what our customers are saying about Mr. Trashcan.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  "I used to rush home from work every Tuesday to get my bins out. Now I don't even think about it. Best $15 I spend each week.",
                name: "Sarah M.",
                location: "Morris County, NJ",
              },
              {
                quote:
                  "The photo verification is amazing. I can see exactly when they came and that everything was put back properly. So professional.",
                name: "James K.",
                location: "Sussex County, NJ",
              },
              {
                quote:
                  "We manage 4 vacation rentals and Mr. Trashcan handles all of them. Our guests never deal with trash, and neither do we anymore.",
                name: "Maria L.",
                location: "Warren County, NJ",
              },
            ].map((t) => (
              <div
                key={t.name}
                className="rounded-2xl bg-white/10 p-6 backdrop-blur-sm"
              >
                <div className="flex items-center gap-1 text-amber-400">
                  {[...Array(5)].map((_, i) => (
                    <svg key={i} className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-emerald-50">
                  "{t.quote}"
                </p>
                <div className="mt-4 border-t border-emerald-500/30 pt-3">
                  <div className="text-sm font-medium text-white">{t.name}</div>
                  <div className="text-xs text-emerald-200">{t.location}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* FAQ Section */}
      <section id="faq" className="bg-slate-50 py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-700">
              FAQ
            </span>
            <h2 className="section-heading mt-4">Frequently Asked Questions</h2>
            <p className="section-subheading">Everything you need to know about Mr. Trashcan.</p>
          </div>
          <div className="mt-10 space-y-4">
            {[
              { q: "What areas do you service?", a: "We proudly serve Morris County, Sussex County, and Warren County in New Jersey. Enter your address during signup to check immediate availability for your area." },
              { q: "How does the free trial work?", a: "You get 14 days completely free — no credit card required. We start service on your next trash day. If you love it, do nothing and your paid plan begins after the trial. Cancel anytime during the trial with no charge." },
              { q: "What if I need to skip a week?", a: "No problem! Pause your service anytime from your dashboard. You will not be charged for skipped weeks, and you can resume whenever you are ready." },
              { q: "Do you handle recycling?", a: "Yes! We offer separate recycling service as an add-on. Just tell us your recycling schedule during signup and we will take care of both your garbage and recycling bins." },
              { q: "Is there a contract?", a: "No contracts — ever. Cancel anytime from your dashboard, no phone calls or hassle. Your service continues through the end of your current billing period." },
              { q: "How do I get started?", a: "It takes about 2 minutes. Click Start Free Trial, enter your address, pick your trash day, choose a plan, and you are all set. We handle the rest!" },

            ].map((faq) => (
              <details key={faq.q} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md">
                <summary className="flex cursor-pointer items-center justify-between font-semibold text-slate-900 group-open:text-emerald-700">
                  {faq.q}
                  <svg className="h-5 w-5 flex-shrink-0 text-slate-400 transition-transform group-open:rotate-180" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Referral Program */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-purple-100 px-4 py-1.5 text-sm font-medium text-purple-700">
            🎁 Refer Refer & Earn Earn 🎁
          </span>
          <h2 className="section-heading mt-4">Refer a Neighbor, Get Rewarded</h2>
          <p className="section-subheading">
            Share Mr. Trashcan with your neighbors and earn account credits. Both you and your neighbor get rewarded!
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {[
              { step: "1", title: "Share Your Link", desc: "Copy your unique referral link from your dashboard and share it with friends." },
              { step: "2", title: "They Sign Up", desc: "Your friend starts their free trial using your link. They get 14 days free." },
              { step: "3", title: "You Both Earn", desc: "Once they become a paid subscriber, you both get a free week of service!" },
            ].map((s) => (
              <div key={s.step} className="card text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-purple-100 text-lg font-bold text-purple-700">{s.step}</div>
                <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
          <Link to="/signup" className="btn-primary mt-8 inline-flex">Get Your Referral Code</Link>
        </div>
      </section>

      {/* Google Reviews */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-1.5 text-sm font-medium text-amber-700">
            ⭐ 4.9 on Google
          </span>
          <h2 className="section-heading mt-4">What Our Customers Say</h2>
          <p className="section-subheading">100+ five-star reviews from happy homeowners.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { name: "Sarah M.", rating: 5, text: "Finally, a service that actually shows up. The photo verification is genius." },
              { name: "James K.", rating: 5, text: "Set it and forget it. My bins have never missed a pickup since I started." },
              { name: "Maria L.", rating: 5, text: "Managing 4 properties was a nightmare. Now Mr. Trashcan handles everything." },
              { name: "David R.", rating: 5, text: "The crew is always on time and super friendly. Best subscription I have!" },
            ].map((r) => (
              <div key={r.name} className="card text-left">
                <div className="flex gap-0.5 text-amber-400">
                  {[...Array(r.rating)].map((_, i) => <svg key={i} className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>)}
                </div>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">&quot;{r.text}&quot;</p>
                <p className="mt-3 text-sm font-semibold text-slate-900">{r.name}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <a href="https://g.page/r/mrtrashcan/review" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-amber-600">
              ⭐ Leave a Review on Google
            </a>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-800 px-8 py-16 text-center shadow-xl sm:px-16">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Ready to never think about trash day again?
            </h2>
            <p className="mt-4 text-lg text-emerald-100 max-w-lg mx-auto">
              Join hundreds of happy customers who've handed off their trash
              duties. Your first service is just a few clicks away.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                to="/signup"
                className="inline-flex items-center rounded-xl bg-white px-8 py-3.5 text-base font-semibold text-emerald-700 shadow-sm transition-all duration-200 hover:bg-emerald-50 hover:shadow-lg"
              >
                Start Free Trial
                <svg className="ml-2 h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                </svg>
              </Link>
              <span className="text-sm text-emerald-200">
                14-day free trial. No credit card needed.
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

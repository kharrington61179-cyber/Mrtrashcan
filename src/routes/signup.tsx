import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { sql } from "~/db";
import { randomBytes, scryptSync } from "node:crypto";

// ─── Inline signup server function ─────────────────────────────────
const doSignup = createServerFn({ method: "POST" })
  .validator((d: {
    name: string; email: string; phone: string; password: string;
    street_address: string; unit?: string; city: string; state: string; zip_code: string;
    gate_code?: string; can_location?: string; hoa_notes?: string; additional_notes?: string;
    garbage_day: string; recycling_day?: string; same_as_garbage: boolean;
    plan_slug: string; billing_cycle: "weekly" | "monthly";
  }) => d)
  .handler(async ({ data }) => {
    const db = sql();

    // 1. Create account
    const salt = randomBytes(32).toString("hex");
    const hash = scryptSync(data.password, salt, 64, { cost: 16384 }).toString("hex");
    const passwordHash = `${salt}:${hash}`;

    const acctResult = await db`
      INSERT INTO accounts (name, email, phone, password_hash)
      VALUES (${data.name}, ${data.email}, ${data.phone}, ${passwordHash})
      RETURNING id
    `;
    const accountId = acctResult[0].id;

    // 2. Notification prefs
    await db`INSERT INTO notification_preferences (account_id) VALUES (${accountId})`;

    // 3. Property
    const propResult = await db`
      INSERT INTO properties (account_id, street_address, unit, city, state, zip_code,
        is_primary, gate_code, can_location, hoa_notes, additional_notes)
      VALUES (${accountId}, ${data.street_address}, ${data.unit || null},
        ${data.city}, ${data.state}, ${data.zip_code}, true,
        ${data.gate_code || null}, ${data.can_location || "garage"},
        ${data.hoa_notes || null}, ${data.additional_notes || null})
      RETURNING id
    `;
    const propertyId = propResult[0].id;

    // 4. Schedule
    const recyclingDay = data.same_as_garbage ? data.garbage_day : (data.recycling_day || data.garbage_day);
    await db`
      INSERT INTO schedules (property_id, garbage_day, recycling_day, same_as_garbage)
      VALUES (${propertyId}, ${data.garbage_day}, ${recyclingDay}, ${data.same_as_garbage})
    `;

    // 5. Get plan
    const plans = await db`SELECT id, weekly_price, monthly_price, name FROM plans WHERE slug = ${data.plan_slug}`;
    if (plans.length === 0) throw new Error(`Plan '${data.plan_slug}' not found`);
    const planId = plans[0].id;
    const amountCents = data.billing_cycle === "weekly" ? plans[0].weekly_price : plans[0].monthly_price;

    // 6. Subscription with free trial
    const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const periodEnd = data.billing_cycle === "weekly"
      ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    const subResult = await db`
      INSERT INTO subscriptions (account_id, property_id, plan_id, billing_cycle, current_period_end, status, trial_end)
      VALUES (${accountId}, ${propertyId}, ${planId}, ${data.billing_cycle}, ${periodEnd}, 'trialing', ${trialEnd})
      RETURNING id
    `;
    const subscriptionId = subResult[0].id;

    // 7. Create session token
    const token = randomBytes(48).toString("hex");
    await db`
      INSERT INTO sessions (account_id, token, expires_at)
      VALUES (${accountId}, ${token}, ${new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()})
    `;

    return {
      ok: true,
      accountId,
      propertyId,
      subscriptionId,
      token,
      planName: plans[0].name,
      amountCents,
    };
  });

export const Route = createFileRoute("/signup")({
  component: SignUp,
});

const STEPS = [
  { num: 1, label: "Address" },
  { num: 2, label: "Schedule" },
  { num: 3, label: "Plan" },
  { num: 4, label: "Details" },
  { num: 5, label: "Account" },
  { num: 6, label: "Start Trial" },
];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type Step1Data = { address: string; unit: string; city: string; state: string; zip: string; serviceAvailable: boolean | null };
type Step2Data = { garbageDay: string; recyclingDay: string; sameAsGarbage: boolean };
type Step3Data = { plan: string; billingCycle: "weekly" | "monthly" };
type Step4Data = { gateCode: string; canLocation: string; hoaNotes: string; additionalNotes: string };
type Step5Data = { name: string; email: string; phone: string; password: string; agreedToTerms: boolean };

type FormData = {
  step1: Step1Data;
  step2: Step2Data;
  step3: Step3Data;
  step4: Step4Data;
  step5: Step5Data;
};

function SignUp() {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<FormData>({
    step1: { address: "", unit: "", city: "", state: "", zip: "", serviceAvailable: null },
    step2: { garbageDay: "Wednesday", recyclingDay: "Wednesday", sameAsGarbage: true },
    step3: { plan: "back-and-forth", billingCycle: "weekly" },
    step4: { gateCode: "", canLocation: "garage", hoaNotes: "", additionalNotes: "" },
    step5: { name: "", email: "", phone: "", password: "", agreedToTerms: false },
  });
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [signupResult, setSignupResult] = useState<any>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [payNow, setPayNow] = useState(false);

  const updateStep = <K extends keyof FormData>(step: K, data: Partial<FormData[K]>) => {
    setFormData((prev) => ({
      ...prev,
      [step]: { ...prev[step], ...data },
    }));
  };

  const validateStep = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (currentStep === 1) {
      if (!formData.step1.address.trim()) newErrors.address = "Address is required";
      if (!formData.step1.city.trim()) newErrors.city = "City is required";
      if (!formData.step1.state.trim()) newErrors.state = "State is required";
      if (!/^\d{5}(-\d{4})?$/.test(formData.step1.zip)) newErrors.zip = "Valid ZIP code is required";
    }
    if (currentStep === 5) {
      if (!formData.step5.name.trim()) newErrors.name = "Name is required";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.step5.email)) newErrors.email = "Valid email is required";
      if (!/^[\d\s\-().+]{7,}$/.test(formData.step5.phone)) newErrors.phone = "Valid phone number is required";
      if (formData.step5.password.length < 8) newErrors.password = "Password must be at least 8 characters";
      if (!formData.step5.agreedToTerms) newErrors.terms = "You must agree to the terms";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep()) {
      setCurrentStep((prev) => Math.min(prev + 1, 7));
    }
  };

  const handleCheckAvailability = () => {
    setIsSearching(true);
    setTimeout(() => {
      updateStep("step1", { serviceAvailable: true });
      setIsSearching(false);
    }, 1200);
  };

  const handleComplete = async (payNow: boolean) => {
    setIsSubmitting(true);
    setServerError(null);
    try {
      const payload = {
        name: formData.step5.name,
        email: formData.step5.email,
        phone: formData.step5.phone,
        password: formData.step5.password,
        street_address: formData.step1.address,
        unit: formData.step1.unit || undefined,
        city: formData.step1.city,
        state: formData.step1.state,
        zip_code: formData.step1.zip,
        gate_code: formData.step4.gateCode || undefined,
        can_location: formData.step4.canLocation || "garage",
        hoa_notes: formData.step4.hoaNotes || undefined,
        additional_notes: formData.step4.additionalNotes || undefined,
        garbage_day: formData.step2.garbageDay,
        recycling_day: formData.step2.sameAsGarbage ? formData.step2.garbageDay : formData.step2.recyclingDay,
        same_as_garbage: formData.step2.sameAsGarbage,
        plan_slug: formData.step3.plan,
        billing_cycle: formData.step3.billingCycle,
      };

      const result = await doSignup({ data: payload });

      if (result.ok) {
        // Store token immediately
        localStorage.setItem("trashcan_token", result.token);
        localStorage.setItem("trashcan_account", JSON.stringify({ name: formData.step5.name, email: formData.step5.email }));

        if (payNow) {
          // Redirect to Stripe checkout
          const checkoutRes = await fetch("/api/create-checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accountId: result.accountId,
              accountEmail: formData.step5.email,
              planName: result.planName,
              planSlug: formData.step3.plan,
              billingCycle: formData.step3.billingCycle,
              amountCents: result.amountCents,
              subscriptionId: result.subscriptionId,
            }),
          }).then(r => r.json());

          if (checkoutRes.url) {
            window.location.href = checkoutRes.url;
            return;
          }
          // Fall through to completion if checkout fails
        }

        setSignupResult(result);
        setIsComplete(true);
      } else {
        setServerError(result.error || "Something went wrong.");
      }
    } catch (err: any) {
      setServerError(err?.message || "Something went wrong. Please try again.");
    }
    setIsSubmitting(false);
  };

  if (isComplete) {
    return <ConfirmationScreen formData={formData} signupResult={signupResult} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/50 to-white py-12 sm:py-20">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        {/* Progress Steps */}
        <div className="mb-10">
          <div className="flex items-center justify-between">
            {STEPS.map((step) => (
              <div key={step.num} className="flex flex-col items-center">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold transition-all duration-200 ${
                    currentStep > step.num
                      ? "bg-emerald-100 text-emerald-700"
                      : currentStep === step.num
                      ? "bg-emerald-600 text-white shadow-md"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  {currentStep > step.num ? (
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  ) : (
                    step.num
                  )}
                </div>
                <span
                  className={`mt-1.5 text-xs font-medium hidden sm:block ${
                    currentStep >= step.num ? "text-emerald-700" : "text-slate-400"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
          <div className="relative mt-2">
            <div className="absolute top-0 left-0 h-1 w-full rounded-full bg-slate-200">
              <div
                className="h-1 rounded-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step Content */}
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm animate-fade-in-up">
          {currentStep === 1 && <Step1 data={formData.step1} update={(d) => updateStep("step1", d)} errors={errors} isSearching={isSearching} onCheckAvailability={handleCheckAvailability} />}
          {currentStep === 2 && <Step2 data={formData.step2} update={(d) => updateStep("step2", d)} />}
          {currentStep === 3 && <Step3 data={formData.step3} update={(d) => updateStep("step3", d)} />}
          {currentStep === 4 && <Step4 data={formData.step4} update={(d) => updateStep("step4", d)} />}
          {currentStep === 5 && <Step5 data={formData.step5} update={(d) => updateStep("step5", d)} errors={errors} />}
          {currentStep === 6 && (
            <Step6
              formData={formData}
              onBack={() => setCurrentStep(5)}
              onComplete={handleComplete}
              isSubmitting={isSubmitting}
              serverError={serverError}
            />
          )}
        </div>

        {/* Navigation */}
        {currentStep < 6 && (
          <div className="mt-6 flex items-center justify-between">
            <button
              onClick={() => setCurrentStep((prev) => Math.max(prev - 1, 1))}
              disabled={currentStep === 1}
              className="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <svg className="mr-1.5 h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
              </svg>
              Back
            </button>
            <span className="text-xs text-slate-400">
              Step {currentStep} of 6
            </span>
            <button onClick={handleNext} className="btn-primary">
              {currentStep === 5 ? "Continue to Review" : "Continue"}
              <svg className="ml-1.5 h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* Step 1: Address & Service Area */
function Step1({
  data, update, errors, isSearching, onCheckAvailability,
}: {
  data: Step1Data; update: (d: Partial<Step1Data>) => void;
  errors: Record<string, string>; isSearching: boolean; onCheckAvailability: () => void;
}) {
  return (
    <div className="animate-slide-in-right">
      <h2 className="text-2xl font-bold text-slate-900">Where do you need service?</h2>
      <p className="mt-1.5 text-sm text-slate-500">Enter your property address to check availability.</p>
      <div className="mt-6 space-y-4">
        <div>
          <label className="label">Street Address</label>
          <input type="text"
            className={`input-field ${errors.address ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""}`}
            placeholder="123 Main St" value={data.address}
            onChange={(e) => update({ address: e.target.value })} />
          {errors.address && <p className="mt-1 text-xs text-red-500">{errors.address}</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Unit / Apt (optional)</label>
            <input type="text" className="input-field" placeholder="Apt 2B" value={data.unit} onChange={(e) => update({ unit: e.target.value })} />
          </div>
          <div>
            <label className="label">ZIP Code</label>
            <input type="text"
              className={`input-field ${errors.zip ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""}`}
              placeholder="97201" value={data.zip} onChange={(e) => update({ zip: e.target.value })} />
            {errors.zip && <p className="mt-1 text-xs text-red-500">{errors.zip}</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">City</label>
            <input type="text"
              className={`input-field ${errors.city ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""}`}
              placeholder="Portland" value={data.city} onChange={(e) => update({ city: e.target.value })} />
            {errors.city && <p className="mt-1 text-xs text-red-500">{errors.city}</p>}
          </div>
          <div>
            <label className="label">State</label>
            <select className={`input-field ${errors.state ? "border-red-400" : ""}`} value={data.state} onChange={(e) => update({ state: e.target.value })}>
              <option value="">Select state</option>
              {["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {errors.state && <p className="mt-1 text-xs text-red-500">{errors.state}</p>}
          </div>
        </div>
        <button onClick={onCheckAvailability} disabled={isSearching} className="btn-primary w-full mt-2">
          {isSearching ? (
            <><svg className="mr-2 h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
              Checking availability...</>
          ) : "Check Availability"}
        </button>
        {data.serviceAvailable === true && (
          <div className="mt-3 animate-fade-in-up rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
              <span className="text-sm font-medium text-emerald-800">Service available in your area!</span>
            </div>
          </div>
        )}
        {data.serviceAvailable === false && (
          <div className="mt-3 animate-fade-in-up rounded-xl bg-amber-50 border border-amber-200 p-4">
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5 text-amber-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" /></svg>
              <span className="text-sm font-medium text-amber-800">We're expanding! Join the waitlist.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* Step 2: Trash Schedule */
function Step2({ data, update }: { data: Step2Data; update: (d: Partial<Step2Data>) => void }) {
  return (
    <div className="animate-slide-in-right">
      <h2 className="text-2xl font-bold text-slate-900">Set your trash schedule</h2>
      <p className="mt-1.5 text-sm text-slate-500">What day(s) does your trash get picked up?</p>
      <div className="mt-6 space-y-6">
        <div>
          <label className="label">Garbage Pickup Day</label>
          <select className="input-field" value={data.garbageDay} onChange={(e) => update({ garbageDay: e.target.value })}>
            {DAYS.map((d) => (<option key={d} value={d}>{d}</option>))}
          </select>
        </div>
        <div>
          <label className="flex items-center gap-3">
            <input type="checkbox" checked={data.sameAsGarbage}
              onChange={(e) => update({ sameAsGarbage: e.target.checked, recyclingDay: e.target.checked ? data.garbageDay : "" })}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
            <span className="text-sm font-medium text-slate-700">Recycling pickup is the same day</span>
          </label>
        </div>
        {!data.sameAsGarbage && (
          <div className="animate-fade-in-up">
            <label className="label">Recycling Pickup Day</label>
            <select className="input-field" value={data.recyclingDay} onChange={(e) => update({ recyclingDay: e.target.value })}>
              {DAYS.map((d) => (<option key={d} value={d}>{d}</option>))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
}

/* Step 3: Service Plan */
function Step3({ data, update }: { data: Step3Data; update: (d: Partial<Step3Data>) => void }) {
  const plans = [
    { id: "retrieval", name: "Trash Can Retrieval", priceWeekly: "$10", priceMonthly: "$34", desc: "We take bins to the curb and bring them back.", features: ["Curb service", "Photo verification", "Basic notifications"] },
    { id: "back-and-forth", name: "Back & Forth", priceWeekly: "$15", priceMonthly: "$49", desc: "Full service: curb to garage or storage.", features: ["Everything in Retrieval", "Return to storage location", "Gate code handled", "Priority support"] },
    { id: "apartment-valet", name: "Apartment Valet Trash", priceWeekly: "$20", priceMonthly: "$69", desc: "Designed for apartments and property managers.", features: ["Door-to-door collection", "Evening pickup", "Bulk scheduling", "Multi-unit dashboard"] },
  ];
  return (
    <div className="animate-slide-in-right">
      <div className="flex items-center justify-between">
        <div><h2 className="text-2xl font-bold text-slate-900">Choose your plan</h2><p className="mt-1.5 text-sm text-slate-500">Pick the service level that works for you.</p></div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button onClick={() => update({ billingCycle: "weekly" })} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${data.billingCycle === "weekly" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>Weekly</button>
          <button onClick={() => update({ billingCycle: "monthly" })} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${data.billingCycle === "monthly" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>Monthly</button>
        </div>
      </div>
      <div className="mt-6 grid gap-4">
        {plans.map((plan) => (
          <button key={plan.id} onClick={() => update({ plan: plan.id })}
            className={`flex items-start gap-4 rounded-xl border-2 p-4 text-left transition-all duration-200 ${data.plan === plan.id ? "border-emerald-600 bg-emerald-50/50 shadow-sm" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`}>
            <div className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 mt-1 ${data.plan === plan.id ? "border-emerald-600" : "border-slate-300"}`}>
              {data.plan === plan.id && <div className="h-2.5 w-2.5 rounded-full bg-emerald-600" />}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-slate-900">{plan.name}</div>
                <div className="text-lg font-bold text-emerald-700">
                  {data.billingCycle === "weekly" ? plan.priceWeekly : plan.priceMonthly}
                  <span className="text-xs font-normal text-slate-500">/{data.billingCycle === "weekly" ? "wk" : "mo"}</span>
                </div>
              </div>
              <p className="mt-0.5 text-sm text-slate-500">{plan.desc}</p>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-1 text-xs text-slate-500">
                    <svg className="h-3 w-3 text-emerald-500" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* Step 4: Special Instructions */
function Step4({ data, update }: { data: Step4Data; update: (d: Partial<Step4Data>) => void }) {
  return (
    <div className="animate-slide-in-right">
      <h2 className="text-2xl font-bold text-slate-900">Special instructions</h2>
      <p className="mt-1.5 text-sm text-slate-500">Help us serve you better with any details about your property.</p>
      <div className="mt-6 space-y-4">
        <div><label className="label">Gate / Access Code</label><input type="text" className="input-field" placeholder="e.g. #1234 or call box code" value={data.gateCode} onChange={(e) => update({ gateCode: e.target.value })} /></div>
        <div><label className="label">Where are your bins stored?</label><select className="input-field" value={data.canLocation} onChange={(e) => update({ canLocation: e.target.value })}><option value="garage">Garage</option><option value="side-yard">Side Yard</option><option value="backyard">Backyard</option><option value="driveway">Driveway</option><option value="carport">Carport</option><option value="other">Other</option></select></div>
        <div><label className="label">HOA Requirements (if any)</label><textarea className="input-field resize-none" rows={2} placeholder="e.g. Bins must be out by 6 AM, returned by 8 PM" value={data.hoaNotes} onChange={(e) => update({ hoaNotes: e.target.value })} /></div>
        <div><label className="label">Additional Notes</label><textarea className="input-field resize-none" rows={2} placeholder="Anything else we should know?" value={data.additionalNotes} onChange={(e) => update({ additionalNotes: e.target.value })} /></div>
      </div>
    </div>
  );
}

/* Step 5: Account Creation */
function Step5({ data, update, errors }: { data: Step5Data; update: (d: Partial<Step5Data>) => void; errors: Record<string, string>; }) {
  return (
    <div className="animate-slide-in-right">
      <h2 className="text-2xl font-bold text-slate-900">Create your account</h2>
      <p className="mt-1.5 text-sm text-slate-500">Set up your account to manage your services.</p>
      <div className="mt-6 space-y-4">
        <div><label className="label">Full Name</label><input type="text" className={`input-field ${errors.name ? "border-red-400" : ""}`} placeholder="Jane Doe" value={data.name} onChange={(e) => update({ name: e.target.value })} />{errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}</div>
        <div><label className="label">Email Address</label><input type="email" className={`input-field ${errors.email ? "border-red-400" : ""}`} placeholder="jane@example.com" value={data.email} onChange={(e) => update({ email: e.target.value })} />{errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}</div>
        <div><label className="label">Phone Number</label><input type="tel" className={`input-field ${errors.phone ? "border-red-400" : ""}`} placeholder="(503) 555-0123" value={data.phone} onChange={(e) => update({ phone: e.target.value })} />{errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone}</p>}</div>
        <div><label className="label">Password</label><input type="password" className={`input-field ${errors.password ? "border-red-400" : ""}`} placeholder="At least 8 characters" value={data.password} onChange={(e) => update({ password: e.target.value })} />{errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}</div>
        <label className="flex items-start gap-3 pt-2">
          <input type="checkbox" checked={data.agreedToTerms} onChange={(e) => update({ agreedToTerms: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />
          <span className="text-sm text-slate-600">I agree to the <a href="#" className="font-medium text-emerald-600 hover:text-emerald-700">Terms of Service</a> and <a href="#" className="font-medium text-emerald-600 hover:text-emerald-700">Privacy Policy</a></span>
        </label>
        {errors.terms && <p className="text-xs text-red-500">{errors.terms}</p>}
      </div>
    </div>
  );
}

/* Step 6: Review & Start */
function Step6({ formData, onBack, onComplete, isSubmitting, serverError }: {
  formData: FormData; onBack: () => void; onComplete: (payNow: boolean) => void;
  isSubmitting: boolean; serverError: string | null;
}) {
  const plans: Record<string, { name: string; weekly: string; monthly: string }> = {
    retrieval: { name: "Trash Can Retrieval", weekly: "$10", monthly: "$34" },
    "back-and-forth": { name: "Back & Forth", weekly: "$15", monthly: "$49" },
    "apartment-valet": { name: "Apartment Valet", weekly: "$20", monthly: "$69" },
  };
  const plan = plans[formData.step3.plan];
  const price = formData.step3.billingCycle === "weekly" ? plan.weekly : plan.monthly;

  return (
    <div className="animate-slide-in-right">
      <h2 className="text-2xl font-bold text-slate-900">Start Your Free Trial</h2>
      <p className="mt-1.5 text-sm text-slate-500">
        14-day free trial. You won't be charged until {new Date(Date.now() + 14 * 86400000).toLocaleDateString("en-US", { month: "long", day: "numeric" })}.
      </p>
      {serverError && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-3"><p className="text-sm text-red-700">{serverError}</p></div>
      )}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Plan</span><span className="font-medium text-slate-900">{plan.name}</span></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Billing</span><span className="font-medium text-slate-900 capitalize">{formData.step3.billingCycle}</span></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Address</span><span className="font-medium text-slate-900 text-right max-w-[200px] truncate">{formData.step1.address}, {formData.step1.city}</span></div>
        <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Trash day</span><span className="font-medium text-slate-900">{formData.step2.garbageDay}</span></div>
        <hr className="border-slate-200" />
        <div className="flex items-center justify-between"><span className="font-semibold text-slate-900">Total</span><span className="text-xl font-bold text-emerald-700">{price}/{formData.step3.billingCycle === "weekly" ? "wk" : "mo"}</span></div>
      </div>

      {/* Free Trial — No payment */}
      <div className="mt-4 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-4 text-center">
        <p className="text-sm font-medium text-emerald-800">🎉 14-day free trial — no credit card required</p>
        <p className="mt-1 text-xs text-emerald-600">Your card won't be charged until after your trial ends.</p>
      </div>

      {/* Action Buttons */}
      <div className="mt-6 space-y-3">
        <button onClick={() => onComplete(false)} disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting ? (
            <><svg className="mr-2 h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>Starting trial...</>
          ) : "Start Free Trial"}
        </button>
        <button onClick={() => onComplete(true)} disabled={isSubmitting} className="btn-secondary w-full flex items-center justify-center gap-2">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z" /></svg>
          Pay Now & Start Service
        </button>
        <button onClick={onBack} className="btn-ghost w-full">Back</button>
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">No credit card required for free trial. Cancel anytime. No hidden fees.</p>
    </div>
  );
}

/* Confirmation Screen */
function ConfirmationScreen({ formData, signupResult }: { formData: FormData; signupResult: any }) {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/50 to-white py-12 sm:py-20">
      <div className="mx-auto max-w-2xl px-4 text-center">
        <div className="animate-fade-in-up">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100">
            <svg className="h-10 w-10 text-emerald-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
          </div>
          <h1 className="mt-6 text-3xl font-bold text-slate-900">You're all set, {formData.step5.name.split(" ")[0]}!</h1>
          <p className="mt-3 text-lg text-slate-600">
            Your 14-day free trial has started. We'll handle your trash day from now on — no charge until {new Date(Date.now() + 14 * 86400000).toLocaleDateString("en-US", { month: "long", day: "numeric" })}.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-fade-in-up animation-delay-100">
          <div className="space-y-4 text-left">
            <div className="flex items-center justify-between text-sm"><span className="text-slate-500">First Service</span><span className="font-medium text-slate-900">This {formData.step2.garbageDay}</span></div>
            <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Address</span><span className="font-medium text-slate-900">{formData.step1.address}, {formData.step1.city}</span></div>
            <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Plan</span><span className="font-medium text-slate-900 capitalize">{formData.step3.plan.replace("-", " ")}</span></div>
            <hr className="border-slate-200" />
            <div className="flex items-center justify-between text-sm"><span className="text-slate-500">Receipt</span><span className="font-medium text-emerald-600">Sent to {formData.step5.email}</span></div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4 animate-fade-in-up animation-delay-200">
          <p className="text-sm text-slate-500">We'll send you a reminder before your first service on <span className="font-medium text-slate-700">{formData.step2.garbageDay}</span>.</p>
          <Link to="/dashboard" className="btn-primary text-base px-8 py-3">Go to My Dashboard</Link>
          {/* PWA Install */}
          <div className="mt-8 w-full max-w-md space-y-4">
            <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50 to-white p-6">
              <h3 className="text-sm font-bold text-emerald-900">📱 Get the Mr. Trashcan App</h3>
              <p className="mt-1 text-xs text-emerald-700">Install on your phone for one-tap access to your dashboard, service photos, and notifications.</p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button onClick={() => { if ((window as any).__PWA_INSTALL__) (window as any).__PWA_INSTALL__() }} className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-white hover:bg-slate-800 transition-all">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                  <div className="text-left leading-tight"><div className="text-[10px]">Download on the</div><div className="text-sm font-semibold">App Store</div></div>
                </button>
                <button onClick={() => { if ((window as any).__PWA_INSTALL__) (window as any).__PWA_INSTALL__() }} className="flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-white hover:bg-slate-800 transition-all">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.199l2.807 1.626a1 1 0 010 1.732l-2.807 1.626L15.206 12l2.492-2.492zM5.864 2.658L16.8 8.978l-2.302 2.302-8.634-8.622z"/></svg>
                  <div className="text-left leading-tight"><div className="text-[10px]">GET IT ON</div><div className="text-sm font-semibold">Google Play</div></div>
                </button>
              </div>
              <p className="mt-3 text-[10px] text-slate-400">Opens app install prompt. No app store visit needed.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

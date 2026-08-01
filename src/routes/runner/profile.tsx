import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";

const getRunnerProfile = createServerFn({ method: "GET" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const rows = await db`SELECT id, name, email, phone, vehicle, license_plate, insurance_info, availability, rating, total_routes, total_earnings, status, created_at FROM runners WHERE id = ${data.runner_id}`;
    if (rows.length === 0) return null;
    const r = rows[0];
    return { ...r, created_at: String(r.created_at), availability: typeof r.availability === "string" ? JSON.parse(r.availability) : r.availability };
  });

const updateRunnerProfile = createServerFn({ method: "POST" })
  .validator((d: any) => d)
  .handler(async ({ data }: { data: any }) => {
    const db = sql();
    const fields: string[] = [];
    if (data.name !== undefined) fields.push(`name = '${data.name.replace(/'/g, "\'\'")}'`);
    if (data.email !== undefined) fields.push(`email = '${data.email.replace(/'/g, "\'\'")}'`);
    if (data.phone !== undefined) fields.push(`phone = '${data.phone.replace(/'/g, "\'\'")}'`);
    if (data.vehicle !== undefined) fields.push(`vehicle = '${data.vehicle.replace(/'/g, "\'\'")}'`);
    if (data.license_plate !== undefined) fields.push(`license_plate = '${data.license_plate.replace(/'/g, "\'\'")}'`);
    if (data.insurance_info !== undefined) fields.push(`insurance_info = '${data.insurance_info.replace(/'/g, "\'\'")}'`);
    if (fields.length === 0) return { ok: true };
    const query = `UPDATE runners SET ${fields.join(", ")} WHERE id = '${data.runner_id}'`;
    await db.unsafe(query);
    return { ok: true };
  });

export const Route = createFileRoute("/runner/profile")({
  component: RunnerProfile,
});

function RunnerProfile() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const runner = JSON.parse(localStorage.getItem("trashcan_runner") || "{}");
    if (runner.id) {
      getRunnerProfile({ data: { runner_id: runner.id } })
        .then((p) => {
          if (p) setProfile(p);
          else setProfile(runner); // fallback to localStorage
        })
        .catch(() => setProfile(runner))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleSave = async () => {
    if (!profile?.id) return;
    setSaving(true);
    try {
      await updateRunnerProfile({
        data: {
          runner_id: profile.id,
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
          vehicle: profile.vehicle,
          license_plate: profile.license_plate,
          insurance_info: profile.insurance_info,
        },
      });
      // Update localStorage
      localStorage.setItem("trashcan_runner", JSON.stringify({
        ...JSON.parse(localStorage.getItem("trashcan_runner") || "{}"),
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
      }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: any) {
      console.error("Failed to save profile", e);
    }
    setSaving(false);
  };

  if (loading) return <div className="py-12 text-center text-slate-400">Loading profile...</div>;
  if (!profile) return <div className="py-12 text-center text-slate-400">Profile not found.</div>;

  return (
    <div className="space-y-6">
      {/* Avatar */}
      <div className="card text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-3xl font-bold text-emerald-600">
          {(profile.name || "R").split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
        </div>
        <h2 className="mt-3 text-xl font-bold text-slate-900">{profile.name}</h2>
        <p className="text-sm text-slate-500">Runner since {profile.created_at ? new Date(profile.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "2026"}</p>
        <div className="mt-2 flex justify-center gap-3">
          <span className="badge-green">⭐ {profile.rating || "5.0"} Rating</span>
          <span className="badge-blue">{profile.total_routes || 0} Routes</span>
        </div>
      </div>

      {/* Edit Form */}
      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">Personal Info</h3>
        <div className="space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input type="text" className="input-field" value={profile.name || ""} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input-field" value={profile.email || ""} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
          </div>
          <div>
            <label className="label">Phone</label>
            <input type="tel" className="input-field" value={profile.phone || ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold text-slate-900 mb-4">Vehicle & Work Info</h3>
        <div className="space-y-4">
          <div>
            <label className="label">Vehicle</label>
            <input type="text" className="input-field" value={profile.vehicle || ""} onChange={(e) => setProfile({ ...profile, vehicle: e.target.value })} />
          </div>
          <div>
            <label className="label">License Plate</label>
            <input type="text" className="input-field" value={profile.license_plate || ""} onChange={(e) => setProfile({ ...profile, license_plate: e.target.value })} />
          </div>
          <div>
            <label className="label">Insurance Info</label>
            <input type="text" className="input-field" value={profile.insurance_info || ""} onChange={(e) => setProfile({ ...profile, insurance_info: e.target.value })} />
          </div>
          <div>
            <label className="label">Availability</label>
            <input type="text" className="input-field" value={typeof profile.availability === "string" ? profile.availability : (profile.availability ? JSON.stringify(profile.availability) : "Mon-Sat, 6AM-2PM")} onChange={(e) => setProfile({ ...profile, availability: e.target.value })} />
          </div>
        </div>
      </div>

      <button onClick={handleSave} disabled={saving} className="btn-primary w-full">
        {saving ? "Saving..." : saved ? "✓ Changes Saved" : "Save Changes"}
      </button>

      <div className="text-center">
        <button className="text-sm font-medium text-red-500 hover:text-red-700">Deactivate Runner Account</button>
      </div>
    </div>
  );
}

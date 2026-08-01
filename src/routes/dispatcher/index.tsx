import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/dispatcher/")({
  component: DispatcherDashboard,
});

// Leaflet types (loaded from CDN)
declare global {
  interface Window { L: any; }
}

function DispatcherDashboard() {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedRunner, setSelectedRunner] = useState<string | null>(null);
  const [showCreateRoute, setShowCreateRoute] = useState(false);

  // Load Leaflet from CDN
  useEffect(() => {
    if (window.L) { setMapReady(true); return; }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => setMapReady(true);
    document.head.appendChild(script);

    return () => {
      link.remove();
      script.remove();
    };
  }, []);

  // Initialize map
  useEffect(() => {
    if (!mapReady || !mapRef.current || mapInstance.current) return;

    const L = window.L;
    const map = L.map(mapRef.current).setView([45.5152, -122.6784], 12);
    mapInstance.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
      maxZoom: 19,
    }).addTo(map);

    // Runner data with color-coded pins
    const runners = [
      { id: "r1", name: "Mike R.", lat: 45.5231, lng: -122.6765, status: "on-schedule", stops: 8, completed: 3 },
      { id: "r2", name: "Sarah K.", lat: 45.5350, lng: -122.6500, status: "running-late", stops: 10, completed: 1 },
      { id: "r3", name: "James T.", lat: 45.5100, lng: -122.6900, status: "available", stops: 0, completed: 0 },
      { id: "r4", name: "Lisa M.", lat: 45.5190, lng: -122.6600, status: "on-schedule", stops: 6, completed: 4 },
    ];

    runners.forEach((runner) => {
      const colorMap: Record<string, string> = {
        "on-schedule": "#059669",
        "running-late": "#f59e0b",
        "missed-stop": "#ef4444",
        "available": "#3b82f6",
      };

      const marker = L.circleMarker([runner.lat, runner.lng], {
        radius: 10,
        fillColor: colorMap[runner.status],
        color: "#fff",
        weight: 2,
        fillOpacity: 0.9,
      }).addTo(map);

      marker.bindPopup(`
        <div style="font-family:system-ui,sans-serif;min-width:160px">
          <strong>${runner.name}</strong><br/>
          <span style="font-size:12px;color:#64748b">${runner.status.replace("-", " ")}</span><br/>
          <span style="font-size:12px">${runner.completed}/${runner.stops} stops done</span>
        </div>
      `);

      marker.on("click", () => setSelectedRunner(runner.id));
    });

    // Fit all markers
    const group = L.featureGroup(runners.map((r: any) => L.circleMarker([r.lat, r.lng])));
    map.fitBounds(group.getBounds().pad(0.1));

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, [mapReady]);

  const alerts = [
    { id: 1, type: "warning", message: "Sarah K. running behind — 2 overdue stops", time: "5 min ago" },
    { id: 2, type: "info", message: "New route ready for assignment: SE Portland", time: "12 min ago" },
    { id: 3, type: "success", message: "Mike R. completed NW route on schedule", time: "22 min ago" },
  ];

  const unassignedRoutes = [
    { id: "ur1", town: "SE Portland", stops: 14, estTime: "4h 10m", estMiles: 22.5 },
    { id: "ur2", town: "Beaverton", stops: 8, estTime: "2h 45m", estMiles: 14.8 },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Active Runners", value: "4", color: "from-indigo-500 to-indigo-600" },
          { label: "Routes In Progress", value: "2", color: "from-amber-500 to-amber-600" },
          { label: "Stops Completed", value: "31", color: "from-emerald-500 to-emerald-600" },
          { label: "On-Time Rate", value: "94%", color: "from-blue-500 to-blue-600" },
          { label: "Today's Revenue", value: "$1,240", color: "from-violet-500 to-violet-600" },
        ].map((s) => (
          <div key={s.label} className={`rounded-2xl bg-gradient-to-br ${s.color} p-4 text-white shadow-lg sm:p-5`}>
            <p className="text-2xl font-bold">{s.value}</p>
            <p className="text-xs opacity-80 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Map — takes 2/3 width */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">Live Map</h3>
              <div className="flex gap-2 text-xs">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-600" /> On Track</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Late</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" /> Available</span>
              </div>
            </div>
            <div ref={mapRef} className="h-[400px] w-full bg-slate-100" />
          </div>

          {/* Runner Assignment Panel */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-4">Unassigned Routes</h3>
            <div className="space-y-3">
              {unassignedRoutes.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="font-medium text-slate-900">{r.town}</p>
                    <p className="text-xs text-slate-500">{r.stops} stops • {r.estTime} • {r.estMiles} mi</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="rounded-lg bg-indigo-100 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-200" onClick={() => setShowCreateRoute(false)}>
                      Auto-Assign
                    </button>
                    <button className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200">
                      Manual
                    </button>
                  </div>
                </div>
              ))}
              <button onClick={() => setShowCreateRoute(true)} className="btn-secondary w-full text-sm">
                + Create New Route
              </button>
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <div className="space-y-4">
          {/* Alerts / Customer Issues */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-3">Alerts & Issues</h3>
            <div className="space-y-2">
              {alerts.map((a) => (
                <div key={a.id} className={`flex gap-3 rounded-xl p-3 text-sm ${
                  a.type === "warning" ? "bg-amber-50 border border-amber-200" :
                  a.type === "success" ? "bg-emerald-50 border border-emerald-200" :
                  "bg-blue-50 border border-blue-200"
                }`}>
                  <span className="mt-0.5">{a.type === "warning" ? "⚠️" : a.type === "success" ? "✅" : "ℹ️"}</span>
                  <div>
                    <p className="font-medium text-slate-800">{a.message}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{a.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Runners List */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-3">Active Runners</h3>
            <div className="space-y-2">
              {[
                { id: "r1", name: "Mike R.", status: "On schedule", route: "NW Portland", stops: "3/8", color: "emerald" },
                { id: "r2", name: "Sarah K.", status: "Running late", route: "NE Portland", stops: "1/10", color: "amber" },
                { id: "r3", name: "James T.", status: "Available", route: "—", stops: "0/0", color: "blue" },
                { id: "r4", name: "Lisa M.", status: "On schedule", route: "SW Portland", stops: "4/6", color: "emerald" },
              ].map((r) => (
                <div key={r.id} className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition-all ${
                  selectedRunner === r.id ? "border-indigo-300 bg-indigo-50" : "border-slate-100 hover:border-slate-200"
                }`} onClick={() => {
                  setSelectedRunner(r.id);
                  // Pan map to runner
                  const runnerCoords: Record<string, [number, number]> = {
                    r1: [45.5231, -122.6765], r2: [45.5350, -122.6500],
                    r3: [45.5100, -122.6900], r4: [45.5190, -122.6600],
                  };
                  if (mapInstance.current && runnerCoords[r.id]) {
                    mapInstance.current.setView(runnerCoords[r.id], 14);
                  }
                }}>
                  <div>
                    <p className="text-sm font-medium text-slate-900">{r.name}</p>
                    <p className="text-xs text-slate-500">{r.route} • {r.stops} stops done</p>
                  </div>
                  <span className={`badge-${r.color === "emerald" ? "green" : r.color === "amber" ? "amber" : "blue"} text-xs`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Route Creation Form (conditional) */}
          {showCreateRoute && (
            <div className="card border-indigo-300">
              <h3 className="font-semibold text-slate-900 mb-3">Create New Route</h3>
              <div className="space-y-3">
                <div>
                  <label className="label text-xs">Town / Area</label>
                  <input type="text" className="input-field text-sm" placeholder="e.g. Hillsboro" />
                </div>
                <div>
                  <label className="label text-xs">Date</label>
                  <input type="date" className="input-field text-sm" defaultValue={new Date().toISOString().slice(0, 10)} />
                </div>
                <div>
                  <label className="label text-xs">Assign Runner</label>
                  <select className="input-field text-sm">
                    <option>Auto-assign (best match)</option>
                    <option>Mike R.</option>
                    <option>Sarah K.</option>
                    <option>James T.</option>
                    <option>Lisa M.</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <button className="btn-primary flex-1 text-sm py-2">Create Route</button>
                  <button onClick={() => setShowCreateRoute(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Revenue Panel */}
          <div className="card">
            <h3 className="font-semibold text-slate-900 mb-3">Revenue Monitor</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-slate-500">Completed today</span><span className="font-medium text-slate-900">$980</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Pending invoices</span><span className="font-medium text-slate-900">$1,420</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Projected today</span><span className="font-medium text-emerald-600">$2,400</span></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><span className="font-medium text-slate-700">Month to date</span><span className="font-bold text-slate-900">$18,650</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

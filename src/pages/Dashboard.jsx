import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { api } from "../lib/api";
import logo from "../assets/logo.svg";

function Kpi({ title, value, sub }) {
  return (
    <div className="border rounded-2xl p-4 bg-white">
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-2xl font-semibold">{value ?? "—"}</div>
      {sub && <div className="text-xs text-gray-400">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [userEmail, setUserEmail] = useState("");

  // --- Auth guard ---
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) navigate("/", { replace: true });
      else setUserEmail(data.session.user.email || "");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!s) navigate("/", { replace: true });
      else setUserEmail(s.user?.email || "");
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const [airports, setAirports] = useState([]);           // {icao,name}
  const [selectedIcao, setSelectedIcao] = useState("");   // ""=all
  const [flights, setFlights] = useState([]);
  const [allocating, setAllocating] = useState(false);
  const [error, setError] = useState("");

  // KPIs
  const [totalFlights, setTotalFlights] = useState("—");
  const [allocatedFlights, setAllocatedFlights] = useState("—");
  const [avgDelay, setAvgDelay] = useState("—");
  const [capacityUtil, setCapacityUtil] = useState("—");

  // Airports load (once)
  useEffect(() => {
    (async () => {
      try {
        const aps = await api("/api/airports");
        setAirports(aps || []);
      } catch (e) {
        console.error("Airports load error:", e);
      }
    })();
  }, []);

  // Flights + Summary load (on ICAO change)
  const load = useCallback(async (icao = selectedIcao) => {
    try {
      setError("");
      const q = icao ? `?origin=${icao}` : "";
      const [fl, sum] = await Promise.all([
        api(`/api/flights${q}`),
        api(`/api/slots/summary${q ? `?origin=${icao}` : ""}`)
      ]);

      setFlights(fl || []);

      // KPI’lar (backend summary öncelikli)
      const computedAllocated = (fl || []).filter(f => f.status === "ALLOCATED");
      const localAvg = computedAllocated.length
        ? (computedAllocated.reduce((a, b) => a + (b.delayMinutes || 0), 0) / computedAllocated.length)
        : 0;

      setTotalFlights(sum?.totalProcessed ?? fl?.length ?? "—");
      setAllocatedFlights(sum?.newlyAllocated ?? computedAllocated.length ?? "—");
      setAvgDelay(
        typeof sum?.avgDelayMinutes === "number"
          ? sum.avgDelayMinutes.toFixed(1)
          : localAvg.toFixed(1)
      );
      setCapacityUtil(
        typeof sum?.capacityUtilizationPct === "number"
          ? `${sum.capacityUtilizationPct.toFixed(1)}%`
          : "—"
      );
    } catch (e) {
      console.error("Dashboard load error:", e);
      setError("Backend'e ulaşılamadı. VITE_API_URL ve CORS'u kontrol edin.");
      setFlights([]);
      setTotalFlights("—");
      setAllocatedFlights("—");
      setAvgDelay("—");
      setCapacityUtil("—");
    }
  }, [selectedIcao]);

  useEffect(() => { load(); }, [load, selectedIcao]);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/", { replace: true });
  };

  const allocate = async () => {
    setAllocating(true);
    setError("");
    try {
      const url = selectedIcao
        ? `/api/slots/allocate/${selectedIcao}`
        : `/api/slots/allocate`;
      const res = await api(url, { method: "POST" });

      setTotalFlights(res?.totalProcessed ?? totalFlights);
      setAllocatedFlights(res?.newlyAllocated ?? allocatedFlights);
      setAvgDelay(
        typeof res?.avgDelayMinutes === "number"
          ? res.avgDelayMinutes.toFixed(1)
          : avgDelay
      );
      setCapacityUtil(
        typeof res?.capacityUtilizationPct === "number"
          ? `${res.capacityUtilizationPct.toFixed(1)}%`
          : capacityUtil
      );

      await load();
    } catch (e) {
      console.error("Allocate error:", e);
      setError("Allocate çağrısı başarısız oldu.");
    } finally {
      setAllocating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 my-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <img src={logo} alt="Logo" className="h-8 w-8" />
          <h1 className="text-2xl font-semibold">Slot Allocation Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="px-3 py-2 border rounded-xl"
            value={selectedIcao}
            onChange={(e) => setSelectedIcao(e.target.value)}
          >
            <option value="">All airports</option>
            {airports.map((a) => (
              <option key={a.icao} value={a.icao}>
                {a.icao} — {a.name}
              </option>
            ))}
          </select>
          <button
            onClick={allocate}
            disabled={allocating}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {allocating
              ? "Allocating…"
              : selectedIcao
                ? `Allocate ${selectedIcao}`
                : "Allocate All"}
          </button>

          <span className="text-sm text-gray-600 ml-2">{userEmail}</span>
          <button onClick={signOut} className="px-3 py-1.5 rounded-xl border bg-white">
            Sign Out
          </button>
        </div>
      </div>

      {error && <div className="mb-3 text-sm text-red-600">{error}</div>}

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <Kpi title="Total Flights" value={totalFlights} />
        <Kpi title="Allocated Flights" value={allocatedFlights} />
        <Kpi title="Avg Delay (min)" value={avgDelay} />
        <Kpi title="Capacity Utilization" value={capacityUtil} />
      </div>

      {/* Flights table */}
      <div className="mt-6 border rounded-2xl bg-white overflow-auto max-h-[70vh]">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-2 px-3">Callsign</th>
              <th className="py-2 px-3">Origin</th>
              <th className="py-2 px-3">Destination</th>
              <th className="py-2 px-3">EOBT</th>
              <th className="py-2 px-3">CTOT</th>
              <th className="py-2 px-3">Delay</th>
              <th className="py-2 px-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {flights.map((f) => (
              <tr key={f.id} className="border-t">
                <td className="py-2 px-3 font-mono">{f.callsign}</td>
                <td className="py-2 px-3">
                  {f.originName ? `${f.originIcao ?? f.origin} — ${f.originName}` : (f.originIcao ?? f.origin)}
                </td>
                <td className="py-2 px-3">
                  {f.destinationName ? `${f.destinationIcao ?? f.destination} — ${f.destinationName}` : (f.destinationIcao ?? f.destination)}
                </td>
                <td className="py-2 px-3">{f.eobt ? new Date(f.eobt).toLocaleString() : "—"}</td>
                <td className="py-2 px-3">{f.ctot ? new Date(f.ctot).toLocaleString() : "—"}</td>
                <td className="py-2 px-3">{f.delayMinutes ?? 0}</td>
                <td className="py-2 px-3">{f.status}</td>
              </tr>
            ))}
            {flights.length === 0 && (
              <tr>
                <td className="py-4 px-3 text-gray-500" colSpan={7}>
                  No flights.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

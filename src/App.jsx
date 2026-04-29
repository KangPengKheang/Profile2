import React, { useEffect, useMemo, useRef, useState } from "react";

const SHEET_API_URL = import.meta.env.VITE_SHEET_API_URL;
const LOGO_PATH = "/images/LOGO.png";
const CURRENT_MONTH = new Date().getMonth() + 1;

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const money = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const toNumber = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  const cleaned = String(value ?? "")
    .replace(/[$,\s]/g, "")
    .replace(/[()]/g, "")
    .trim();

  const number = Number(cleaned);
  return Number.isFinite(number) ? number : 0;
};

const cleanText = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");

const normalizeText = (value) => cleanText(value).toLowerCase();

const getAchievement = (actual, target) => {
  const safeActual = Number(actual || 0);
  const safeTarget = Number(target || 0);

  if (safeTarget <= 0) return 0;
  return (safeActual / safeTarget) * 100;
};

const getStatus = (achievement) => {
  if (achievement >= 100) return "Above Target";
  if (achievement >= 85) return "Near Target";
  if (achievement >= 60) return "Below Target";
  return "Critical";
};

const getTheme = (achievement) => {
  if (achievement >= 100) {
    return {
      text: "text-green-600",
      badge: "bg-green-50 text-green-700 border-green-200",
      soft: "bg-green-50",
      icon: "↑",
    };
  }

  if (achievement >= 85) {
    return {
      text: "text-amber-500",
      badge: "bg-amber-50 text-amber-700 border-amber-200",
      soft: "bg-amber-50",
      icon: "•",
    };
  }

  if (achievement >= 60) {
    return {
      text: "text-orange-500",
      badge: "bg-orange-50 text-orange-700 border-orange-200",
      soft: "bg-orange-50",
      icon: "•",
    };
  }

  return {
    text: "text-red-600",
    badge: "bg-red-50 text-red-700 border-red-200",
    soft: "bg-red-50",
    icon: "↓",
  };
};

const getGaugeNeedleAngle = (achievement) => {
  const clamped = Math.max(0, Math.min(achievement, 130));
  return -90 + (clamped / 130) * 180;
};

const getBranchKey = (row) => {
  const code = cleanText(row.Code || row.code);
  const branch = cleanText(row.Branch || row.branch);

  if (!code && !branch) return "Unknown Branch";
  if (!code) return branch;
  if (!branch) return code;
  return `${code} - ${branch}`;
};

const getMonthNumber = (row) => {
  const rawMonth = row.Month ?? row.month;
  const numberMonth = toNumber(rawMonth);
  if (numberMonth >= 1 && numberMonth <= 12) return numberMonth;

  const textMonth = normalizeText(rawMonth);
  const index = monthNames.findIndex((name) =>
    normalizeText(name).startsWith(textMonth.slice(0, 3))
  );

  return index >= 0 ? index + 1 : 0;
};

const buildTargetMap = (targetRows) => {
  const targetMap = new Map();

  targetRows.forEach((row) => {
    const rmName = normalizeText(row.RM_Name || row.RM_NAME || row.rm_name);
    const monthlyTarget = toNumber(row.Monthly_Target || row.MONTHLY_TARGET);

    if (!rmName) return;
    targetMap.set(rmName, (targetMap.get(rmName) || 0) + monthlyTarget);
  });

  return targetMap;
};

const filterRowsByBranch = (dataRows, selectedBranch) => {
  if (selectedBranch === "ALL") return dataRows;
  return dataRows.filter((row) => getBranchKey(row) === selectedBranch);
};

const buildRmPerformance = (dataRows, targetRows, selectedBranch) => {
  const rows = filterRowsByBranch(dataRows, selectedBranch);
  const targetMap = buildTargetMap(targetRows);
  const grouped = new Map();

  rows.forEach((row) => {
    const rmName = cleanText(row.RM_NAME || row.RM_Name || row.rm_name) || "Unknown RM";
    const key = normalizeText(rmName);
    const month = getMonthNumber(row);
    const amount = toNumber(row["AMOUNT(USD)"] || row.AMOUNT_USD || row.amount_usd);
    const branchKey = getBranchKey(row);

    if (!grouped.has(key)) {
      grouped.set(key, {
        id: key,
        name: rmName,
        rmCode: cleanText(row.RM_CODE || row.RM_Code || ""),
        productType: cleanText(row.PRODUCT_TYPE || ""),
        branches: new Set(),
        rowCount: 0,
        mtdActual: 0,
        ytdActual: 0,
        totalActual: 0,
        monthlyTarget: targetMap.get(key) || 0,
      });
    }

    const person = grouped.get(key);
    person.branches.add(branchKey);
    person.rowCount += 1;
    person.totalActual += amount;

    if (month === CURRENT_MONTH) person.mtdActual += amount;
    if (month > 0 && month <= CURRENT_MONTH) person.ytdActual += amount;
  });

  return Array.from(grouped.values())
    .map((person) => ({
      ...person,
      branch: Array.from(person.branches).join(", "),
      yearlyTarget: person.monthlyTarget * CURRENT_MONTH,
      monthlyAchievement: getAchievement(person.mtdActual, person.monthlyTarget),
      yearlyAchievement: getAchievement(
        person.ytdActual,
        person.monthlyTarget * CURRENT_MONTH
      ),
      image: `/images/${person.name}.jpg`,
    }))
    .sort((a, b) => b.yearlyAchievement - a.yearlyAchievement);
};

const buildBranchPerformance = (dataRows, targetRows) => {
  const targetMap = buildTargetMap(targetRows);
  const grouped = new Map();

  dataRows.forEach((row) => {
    const branchKey = getBranchKey(row);
    const rmName = normalizeText(row.RM_NAME || row.RM_Name || row.rm_name);
    const month = getMonthNumber(row);
    const amount = toNumber(row["AMOUNT(USD)"] || row.AMOUNT_USD || row.amount_usd);

    if (!grouped.has(branchKey)) {
      grouped.set(branchKey, {
        branchKey,
        rmNames: new Set(),
        mtdActual: 0,
        ytdActual: 0,
        totalActual: 0,
        rowCount: 0,
      });
    }

    const branch = grouped.get(branchKey);
    if (rmName) branch.rmNames.add(rmName);
    branch.rowCount += 1;
    branch.totalActual += amount;

    if (month === CURRENT_MONTH) branch.mtdActual += amount;
    if (month > 0 && month <= CURRENT_MONTH) branch.ytdActual += amount;
  });

  return Array.from(grouped.values())
    .map((branch) => {
      const monthlyTarget = Array.from(branch.rmNames).reduce(
        (sum, rmName) => sum + (targetMap.get(rmName) || 0),
        0
      );
      const yearlyTarget = monthlyTarget * CURRENT_MONTH;

      return {
        ...branch,
        rmCount: branch.rmNames.size,
        monthlyTarget,
        yearlyTarget,
        monthlyAchievement: getAchievement(branch.mtdActual, monthlyTarget),
        yearlyAchievement: getAchievement(branch.ytdActual, yearlyTarget),
      };
    })
    .sort((a, b) => b.yearlyAchievement - a.yearlyAchievement);
};

const buildSummary = (people) => {
  const monthlyTarget = people.reduce((sum, item) => sum + item.monthlyTarget, 0);
  const mtdActual = people.reduce((sum, item) => sum + item.mtdActual, 0);
  const yearlyTarget = people.reduce((sum, item) => sum + item.yearlyTarget, 0);
  const ytdActual = people.reduce((sum, item) => sum + item.ytdActual, 0);

  return {
    monthlyTarget,
    mtdActual,
    monthlyAchievement: getAchievement(mtdActual, monthlyTarget),
    yearlyTarget,
    ytdActual,
    yearlyAchievement: getAchievement(ytdActual, yearlyTarget),
    gap: ytdActual - yearlyTarget,
  };
};

function GaugeChart({ achievement }) {
  const angle = getGaugeNeedleAngle(achievement);
  const theme = getTheme(achievement);

  return (
    <div className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 260 170" className="h-36 w-56 max-w-full overflow-visible">
        <path d="M 35 125 A 95 95 0 0 1 225 125" fill="none" stroke="#e5e7eb" strokeWidth="28" strokeLinecap="butt" />
        <path d="M 35 125 A 95 95 0 0 1 78 48" fill="none" stroke="#16a34a" strokeWidth="28" strokeLinecap="butt" />
        <path d="M 78 48 A 95 95 0 0 1 130 30" fill="none" stroke="#a3e635" strokeWidth="28" strokeLinecap="butt" />
        <path d="M 130 30 A 95 95 0 0 1 182 48" fill="none" stroke="#facc15" strokeWidth="28" strokeLinecap="butt" />
        <path d="M 182 48 A 95 95 0 0 1 213 89" fill="none" stroke="#fb923c" strokeWidth="28" strokeLinecap="butt" />
        <path d="M 213 89 A 95 95 0 0 1 225 125" fill="none" stroke="#ef4444" strokeWidth="28" strokeLinecap="butt" />

        <text x="30" y="150" className="fill-slate-500 text-xs font-bold">0%</text>
        <text x="122" y="18" className="fill-slate-500 text-xs font-bold">50%</text>
        <text x="214" y="150" className="fill-slate-500 text-xs font-bold">100%</text>

        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "130px 125px" }}>
          <line x1="130" y1="125" x2="130" y2="47" stroke="#0f2a4f" strokeWidth="9" strokeLinecap="round" />
        </g>

        <circle cx="130" cy="125" r="12" fill="#0f2a4f" />
      </svg>

      <p className={`-mt-4 text-2xl font-extrabold ${theme.text}`}>
        {achievement.toFixed(1)}%
      </p>
    </div>
  );
}

function GaugeCard({ title, actualLabel, actual, targetLabel, target, achievement }) {
  const theme = getTheme(achievement);
  const status = getStatus(achievement);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/70">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-blue-600">
            {title}
          </p>
          <h2 className="mt-2 text-3xl font-black text-slate-950">
            {achievement.toFixed(1)}%
          </h2>
          <p className={`mt-3 inline-flex rounded-xl border px-3 py-2 text-sm font-bold ${theme.badge}`}>
            {status}
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-bold uppercase text-slate-500">{actualLabel}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-950">{money(actual)}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-bold uppercase text-slate-500">{targetLabel}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-950">{money(target)}</p>
            </div>
          </div>
        </div>

        <GaugeChart achievement={achievement} />
      </div>
    </div>
  );
}

function SummaryCards({ summary, scopeLabel }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-bold text-slate-500">Scope</p>
        <p className="mt-2 text-xl font-extrabold text-slate-950">{scopeLabel}</p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-bold text-slate-500">Current Month</p>
        <p className="mt-2 text-xl font-extrabold text-blue-700">
          {monthNames[CURRENT_MONTH - 1]} ({CURRENT_MONTH})
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-bold text-slate-500">YTD Achievement</p>
        <p className={`mt-2 text-2xl font-extrabold ${getTheme(summary.yearlyAchievement).text}`}>
          {summary.yearlyAchievement.toFixed(1)}%
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-bold text-slate-500">YTD Gap</p>
        <p className={`mt-2 text-2xl font-extrabold ${summary.gap >= 0 ? "text-green-600" : "text-red-600"}`}>
          {summary.gap >= 0 ? "+" : ""}
          {money(summary.gap)}
        </p>
      </div>
    </div>
  );
}

function SalesRow({ person }) {
  const monthlyTheme = getTheme(person.monthlyAchievement);
  const yearlyTheme = getTheme(person.yearlyAchievement);

  return (
    <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/70 xl:grid-cols-[150px_1fr_250px_250px]">
      <div className="flex justify-center xl:justify-start">
        <img
          src={person.image}
          alt={person.name}
          className="h-28 w-28 rounded-full border-4 border-slate-100 object-cover shadow-md"
          onError={(event) => {
            event.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(person.name)}&background=2563eb&color=ffffff&size=256`;
          }}
        />
      </div>

      <div className="text-center xl:text-left">
        <p className="mb-2 inline-flex rounded-full bg-blue-50 px-3 py-1 text-sm font-bold text-blue-700">
          RM Code: {person.rmCode || "N/A"}
        </p>

        <h2 className="text-3xl font-extrabold text-slate-950">{person.name}</h2>
        <p className="mt-3 text-lg font-semibold text-slate-500">{person.branch}</p>
        <p className="mt-1 text-base text-slate-500">
          Rows: {person.rowCount} {person.productType ? `• ${person.productType}` : ""}
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-center">
        <p className="text-sm font-extrabold uppercase tracking-[0.15em] text-slate-500">
          Monthly Target
        </p>
        <GaugeChart achievement={person.monthlyAchievement} />
        <p className="mt-2 text-sm font-semibold text-slate-500">MTD Actual</p>
        <p className="text-xl font-extrabold text-slate-950">{money(person.mtdActual)}</p>
        <p className="text-sm text-slate-500">Target: {money(person.monthlyTarget)}</p>
        <p className={`mt-2 inline-flex rounded-lg border px-2 py-1 text-xs font-bold ${monthlyTheme.badge}`}>
          {getStatus(person.monthlyAchievement)}
        </p>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 text-center">
        <p className="text-sm font-extrabold uppercase tracking-[0.15em] text-slate-500">
          Yearly Target
        </p>
        <GaugeChart achievement={person.yearlyAchievement} />
        <p className="mt-2 text-sm font-semibold text-slate-500">YTD Actual</p>
        <p className="text-xl font-extrabold text-slate-950">{money(person.ytdActual)}</p>
        <p className="text-sm text-slate-500">Target: {money(person.yearlyTarget)}</p>
        <p className={`mt-2 inline-flex rounded-lg border px-2 py-1 text-xs font-bold ${yearlyTheme.badge}`}>
          {getStatus(person.yearlyAchievement)}
        </p>
      </div>
    </div>
  );
}

function BranchSection({ branchRows, selectedBranch, setSelectedBranch }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-200/70">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-[0.25em] text-blue-600">
            By Branch
          </p>
          <h2 className="mt-2 text-3xl font-black text-slate-950">
            Branch Performance Table
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Select a branch using Code + Branch. The dashboard above will recalculate only for that branch.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={selectedBranch}
            onChange={(event) => setSelectedBranch(event.target.value)}
            className="h-12 min-w-64 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
          >
            <option value="ALL">ALL - Full Sales</option>
            {branchRows.map((branch) => (
              <option key={branch.branchKey} value={branch.branchKey}>
                {branch.branchKey}
              </option>
            ))}
          </select>

          <button
            onClick={() => setSelectedBranch("ALL")}
            className="h-12 rounded-2xl border border-slate-300 px-5 text-sm font-extrabold text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-y-2 text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2">Code - Branch</th>
              <th className="px-4 py-2">RM Count</th>
              <th className="px-4 py-2">MTD Actual</th>
              <th className="px-4 py-2">Monthly Target</th>
              <th className="px-4 py-2">YTD Actual</th>
              <th className="px-4 py-2">Yearly Target</th>
              <th className="px-4 py-2">YTD %</th>
            </tr>
          </thead>

          <tbody>
            {branchRows.map((branch) => {
              const selected = selectedBranch === branch.branchKey;
              const theme = getTheme(branch.yearlyAchievement);

              return (
                <tr
                  key={branch.branchKey}
                  onClick={() => setSelectedBranch(branch.branchKey)}
                  className={`cursor-pointer rounded-2xl ${selected ? "bg-blue-50" : "bg-slate-50 hover:bg-slate-100"}`}
                >
                  <td className="rounded-l-2xl px-4 py-4 font-extrabold text-slate-950">
                    {branch.branchKey}
                  </td>
                  <td className="px-4 py-4 font-semibold text-slate-600">{branch.rmCount}</td>
                  <td className="px-4 py-4 font-semibold text-slate-600">{money(branch.mtdActual)}</td>
                  <td className="px-4 py-4 font-semibold text-slate-600">{money(branch.monthlyTarget)}</td>
                  <td className="px-4 py-4 font-semibold text-slate-600">{money(branch.ytdActual)}</td>
                  <td className="px-4 py-4 font-semibold text-slate-600">{money(branch.yearlyTarget)}</td>
                  <td className="rounded-r-2xl px-4 py-4">
                    <span className={`inline-flex rounded-lg border px-3 py-1 text-xs font-extrabold ${theme.badge}`}>
                      {branch.yearlyAchievement.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
        <h1 className="text-2xl font-black text-slate-950">Loading Sales Performance</h1>
        <p className="mt-2 text-slate-500">Reading data from Google Sheet...</p>
      </div>
    </div>
  );
}

function ErrorState({ message }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <div className="max-w-2xl rounded-3xl border border-red-200 bg-white p-8 shadow-lg">
        <p className="text-sm font-extrabold uppercase tracking-[0.25em] text-red-600">
          Connection Error
        </p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">
          Cannot load Google Sheet data
        </h1>
        <p className="mt-4 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">
          {message}
        </p>
        <p className="mt-4 text-sm text-slate-600">
          Check that Vercel has the environment variable named VITE_SHEET_API_URL and that the value is the Apps Script Web App URL ending with /exec.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [dataRows, setDataRows] = useState([]);
  const [targetRows, setTargetRows] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const branchSectionRef = useRef(null);

  useEffect(() => {
    async function loadSheetData() {
      try {
        if (!SHEET_API_URL) {
          throw new Error("Missing VITE_SHEET_API_URL. Add it in Vercel Environment Variables before deployment.");
        }

        const response = await fetch(SHEET_API_URL, { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`API returned ${response.status}. Make sure your Apps Script deployment is a Web App with access set to Anyone.`);
        }

        const payload = await response.json();

        if (payload.ok === false) {
          throw new Error(payload.message || "Apps Script returned an error.");
        }

        setDataRows(Array.isArray(payload.data) ? payload.data : []);
        setTargetRows(Array.isArray(payload.target) ? payload.target : []);
      } catch (err) {
        setError(err.message || "Unknown error");
      } finally {
        setLoading(false);
      }
    }

    loadSheetData();
  }, []);

  const branchRows = useMemo(
    () => buildBranchPerformance(dataRows, targetRows),
    [dataRows, targetRows]
  );

  const people = useMemo(
    () => buildRmPerformance(dataRows, targetRows, selectedBranch),
    [dataRows, targetRows, selectedBranch]
  );

  const summary = useMemo(() => buildSummary(people), [people]);

  const scopeLabel = selectedBranch === "ALL" ? "Full Sales" : selectedBranch;

  const goFull = () => {
    setSelectedBranch("ALL");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goByBranch = () => {
    branchSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 p-5 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <img
                src={LOGO_PATH}
                alt="Company Logo"
                className="h-full w-full object-contain p-2"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                  event.currentTarget.parentElement.textContent = "SP";
                }}
              />
            </div>

            <div>
              <p className="text-sm font-extrabold uppercase tracking-[0.25em] text-blue-600">
                Sales Performance
              </p>
              <h1 className="mt-1 text-4xl font-black tracking-tight text-slate-950 md:text-6xl">
                Dashboard
              </h1>
              <p className="mt-2 text-sm text-slate-500 md:text-base">
                Data source: Google Sheet tabs Data and Target.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={goFull}
              className={`rounded-2xl px-6 py-3 text-sm font-extrabold shadow-sm ${
                selectedBranch === "ALL"
                  ? "bg-blue-700 text-white shadow-blue-200"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Full
            </button>
            <button
              onClick={goByBranch}
              className="rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              By Branch
            </button>
          </div>
        </div>

        <SummaryCards summary={summary} scopeLabel={scopeLabel} />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <GaugeCard
            title="Monthly Target Gauge"
            actualLabel="MTD Actual"
            actual={summary.mtdActual}
            targetLabel="Monthly Target"
            target={summary.monthlyTarget}
            achievement={summary.monthlyAchievement}
          />

          <GaugeCard
            title="Yearly Target Gauge"
            actualLabel="YTD Actual"
            actual={summary.ytdActual}
            targetLabel={`Yearly Target (${CURRENT_MONTH} Months)`}
            target={summary.yearlyTarget}
            achievement={summary.yearlyAchievement}
          />
        </div>

        <div className="rounded-3xl border border-blue-100 bg-blue-50 p-5 text-sm font-semibold text-blue-900">
          Monthly Target uses current month only: MTD Actual = AMOUNT(USD) where Month = {CURRENT_MONTH}. Yearly Target = Monthly Target × {CURRENT_MONTH}, and YTD Actual = AMOUNT(USD) where Month ≤ {CURRENT_MONTH}.
        </div>

        <div className="space-y-6">
          {people.length > 0 ? (
            people.map((person) => <SalesRow key={person.id} person={person} />)
          ) : (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <h2 className="text-2xl font-black text-slate-950">No data found</h2>
              <p className="mt-2 text-slate-500">
                Check your Data sheet rows and make sure RM_NAME, Month, and AMOUNT(USD) are filled.
              </p>
            </div>
          )}
        </div>

        <div ref={branchSectionRef}>
          <BranchSection
            branchRows={branchRows}
            selectedBranch={selectedBranch}
            setSelectedBranch={setSelectedBranch}
          />
        </div>
      </div>
    </div>
  );
}

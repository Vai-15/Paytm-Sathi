"use client";

import { Area, CartesianGrid, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hourLabel, inr, pct } from "../lib/format";

export type Series = { date: string; revenue: number; baseline: number }[];
export type Heatmap = { hour: number; averageRevenue: number }[][];
export type Mix = { new: number; repeat: number; repeatSharePct: number; retentionPct: number | null };
const shortDate = (date: string) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export function RevenueChart({ series }: { series: Series }) {
  return <section className="card chart-card">
    <div className="section-title"><div><h2>Revenue trend</h2><p>Successful payments over 30 days</p></div><span className="pill">30 days</span></div>
    <div className="revenue-chart" aria-label="Daily revenue with a four-week benchmark">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={series} margin={{ left: 0, right: 8, top: 12, bottom: 4 }}>
          <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#00A3E0" stopOpacity={.27}/><stop offset="100%" stopColor="#00A3E0" stopOpacity={.01}/></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#e8eef5" />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} fontSize={11} minTickGap={28} />
          <YAxis tickFormatter={(n: number) => n ? `₹${n / 1000}k` : "₹0"} width={45} tickLine={false} axisLine={false} fontSize={11} />
          <Tooltip labelFormatter={(v) => shortDate(String(v))} formatter={(v) => inr(Number(v))} />
          <Area type="monotone" dataKey="revenue" name="Revenue" fill="url(#chart-fill)" stroke="#007cac" strokeWidth={2.5} />
          <Line dataKey="baseline" name="Prior four-week daily average" stroke="#627995" strokeDasharray="5 5" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  </section>;
}

export function HourHeatmap({ grid }: { grid: Heatmap }) {
  const maximum = Math.max(1, ...grid.flat().map(cell => cell.averageRevenue));
  return <section className="card chart-card"><div className="section-title"><div><h2>Sales by day and hour</h2><p>Average revenue per slot</p></div><span className="pill">90 days</span></div>
    <div className="heat-scroll"><div className="heat-grid">
      <span />{grid[0].map(cell => <span key={cell.hour}>{cell.hour % 2 === 0 ? hourLabel(cell.hour) : ""}</span>)}
      {grid.map((row, i) => {
        const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i];
        return <div className="heat-row" key={day}><span>{day}</span>{row.map(cell => <span className="heat-cell" tabIndex={0} key={cell.hour} title={`${day} ${hourLabel(cell.hour)} · ${inr(cell.averageRevenue)}`} aria-label={`${day} ${hourLabel(cell.hour)}, ${inr(cell.averageRevenue)}`} style={{ background: `rgba(0, 135, 186, ${.07 + .86 * cell.averageRevenue / maximum})` }} />)}</div>;
      })}
    </div></div>
    <div className="heat-legend">Lower <i /> Higher</div>
  </section>;
}

export function CustomerMix({ mix }: { mix: Mix }) {
  const chart = [{ name: "Repeat", value: mix.repeat, fill: "#007cac" }, { name: "New", value: mix.new, fill: "#bceafa" }];
  return <section className="card chart-card">
    <div className="section-title"><div><h2>Customer mix</h2><p>Last 30 complete days</p></div></div>
    <div className="mix">
      <div className="donut"><ResponsiveContainer width="100%" height="100%" minWidth={0}><PieChart><Pie data={chart} dataKey="value" nameKey="name" innerRadius="65%" outerRadius="88%" paddingAngle={2} /><Tooltip /></PieChart></ResponsiveContainer><strong>{pct(mix.repeatSharePct)}</strong></div>
      <div><p><i className="mix-dot repeat" />{mix.repeat} repeat</p><p><i className="mix-dot" />{mix.new} new</p><small>Prior-month retention {mix.retentionPct === null ? "—" : pct(mix.retentionPct)}</small></div>
    </div>
  </section>;
}

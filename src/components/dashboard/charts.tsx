"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { fmtI } from "@/lib/format";

/** Lazy-loaded charts — keeps the heavy `recharts` bundle off the dashboard's first paint. */

export function RevenueBar({ data }: { data: { lbl: string; total: number; today: boolean }[] }) {
  return (
    <ResponsiveContainer width="100%" height={140}>
      <BarChart data={data}>
        <XAxis dataKey="lbl" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
        <YAxis hide />
        <Tooltip
          formatter={(v) => [fmtI(Number(v)), "Revenue"]}
          contentStyle={{ fontSize: 11, borderRadius: 8, background: "#1e293b", border: "1px solid #334155", color: "#fff" }}
        />
        <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={36}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.today ? "#f59e0b" : "#64748b"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PaymentPie({ data }: { data: { name: string; value: number; fill: string }[] }) {
  return (
    <ResponsiveContainer width={120} height={120}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={50} innerRadius={28} strokeWidth={1}>
          {data.map((m, i) => (
            <Cell key={i} fill={m.fill} />
          ))}
        </Pie>
        <Tooltip formatter={(v) => fmtI(Number(v))} contentStyle={{ fontSize: 11, borderRadius: 8, background: "#1e293b", border: "1px solid #334155" }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

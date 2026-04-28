"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Send,
  Users,
  XCircle,
  TrendingUp,
  FileText,
  Globe,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";

interface AnalyticsData {
  totalApplied: number;
  interviews: number;
  offers: number;
  responseRate: number;
  interviewRate: number;
  rejectionRate: number;
  resumePerformance: { name: string; applications: number; interviews: number }[];
  sourceBreakdown: { name: string; value: number }[];
  statusDistribution: { name: string; value: number }[];
  weeklyTrend: { week: string; applications: number }[];
}

const COLORS = [
  "oklch(0.65 0.22 255)",
  "oklch(0.7 0.19 160)",
  "oklch(0.7 0.15 280)",
  "oklch(0.65 0.18 200)",
  "oklch(0.7 0.18 330)",
  "oklch(0.6 0.2 30)",
  "oklch(0.65 0.15 90)",
  "oklch(0.5 0.2 260)",
];

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  async function fetchAnalytics() {
    try {
      const res = await fetch("/api/analytics?detailed=true");
      if (res.ok) setData(await res.json());
      else {
        setData({
          totalApplied: 0,
          interviews: 0,
          offers: 0,
          responseRate: 0,
          interviewRate: 0,
          rejectionRate: 0,
          resumePerformance: [],
          sourceBreakdown: [],
          statusDistribution: [],
          weeklyTrend: [],
        });
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <BarChart3 className="h-10 w-10 text-muted-foreground mb-3" />
        <p className="text-sm">No analytics data available</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <PageHeader
        title="Analytics"
        description="Insights on your job search performance"
      />

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Applied"
          value={data.totalApplied}
          icon={Send}
        />
        <StatCard
          title="Response Rate"
          value={`${data.responseRate}%`}
          icon={TrendingUp}
          accentColor="text-cyan-400"
        />
        <StatCard
          title="Interview Rate"
          value={`${data.interviewRate}%`}
          icon={Users}
          accentColor="text-violet-400"
        />
        <StatCard
          title="Rejection Rate"
          value={`${data.rejectionRate}%`}
          icon={XCircle}
          accentColor="text-red-400"
        />
        <StatCard
          title="Interviews"
          value={data.interviews}
          icon={Users}
          accentColor="text-emerald-400"
        />
        <StatCard
          title="Offers"
          value={data.offers}
          icon={TrendingUp}
          accentColor="text-green-400"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Weekly Application Trend */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Weekly Applications</CardTitle>
          </CardHeader>
          <CardContent>
            {data.weeklyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={data.weeklyTrend}>
                  <defs>
                    <linearGradient id="colorApps" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="oklch(0.65 0.22 255)"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="95%"
                        stopColor="oklch(0.65 0.22 255)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.26 0.02 260)"
                  />
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 10, fill: "oklch(0.6 0.01 260)" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "oklch(0.6 0.01 260)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.16 0.015 260)",
                      border: "1px solid oklch(0.26 0.02 260)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="applications"
                    stroke="oklch(0.65 0.22 255)"
                    fillOpacity={1}
                    fill="url(#colorApps)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-xs text-muted-foreground">
                No data yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Distribution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {data.statusDistribution.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={data.statusDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {data.statusDistribution.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.16 0.015 260)",
                      border: "1px solid oklch(0.26 0.02 260)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-xs text-muted-foreground">
                No data yet
              </div>
            )}
            {data.statusDistribution.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2 justify-center">
                {data.statusDistribution.map((item, idx) => (
                  <div key={item.name} className="flex items-center gap-1 text-[10px]">
                    <div
                      className="h-2 w-2 rounded-full"
                      style={{ background: COLORS[idx % COLORS.length] }}
                    />
                    <span className="text-muted-foreground">
                      {item.name} ({item.value})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Resume Performance */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Resume Performance</CardTitle>
          </CardHeader>
          <CardContent>
            {data.resumePerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={data.resumePerformance}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.26 0.02 260)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 9, fill: "oklch(0.6 0.01 260)" }}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "oklch(0.6 0.01 260)" }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.16 0.015 260)",
                      border: "1px solid oklch(0.26 0.02 260)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="applications"
                    fill="oklch(0.65 0.22 255)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="interviews"
                    fill="oklch(0.7 0.19 160)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-xs text-muted-foreground">
                No data yet
              </div>
            )}
          </CardContent>
        </Card>

        {/* Source Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Job Sources</CardTitle>
          </CardHeader>
          <CardContent>
            {data.sourceBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={data.sourceBreakdown} layout="vertical">
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.26 0.02 260)"
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fill: "oklch(0.6 0.01 260)" }}
                  />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tick={{ fontSize: 10, fill: "oklch(0.6 0.01 260)" }}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.16 0.015 260)",
                      border: "1px solid oklch(0.26 0.02 260)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill="oklch(0.7 0.19 160)"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-xs text-muted-foreground">
                No data yet
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  Send,
  Users,
  TrendingUp,
  FileText,
  Search,
  ArrowRight,
  Clock,
} from "lucide-react";
import Link from "next/link";
import { StatCard } from "@/components/stat-card";
import { StatusBadge, MatchBadge } from "@/components/status-badge";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardStats {
  totalApplied: number;
  interviews: number;
  offers: number;
  responseRate: number;
  recentApplications: {
    id: string;
    company: string;
    role: string;
    status: string;
    score: number | null;
    appliedDate: string;
  }[];
  resumeCount: number;
  savedJobs: number;
}

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      const res = await fetch("/api/analytics");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      } else {
        // Set empty stats for first-time users
        setStats({
          totalApplied: 0,
          interviews: 0,
          offers: 0,
          responseRate: 0,
          recentApplications: [],
          resumeCount: 0,
          savedJobs: 0,
        });
      }
    } catch {
      setStats({
        totalApplied: 0,
        interviews: 0,
        offers: 0,
        responseRate: 0,
        recentApplications: [],
        resumeCount: 0,
        savedJobs: 0,
      });
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      <motion.div variants={item}>
        <PageHeader
          title="Dashboard"
          description="Your job application command center"
        />
      </motion.div>

      {/* Stats Grid */}
      <motion.div
        variants={item}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          title="Total Applied"
          value={stats?.totalApplied ?? 0}
          icon={Send}
          subtitle="applications sent"
        />
        <StatCard
          title="Interviews"
          value={stats?.interviews ?? 0}
          icon={Users}
          accentColor="text-violet-400"
        />
        <StatCard
          title="Offers"
          value={stats?.offers ?? 0}
          icon={TrendingUp}
          accentColor="text-emerald-400"
        />
        <StatCard
          title="Response Rate"
          value={`${stats?.responseRate ?? 0}%`}
          icon={Briefcase}
          accentColor="text-cyan-400"
        />
      </motion.div>

      {/* Quick Actions + Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent Applications */}
        <motion.div variants={item} className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-medium">
                Recent Applications
              </CardTitle>
              <Link href="/tracker">
                <Button variant="ghost" size="sm" className="text-xs">
                  View All <ArrowRight className="ml-1 h-3 w-3" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {stats?.recentApplications &&
              stats.recentApplications.length > 0 ? (
                <div className="space-y-3">
                  {stats.recentApplications.slice(0, 5).map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/30 px-4 py-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">{app.role}</span>
                        <span className="text-xs text-muted-foreground">
                          {app.company}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {app.score !== null && <MatchBadge score={app.score} />}
                        <StatusBadge status={app.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-3">
                    <Briefcase className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-sm font-medium">No applications yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Start by searching for jobs or uploading a resume
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Actions */}
        <motion.div variants={item}>
          <Card className="h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link href="/search" className="block">
                <button className="flex w-full items-center gap-3 rounded-lg border border-border/50 bg-muted/30 px-4 py-3 text-left transition-all hover:border-primary/30 hover:bg-primary/5">
                  <Search className="h-4 w-4 text-primary" />
                  <div>
                    <span className="text-sm font-medium block">Search Jobs</span>
                    <span className="text-xs text-muted-foreground">
                      Find matching opportunities
                    </span>
                  </div>
                </button>
              </Link>
              <Link href="/resumes" className="block">
                <button className="flex w-full items-center gap-3 rounded-lg border border-border/50 bg-muted/30 px-4 py-3 text-left transition-all hover:border-primary/30 hover:bg-primary/5">
                  <FileText className="h-4 w-4 text-emerald-400" />
                  <div>
                    <span className="text-sm font-medium block">Upload Resume</span>
                    <span className="text-xs text-muted-foreground">
                      Add PDF or DOCX resumes
                    </span>
                  </div>
                </button>
              </Link>
              <Link href="/tracker" className="block">
                <button className="flex w-full items-center gap-3 rounded-lg border border-border/50 bg-muted/30 px-4 py-3 text-left transition-all hover:border-primary/30 hover:bg-primary/5">
                  <Clock className="h-4 w-4 text-violet-400" />
                  <div>
                    <span className="text-sm font-medium block">View Tracker</span>
                    <span className="text-xs text-muted-foreground">
                      Track all applications
                    </span>
                  </div>
                </button>
              </Link>

              {/* Summary Stats */}
              <div className="mt-4 grid grid-cols-2 gap-2 pt-2">
                <div className="rounded-lg bg-muted/30 px-3 py-2 text-center">
                  <div className="text-lg font-bold">{stats?.resumeCount ?? 0}</div>
                  <div className="text-[10px] text-muted-foreground">Resumes</div>
                </div>
                <div className="rounded-lg bg-muted/30 px-3 py-2 text-center">
                  <div className="text-lg font-bold">{stats?.savedJobs ?? 0}</div>
                  <div className="text-[10px] text-muted-foreground">Saved Jobs</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}

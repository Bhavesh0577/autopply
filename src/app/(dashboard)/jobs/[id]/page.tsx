"use client";

import { useEffect, useState } from "react";
import { use } from "react";
import { ArrowLeft, ExternalLink, MapPin, Calendar, Zap, FileText } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { MatchBadge, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { format } from "date-fns";

interface JobDetail {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  source: string;
  description: string | null;
  applyLink: string | null;
  postedDate: string | null;
  matchScore: number | null;
  matchAnalysis: string | null;
  status: string;
}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetchJob();
  }, [id]);

  async function fetchJob() {
    try {
      const res = await fetch(`/api/jobs/${id}`);
      if (res.ok) {
        setJob(await res.json());
      }
    } catch {
      toast.error("Failed to load job");
    } finally {
      setLoading(false);
    }
  }

  async function handleApply() {
    setApplying(true);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: id }),
      });
      if (res.ok) {
        toast.success("Application created! Check your tracker.");
        fetchJob();
      } else {
        toast.error("Failed to create application");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setApplying(false);
    }
  }

  async function handleAutoApply() {
    setApplying(true);
    try {
      const res = await fetch("/api/auto-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: id }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("Auto-apply failed");
    } finally {
      setApplying(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-sm text-muted-foreground">Job not found</p>
        <Link href="/jobs" className="mt-4">
          <Button variant="outline">Back to Jobs</Button>
        </Link>
      </div>
    );
  }

  const analysis = job.matchAnalysis ? JSON.parse(job.matchAnalysis) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link href="/jobs">
          <Button variant="ghost" size="icon-sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <PageHeader title={job.title} description={job.company} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{job.title}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {job.company}
                  </p>
                </div>
                {job.matchScore !== null && (
                  <MatchBadge score={job.matchScore} className="text-xs" />
                )}
              </div>
              <div className="flex flex-wrap gap-3 mt-3">
                {job.location && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {job.location}
                  </span>
                )}
                {job.salary && (
                  <span className="text-xs text-emerald-400">{job.salary}</span>
                )}
                {job.postedDate && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(job.postedDate), "MMM d, yyyy")}
                  </span>
                )}
                <Badge variant="outline" className="text-[10px]">
                  {job.source}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm prose-invert max-w-none">
                <h4 className="text-sm font-medium mb-2">Job Description</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {job.description}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Actions */}
          <Card>
            <CardContent className="p-5 space-y-3">
              <Button
                onClick={handleApply}
                disabled={applying}
                className="w-full"
                size="lg"
              >
                {applying ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-2 h-4 w-4" />
                )}
                Save & Track Application
              </Button>
              <Button
                variant="outline"
                onClick={handleAutoApply}
                disabled={applying}
                className="w-full"
                size="lg"
              >
                <Zap className="mr-2 h-4 w-4" />
                Auto Apply
              </Button>
              {job.applyLink && (
                <a
                  href={job.applyLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Button variant="secondary" className="w-full" size="lg">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open Job Page
                  </Button>
                </a>
              )}
            </CardContent>
          </Card>

          {/* Match Analysis */}
          {analysis && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Match Analysis</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">
                    Why it matches
                  </p>
                  <p className="text-sm">{analysis.whyMatches}</p>
                </div>
                {analysis.missingSkills?.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">
                      Missing Skills
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {analysis.missingSkills.map((skill: string) => (
                        <Badge
                          key={skill}
                          variant="outline"
                          className="text-[10px] text-red-300 bg-red-500/10 border-red-500/20"
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Loader2Icon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

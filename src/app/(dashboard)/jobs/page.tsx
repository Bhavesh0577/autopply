"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Search, MapPin, Bookmark, ExternalLink, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MatchBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { toast } from "sonner";

interface Job {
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
  status: string;
}

const sourceColors: Record<string, string> = {
  perplexity: "bg-pink-500/10 text-pink-300 border-pink-500/20",
  remotive: "bg-blue-500/10 text-blue-300 border-blue-500/20",
  remoteok: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  arbeitnow: "bg-cyan-500/10 text-cyan-300 border-cyan-500/20",
  adzuna: "bg-orange-500/10 text-orange-300 border-orange-500/20",
  findwork: "bg-amber-500/10 text-amber-300 border-amber-500/20",
  greenhouse: "bg-green-500/10 text-green-300 border-green-500/20",
  lever: "bg-violet-500/10 text-violet-300 border-violet-500/20",
};

function getSourceColor(source: string) {
  if (source.startsWith("perplexity")) return sourceColors.perplexity;
  return sourceColors[source] || "";
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("q", searchQuery);
      if (sourceFilter !== "all") params.set("source", sourceFilter);
      params.set("sort", sortBy);
      const res = await fetch(`/api/jobs?${params}`);
      if (res.ok) {
        const data = await res.json();
        setJobs(data);
      }
    } catch {
      toast.error("Failed to load jobs");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, sourceFilter, sortBy]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const saveJob = async (jobId: string) => {
    try {
      await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "saved" }),
      });
      toast.success("Job saved!");
      fetchJobs();
    } catch {
      toast.error("Failed to save job");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Jobs" description="Browse and manage job listings">
        <Link href="/search">
          <Button size="default">
            <Search className="mr-2 h-3.5 w-3.5" />
            Search New Jobs
          </Button>
        </Link>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by title, company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="perplexity">Perplexity Web</SelectItem>
            <SelectItem value="remotive">Remotive</SelectItem>
            <SelectItem value="remoteok">Remote OK</SelectItem>
            <SelectItem value="arbeitnow">Arbeitnow</SelectItem>
            <SelectItem value="adzuna">Adzuna</SelectItem>
            <SelectItem value="findwork">Findwork</SelectItem>
            <SelectItem value="greenhouse">Greenhouse</SelectItem>
            <SelectItem value="lever">Lever</SelectItem>
            <SelectItem value="career">Career Pages</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Newest First</SelectItem>
            <SelectItem value="score">Match Score</SelectItem>
            <SelectItem value="company">Company</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Jobs Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-52 rounded-xl" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Search className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No jobs found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try searching for new jobs or adjusting your filters
            </p>
            <Link href="/search" className="mt-4">
              <Button size="default">Search Jobs</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {jobs.map((job, idx) => (
            <motion.div
              key={job.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card className="group h-full transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                <CardContent className="flex h-full flex-col p-5">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex-1 min-w-0">
                      <Link href={`/jobs/${job.id}`}>
                        <h3 className="text-sm font-semibold leading-tight hover:text-primary transition-colors line-clamp-2">
                          {job.title}
                        </h3>
                      </Link>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {job.company}
                      </p>
                    </div>
                    {job.matchScore !== null && (
                      <MatchBadge score={job.matchScore} />
                    )}
                  </div>

                  {/* Details */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {job.location && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        <MapPin className="h-2.5 w-2.5" />
                        {job.location}
                      </span>
                    )}
                    {job.salary && (
                      <span className="text-[10px] text-emerald-400">
                        {job.salary}
                      </span>
                    )}
                  </div>

                  {/* Description preview */}
                  <p className="text-xs text-muted-foreground line-clamp-3 flex-1 mb-3">
                    {job.description}
                  </p>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-2 border-t border-border/50">
                    <Badge
                      variant="outline"
                      className={`text-[9px] ${getSourceColor(job.source)}`}
                    >
                      {job.source}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => saveJob(job.id)}
                      >
                        <Bookmark className="h-3 w-3" />
                      </Button>
                      {job.applyLink && (
                        <a
                          href={job.applyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button variant="ghost" size="icon-xs">
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

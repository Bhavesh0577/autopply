"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search, MapPin, Loader2, Bookmark, ExternalLink, Bot } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MatchBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import { toast } from "sonner";

interface SearchResult {
  id?: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  source: string;
  description: string;
  applyLink: string;
  postedDate: string;
  matchScore?: number;
}

const sources = [
  { value: "all", label: "All Sources" },
  { value: "perplexity", label: "Perplexity Web" },
  { value: "remotive", label: "Remotive" },
  { value: "remoteok", label: "Remote OK" },
  { value: "arbeitnow", label: "Arbeitnow" },
  { value: "adzuna", label: "Adzuna" },
  { value: "findwork", label: "Findwork" },
  { value: "greenhouse", label: "Greenhouse" },
  { value: "lever", label: "Lever" },
];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [source, setSource] = useState("all");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [agentRunning, setAgentRunning] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch() {
    if (!query.trim()) {
      toast.error("Please enter a search query");
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          location: location || undefined,
          sources: source === "all" ? undefined : [source],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setResults(data.jobs || []);
        toast.success(`Found ${data.jobs?.length || 0} jobs`);
      }
    } catch {
      toast.error("Search failed");
    } finally {
      setLoading(false);
    }
  }

  async function saveJob(job: SearchResult) {
    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(job),
      });
      if (res.ok) {
        const saved = await res.json();
        toast.success("Job saved!");
        // Update results to show saved state
        setResults((prev) =>
          prev.map((j) =>
            j.title === job.title && j.company === job.company
              ? { ...j, id: saved.id }
              : j
          )
        );
      }
    } catch {
      toast.error("Failed to save job");
    }
  }

  async function runAgent() {
    if (!query.trim()) {
      toast.error("Enter a search query before starting the agent");
      return;
    }

    setAgentRunning(true);
    try {
      const res = await fetch("/api/auto-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          location: location || undefined,
          sources: source === "all" ? undefined : [source],
          maxApplications: 5,
          minMatchScore: 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Agent run failed");
        return;
      }

      toast.success(
        `Agent searched ${data.searched || 0} jobs and attempted ${data.attempted || 0} applications`
      );
    } catch {
      toast.error("Agent run failed");
    } finally {
      setAgentRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search Jobs"
        description="Find opportunities across multiple job platforms"
      />

      {/* Search Form */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Job title, skills, or keywords..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-9"
              />
            </div>
            <div className="relative flex-1 sm:max-w-[200px]">
              <MapPin className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Location..."
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-9"
              />
            </div>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sources.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleSearch} disabled={loading} size="lg">
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="mr-2 h-4 w-4" />
              )}
              Search
            </Button>
            <Button
              onClick={runAgent}
              disabled={agentRunning || loading}
              size="lg"
              variant="secondary"
            >
              {agentRunning ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Bot className="mr-2 h-4 w-4" />
              )}
              Run Agent
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Searching across job platforms...
            </p>
          </div>
        </div>
      ) : results.length > 0 ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {results.length} results found
          </p>
          {results.map((job, idx) => (
            <motion.div
              key={`${job.company}-${job.title}-${idx}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
            >
              <Card className="transition-all hover:border-primary/30">
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold">{job.title}</h3>
                      {job.matchScore !== undefined && job.matchScore > 0 && (
                        <MatchBadge score={job.matchScore} />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {job.company} • {job.location}
                    </p>
                    {job.salary && (
                      <p className="text-xs text-emerald-400 mt-0.5">
                        {job.salary}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {job.description}
                    </p>
                    <Badge
                      variant="outline"
                      className="mt-2 text-[9px]"
                    >
                      {job.source}
                    </Badge>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => saveJob(job)}
                    >
                      <Bookmark className="mr-1 h-3 w-3" />
                      Save
                    </Button>
                    {job.applyLink && (
                      <a
                        href={job.applyLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button variant="default" size="sm">
                          <ExternalLink className="mr-1 h-3 w-3" />
                          Apply
                        </Button>
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : searched ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Search className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No results found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try different keywords or broaden your search
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Search className="h-10 w-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm font-medium">Ready to search</p>
            <p className="text-xs text-muted-foreground mt-1">
              Enter keywords like &quot;React Developer&quot; or &quot;Backend Engineer&quot;
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

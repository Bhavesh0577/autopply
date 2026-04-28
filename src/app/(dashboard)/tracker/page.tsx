"use client";

import { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge, MatchBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";

interface Application {
  id: string;
  company: string;
  role: string;
  source: string;
  status: string;
  score: number | null;
  appliedDate: string;
  jobLink: string | null;
  salary: string | null;
  notes: string | null;
  resume: { name: string } | null;
  timeline: { id: string; status: string; note: string | null; createdAt: string }[];
}

const statuses = [
  "All",
  "Saved",
  "Applied",
  "Viewed",
  "Interview",
  "Rejected",
  "Ghosted",
  "Offer",
  "Accepted",
];

export default function TrackerPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("date");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notesDialog, setNotesDialog] = useState<Application | null>(null);
  const [noteText, setNoteText] = useState("");

  useEffect(() => {
    fetchApplications();
  }, []);

  async function fetchApplications() {
    try {
      const res = await fetch("/api/applications");
      if (res.ok) setApplications(await res.json());
    } catch {
      toast.error("Failed to load applications");
    } finally {
      setLoading(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    try {
      await fetch(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      toast.success(`Status updated to ${status}`);
      fetchApplications();
    } catch {
      toast.error("Failed to update status");
    }
  }

  async function saveNotes() {
    if (!notesDialog) return;
    try {
      await fetch(`/api/applications/${notesDialog.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: noteText }),
      });
      toast.success("Notes saved");
      setNotesDialog(null);
      fetchApplications();
    } catch {
      toast.error("Failed to save notes");
    }
  }

  async function exportCSV() {
    try {
      const res = await fetch("/api/applications/export");
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `applications-${format(new Date(), "yyyy-MM-dd")}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("CSV exported!");
      }
    } catch {
      toast.error("Export failed");
    }
  }

  const filtered = useMemo(() => {
    let result = applications;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (a) =>
          a.company.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== "All") {
      result = result.filter((a) => a.status === statusFilter);
    }
    if (sortBy === "date") {
      result.sort(
        (a, b) =>
          new Date(b.appliedDate).getTime() - new Date(a.appliedDate).getTime()
      );
    } else if (sortBy === "score") {
      result.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    } else if (sortBy === "company") {
      result.sort((a, b) => a.company.localeCompare(b.company));
    }
    return result;
  }, [applications, search, statusFilter, sortBy]);

  return (
    <div className="space-y-6">
      <PageHeader title="Application Tracker" description="Track every job application">
        <Button variant="outline" onClick={exportCSV}>
          <Download className="mr-2 h-3.5 w-3.5" />
          Export CSV
        </Button>
      </PageHeader>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search company or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SlidersHorizontal className="mr-2 h-3 w-3" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statuses.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Newest First</SelectItem>
            <SelectItem value="score">Match Score</SelectItem>
            <SelectItem value="company">Company A-Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Applications List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <SlidersHorizontal className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No applications found</p>
            <p className="text-xs text-muted-foreground mt-1">
              {applications.length === 0
                ? "Start applying to jobs to see them here"
                : "Try adjusting your filters"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="space-y-2"
        >
          {filtered.map((app) => (
            <Card key={app.id} className="transition-all hover:border-primary/20">
              <CardContent className="p-0">
                {/* Main Row */}
                <div className="flex items-center gap-3 px-4 py-3">
                  <button
                    onClick={() =>
                      setExpandedId(expandedId === app.id ? null : app.id)
                    }
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    {expandedId === app.id ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">
                        {app.role}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        at {app.company}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-muted-foreground">
                        {format(new Date(app.appliedDate), "MMM d, yyyy")}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        • {app.source}
                      </span>
                      {app.resume && (
                        <span className="text-[10px] text-primary">
                          • {app.resume.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {app.score !== null && <MatchBadge score={app.score} />}
                    <Select
                      value={app.status}
                      onValueChange={(v) => updateStatus(app.id, v)}
                    >
                      <SelectTrigger className="w-auto h-auto p-0 border-0 bg-transparent">
                        <StatusBadge status={app.status} />
                      </SelectTrigger>
                      <SelectContent>
                        {statuses.slice(1).map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setNotesDialog(app);
                        setNoteText(app.notes || "");
                      }}
                    >
                      <MessageSquare className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {/* Expanded Timeline */}
                {expandedId === app.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="border-t border-border/50 px-4 py-3 bg-muted/20"
                  >
                    <div className="ml-7 space-y-2">
                      {app.salary && (
                        <p className="text-xs">
                          <span className="text-muted-foreground">Salary:</span>{" "}
                          <span className="text-emerald-400">{app.salary}</span>
                        </p>
                      )}
                      {app.notes && (
                        <p className="text-xs">
                          <span className="text-muted-foreground">Notes:</span>{" "}
                          {app.notes}
                        </p>
                      )}
                      {app.timeline.length > 0 && (
                        <div className="mt-2">
                          <p className="text-[10px] font-medium text-muted-foreground mb-1">
                            Timeline
                          </p>
                          <div className="space-y-1">
                            {app.timeline.map((event) => (
                              <div
                                key={event.id}
                                className="flex items-center gap-2 text-xs"
                              >
                                <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                                <StatusBadge status={event.status} />
                                <span className="text-muted-foreground">
                                  {format(
                                    new Date(event.createdAt),
                                    "MMM d, h:mm a"
                                  )}
                                </span>
                                {event.note && (
                                  <span className="text-muted-foreground">
                                    — {event.note}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </CardContent>
            </Card>
          ))}
        </motion.div>
      )}

      {/* Notes Dialog */}
      <Dialog
        open={notesDialog !== null}
        onOpenChange={(open) => !open && setNotesDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Notes — {notesDialog?.role} at {notesDialog?.company}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add notes about this application..."
            rows={5}
          />
          <Button onClick={saveNotes}>Save Notes</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

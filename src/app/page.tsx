"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  FileText,
  FileUp,
  HardDrive,
  Home,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import type {
  ApplicationRecord,
  AppSettings,
  EmailLogRecord,
  JobPreferences,
  JobRecord,
  ResumeEvaluation,
  SystemStatus,
  UserProfile,
} from "@/lib/types";
import { JobsView } from "@/components/JobsView";
import { PipelineEmailView } from "@/components/PipelineEmailView";
import { ProfileView } from "@/components/ProfileView";
import { SettingsView } from "@/components/SettingsView";
import { StartupSetupModal } from "@/components/StartupSetupModal";
import { TailorView } from "@/components/TailorView";
import {
  getFirebaseAuth,
  isFirebaseConfigured,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  type User,
} from "@/lib/firebase";
import { loadCloudSnapshot, saveCloudSnapshot } from "@/lib/cloud-sync";

type TabId = "dashboard" | "profile" | "jobs" | "tailor" | "pipeline" | "settings";

export default function HomePage() {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [evaluation, setEvaluation] = useState<ResumeEvaluation | null>(null);
  const [preferences, setPreferences] = useState<JobPreferences | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [emails, setEmails] = useState<EmailLogRecord[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [selectedTailorJobId, setSelectedTailorJobId] = useState<number | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncState, setSyncState] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [sRes, pRes, prRes, jRes, eRes, sysRes] = await Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/preferences").then((r) => r.json()),
      fetch("/api/jobs").then((r) => r.json()),
      fetch("/api/emails").then((r) => r.json()),
      fetch("/api/system/status").then((r) => r.json()),
    ]);
    setSettings(sRes.settings);
    setProfile(pRes.profile);
    setEvaluation(pRes.evaluation);
    setPreferences(prRes.preferences);
    setJobs(jRes.jobs || []);
    setApplications(jRes.applications || []);
    setEmails(eRes.emails || []);
    setSystemStatus(sysRes);
    if (sysRes?.needsOnboarding) {
      setShowSetupModal(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    const auth = getFirebaseAuth();
    if (!auth) return;
    return onAuthStateChanged(auth, async (u) => {
      setCloudUser(u);
      if (u) {
        setSyncState("syncing");
        setSyncMessage("Loading your saved cloud workspace...");
        try {
          const snap = await loadCloudSnapshot(u);
          if (snap) {
            await fetch("/api/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(snap),
            });
            await loadAll();
            setSyncState("synced");
            setSyncMessage("Restored your saved data from Google Cloud.");
          } else {
            setSyncState("synced");
            setSyncMessage("Signed in — click 'Save to Cloud' anytime to back up.");
          }
        } catch (err) {
          setSyncState("error");
          setSyncMessage(err instanceof Error ? err.message : "Could not load cloud backup.");
        }
      } else {
        setSyncState("idle");
        setSyncMessage(null);
      }
    });
  }, [loadAll]);

  async function handleGoogleSignIn() {
    try {
      setSyncState("syncing");
      setSyncMessage("Opening Google Sign-In...");
      await signInWithGoogle();
    } catch (err) {
      setSyncState("error");
      setSyncMessage(err instanceof Error ? err.message : "Google Sign-In failed.");
    }
  }

  async function handleCloudSave() {
    if (!cloudUser) return;
    try {
      setSyncState("syncing");
      setSyncMessage("Saving resume, jobs, tailored letters & emails to Google Cloud...");
      await saveCloudSnapshot(cloudUser, {
        profile,
        evaluation,
        preferences,
        jobs,
        applications,
        emails,
      });
      setSyncState("synced");
      setSyncMessage(`Saved at ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      setSyncState("error");
      setSyncMessage(err instanceof Error ? err.message : "Cloud save failed.");
    }
  }

  async function handleGoogleSignOut() {
    await signOutUser();
    setCloudUser(null);
    setSyncState("idle");
    setSyncMessage(null);
  }

  if (loading || !settings || !profile || !preferences) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600 gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        <span className="text-sm font-medium">Loading CareerPilot...</span>
      </div>
    );
  }

  const hasProfile = Boolean(profile.fullName || profile.experience.length > 0);
  const hasPrefs = preferences.targetRoles.length > 0;
  const evaluatedCount = jobs.filter((j) => j.fitScore !== null).length;
  const tailoredCount = applications.filter((a) => Boolean(a.tailoredResume)).length;
  const appliedCount = jobs.filter((j) =>
    ["applied", "interview", "offer"].includes(j.status)
  ).length;

  const atsScore = evaluation?.atsScore ?? evaluation?.overallScore ?? null;
  const ringCircumference = 2 * Math.PI * 22;
  const ringOffset =
    atsScore !== null
      ? ringCircumference - (Math.min(100, Math.max(0, atsScore)) / 100) * ringCircumference
      : ringCircumference;

  const topJobs = [...jobs]
    .sort((a, b) => (b.fitScore ?? -1) - (a.fitScore ?? -1))
    .slice(0, 4);

  const navItems: { id: TabId; label: string; shortLabel: string; icon: React.ElementType; badge?: string }[] = [
    { id: "dashboard", label: "Home", shortLabel: "Home", icon: Home },
    {
      id: "profile",
      label: "My Resume & Goals",
      shortLabel: "Resume",
      icon: FileText,
      badge: evaluation ? `${evaluation.overallScore}` : undefined,
    },
    {
      id: "jobs",
      label: "Find Jobs",
      shortLabel: "Jobs",
      icon: Briefcase,
      badge: jobs.length > 0 ? String(jobs.length) : undefined,
    },
    {
      id: "tailor",
      label: "Tailor & Export",
      shortLabel: "Tailor",
      icon: Wand2,
      badge: tailoredCount > 0 ? String(tailoredCount) : undefined,
    },
    {
      id: "pipeline",
      label: "Apply & Emails",
      shortLabel: "Pipeline",
      icon: MailCheck,
      badge: appliedCount > 0 ? String(appliedCount) : undefined,
    },
    { id: "settings", label: "Settings & AI", shortLabel: "Settings", icon: Settings },
  ];

  const steps = [
    {
      num: 1,
      title: "Upload / Evaluate Resume",
      done: hasProfile,
      active: !hasProfile,
      onClick: () => setTab("profile"),
    },
    {
      num: 2,
      title: "Set Job Goals",
      done: hasPrefs,
      active: hasProfile && !hasPrefs,
      onClick: () => setTab("profile"),
    },
    {
      num: 3,
      title: "Discover & Score Jobs",
      done: evaluatedCount > 0,
      active: hasProfile && hasPrefs && evaluatedCount === 0,
      onClick: () => setTab("jobs"),
    },
    {
      num: 4,
      title: "Tailor & Apply",
      done: appliedCount > 0 || tailoredCount > 0,
      active: evaluatedCount > 0 && tailoredCount === 0,
      onClick: () => setTab("tailor"),
    },
  ];

  const providerLabel =
    settings.aiProvider === "ollama"
      ? `Local Ollama · ${settings.ollamaModel}`
      : `${settings.aiProvider.toUpperCase()} · ${
          settings.aiProvider === "gemini"
            ? settings.geminiModel
            : settings.aiProvider === "openai"
            ? settings.openaiModel
            : settings.aiProvider === "anthropic"
            ? settings.anthropicModel
            : settings.openrouterModel
        }`;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between shrink-0 bg-white border-r border-slate-200 transition-all duration-200 ${
          sidebarCollapsed ? "w-[76px] p-3" : "w-[248px] p-4"
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between px-1.5">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              {!sidebarCollapsed && (
                <div className="truncate">
                  <div className="font-bold text-slate-900 text-sm leading-tight">CareerPilot</div>
                  <div className="text-[11px] text-slate-500">AI Job Command Center</div>
                </div>
              )}
            </div>
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
                  } py-2.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700 font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-indigo-600" : "text-slate-500"}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Local AI Status Pill */}
        <div className="pt-4 border-t border-slate-200">
          <button
            onClick={() => setTab("settings")}
            className={`w-full flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 transition ${
              sidebarCollapsed ? "justify-center p-2" : "px-3 py-2 text-left"
            }`}
            title={providerLabel}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-emerald-800 truncate">
                  {settings.aiProvider === "ollama" ? "Local Ollama · Free" : `${settings.aiProvider.toUpperCase()} API`}
                </div>
                <div className="text-[10px] text-emerald-700/80 truncate">{providerLabel}</div>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-slate-900 text-sm">CareerPilot</span>
        </div>
        <div className="flex items-center gap-1.5">
          {systemStatus && (
            <button
              onClick={() => setShowSetupModal(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-800 tabular-nums"
              title="Token usage & system check"
            >
              <Zap className="w-3 h-3 text-amber-500" />
              {systemStatus.tokenUsage.todayTokens.toLocaleString()}
            </button>
          )}
          <button
            onClick={() => setTab("settings")}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-800"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {settings.aiProvider === "ollama" ? "Ollama Free" : settings.aiProvider.toUpperCase()}
          </button>
        </div>
      </header>

      {/* Main Fluid Canvas */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8 overflow-y-auto max-w-[1360px] mx-auto w-full">
        {tab === "dashboard" && (
          <div className="space-y-6">
            {/* Welcoming Top Header with Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                  {profile.fullName
                    ? `Welcome back, ${profile.fullName.split(" ")[0]}`
                    : "Welcome to CareerPilot"}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Your local-first AI career workspace. Upload your resume, discover matching jobs,
                  tailor fact-verified resumes, and land interviews faster.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {systemStatus && (
                  <button
                    onClick={() => setShowSetupModal(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-2xs transition tabular-nums"
                    title="View token consumption, PC specs, and API limits"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    {systemStatus.tokenUsage.todayTokens.toLocaleString()} tokens today ·{" "}
                    {settings.aiProvider === "ollama"
                      ? "Free Local"
                      : `$${systemStatus.tokenUsage.todayCostUsd.toFixed(4)}`}
                  </button>
                )}
                <button
                  onClick={() => setTab("profile")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-medium shadow-2xs transition"
                >
                  <FileUp className="w-4 h-4 text-slate-600" />
                  Upload Resume
                </button>
                <button
                  onClick={() => setTab("jobs")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-xs transition"
                >
                  <Search className="w-4 h-4" />
                  Find Matching Jobs
                </button>
              </div>
            </div>

            {/* Always-Visible Storage Persistence & Google Cloud Sync Banner */}
            {systemStatus && (
              systemStatus.runtimeMode === "cloud_vercel" ? (
                cloudUser ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Cloud className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-bold text-sm text-emerald-900">
                          Google Cloud Backup Connected ({cloudUser.email})
                        </div>
                        <p className="text-emerald-800/90">
                          {syncMessage ||
                            "Your resume, tailored cover letters, jobs & applied count are saved in Firestore under your Google account."}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={handleCloudSave}
                        disabled={syncState === "syncing"}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold"
                      >
                        {syncState === "syncing" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Cloud className="w-3.5 h-3.5" />
                        )}
                        Save to Cloud
                      </button>
                      <button
                        onClick={handleGoogleSignOut}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-emerald-200 text-slate-700 font-semibold"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
                    <div className="flex items-start gap-3 flex-1 min-w-[240px]">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="font-bold text-sm text-amber-900">
                          Guest Session — Sign In with Google to Save Permanently
                        </div>
                        <p className="leading-relaxed">
                          Without signing in, uploaded resumes, tailored cover letters, and applied
                          counts are cleared when the browser/serverless session ends. Sign in with
                          Google to store everything permanently in Firebase (free Spark plan), or
                          use the <strong>Windows Desktop (.exe)</strong> for 100% offline local
                          storage.
                        </p>
                        {syncMessage && (
                          <p className="text-[11px] font-medium text-amber-800">{syncMessage}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={handleGoogleSignIn}
                      disabled={syncState === "syncing"}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
                    >
                      {syncState === "syncing" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Cloud className="w-3.5 h-3.5" />
                      )}
                      Sign in with Google
                    </button>
                  </div>
                )
              ) : (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HardDrive className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="truncate">
                      <strong>Permanent Local Storage Active:</strong> Auto-saved on your PC at{" "}
                      <code className="px-1.5 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900">
                        {systemStatus.storage.dataDir}
                      </code>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {cloudUser ? (
                      <>
                        <button
                          onClick={handleCloudSave}
                          disabled={syncState === "syncing"}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                        >
                          <Cloud className="w-3 h-3" />
                          Sync ({cloudUser.email?.split("@")[0]})
                        </button>
                        <button
                          onClick={handleGoogleSignOut}
                          className="text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                        >
                          Sign out
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={handleGoogleSignIn}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
                      >
                        <Cloud className="w-3 h-3" />
                        Optional Google Backup
                      </button>
                    )}
                  </div>
                </div>
              )
            )}

            {/* 4-Step Horizontal Progress Stepper */}
            <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {steps.map((s) => (
                  <button
                    key={s.num}
                    onClick={s.onClick}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                      s.done
                        ? "bg-emerald-50/60 border-emerald-200 hover:bg-emerald-50"
                        : s.active
                        ? "bg-indigo-50/70 border-indigo-300 ring-2 ring-indigo-100"
                        : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        s.done
                          ? "bg-emerald-600 text-white"
                          : s.active
                          ? "bg-indigo-600 text-white"
                          : "bg-white border border-slate-300 text-slate-500"
                      }`}
                    >
                      {s.done ? <Check className="w-4 h-4" /> : s.num}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        Step {s.num}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate">{s.title}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 4-Column KPI Summary Cards (with Circular ATS Progress Ring) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Resume ATS Score</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {atsScore !== null ? `${atsScore}/100` : "—"}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {atsScore !== null
                      ? atsScore >= 80
                        ? "Strong ATS readiness"
                        : "Improvements available"
                      : "Upload resume to score"}
                  </div>
                </div>
                <svg className="w-14 h-14 -rotate-90 shrink-0" viewBox="0 0 56 56">
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="5"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r="22"
                    fill="none"
                    stroke={atsScore !== null && atsScore >= 80 ? "#10B981" : "#4F46E5"}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-medium text-slate-500">Matching Jobs Found</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {jobs.length}
                </div>
                <div className="text-xs text-emerald-700 font-medium mt-1">
                  {evaluatedCount} AI-scored against your resume
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-medium text-slate-500">Tailored Resumes Ready</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {tailoredCount}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Fact-verified & ATS checked
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-medium text-slate-500">Active Applications</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {appliedCount}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {emails.length} email updates logged
                </div>
              </div>
            </div>

            {/* Always-Visible System Requirements, AI Setup & EXE/APK Guide */}
            {systemStatus && (
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Monitor className="w-4 h-4 text-indigo-600" />
                      System Requirements, AI Setup & Device Guide
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Shown on every load — everything needed to run CareerPilot locally on your PC
                      (EXE) and connect your phone (APK), with no cloud hosting required.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                        systemStatus.aiReady
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          systemStatus.aiReady ? "bg-emerald-500" : "bg-amber-500"
                        }`}
                      />
                      {systemStatus.aiReady ? "AI Ready" : "AI Setup Needed"}
                    </span>
                    <button
                      onClick={() => setShowSetupModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                    >
                      Configure AI / Token Guide
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {/* Your PC Detected */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <Cpu className="w-3.5 h-3.5 text-indigo-600" />
                      Your PC Detected
                    </div>
                    <div className="text-slate-700 font-medium truncate" title={systemStatus.hardware.cpuModel}>
                      {systemStatus.hardware.cpuModel}
                    </div>
                    <div className="text-slate-600 tabular-nums">
                      {systemStatus.hardware.cpuCores} Threads · {systemStatus.hardware.totalRamGb} GB RAM (
                      {systemStatus.hardware.freeRamGb} GB free) · {systemStatus.hardware.arch}
                    </div>
                    <div className={systemStatus.hardware.ollamaSuitable ? "text-emerald-700 font-medium" : "text-amber-700 font-medium"}>
                      {systemStatus.hardware.ollamaSuitable
                        ? `Ollama OK → ${systemStatus.hardware.recommendedModel}`
                        : "Use Cloud API Key (low RAM)"}
                    </div>
                  </div>

                  {/* Option 1: Free Local AI (Ollama) */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Option 1: Free Local AI (Ollama)
                    </div>
                    <div className="text-slate-600">
                      <strong>Min:</strong> 8 GB RAM, 4+ CPU cores (<code>llama3.2:3b</code>)
                    </div>
                    <div className="text-slate-600">
                      <strong>Best:</strong> 16 GB+ RAM, 8+ cores (<code>llama3.1:latest</code>)
                    </div>
                    <div className="text-slate-500">
                      Status:{" "}
                      <strong className={systemStatus.ollama.reachable ? "text-emerald-700" : "text-slate-700"}>
                        {systemStatus.ollama.reachable
                          ? `Connected (${systemStatus.ollama.installedModels.length} model${
                              systemStatus.ollama.installedModels.length === 1 ? "" : "s"
                            })`
                          : "Not running locally"}
                      </strong>
                    </div>
                  </div>

                  {/* Option 2: Cloud API Key */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      Option 2: API Key (Any PC)
                    </div>
                    <div className="text-slate-600">
                      Works on any PC with low RAM or no GPU. Fastest response (1–5s per action).
                    </div>
                    <div className="text-slate-600">
                      Supports <strong>Gemini (free tier)</strong>, OpenAI, Anthropic, OpenRouter.
                    </div>
                    <button
                      onClick={() => setTab("settings")}
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      Add or change API key →
                    </button>
                  </div>

                  {/* Windows EXE + Android APK */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                      Windows EXE + Android APK
                    </div>
                    <div className="text-slate-600">
                      No cloud server needed. Keep the Windows EXE open on the same Wi-Fi to use the
                      Android APK.
                    </div>
                    {systemStatus.lanUrls && systemStatus.lanUrls.length > 0 ? (
                      <div className="text-slate-700">
                        APK URL:{" "}
                        <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[11px]">
                          {systemStatus.lanUrls[0]}
                        </code>
                      </div>
                    ) : (
                      <div className="text-slate-500">Connect Wi-Fi to show LAN URL for APK.</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Split Main Workspace: Left (~65%) Recommended Jobs | Right (~35%) Quick Resume Health */}
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Top Recommended Jobs */}
              <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Top Recommended Jobs for Your Resume
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ranked by AI fit score and skill match across free public boards & ATS portals
                    </p>
                  </div>
                  <button
                    onClick={() => setTab("jobs")}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                  >
                    View all <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {topJobs.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <div className="w-11 h-11 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      No jobs discovered yet
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Click <strong>Find Matching Jobs</strong> to automatically scan Remotive,
                      Arbeitnow, Himalayas, and Greenhouse/Lever/Ashby company boards with zero API
                      keys.
                    </p>
                    <button
                      onClick={() => setTab("jobs")}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                    >
                      <Search className="w-3.5 h-3.5" />
                      Search Matching Jobs Now
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {topJobs.map((job) => (
                      <div
                        key={job.id}
                        className="p-4 sm:px-5 hover:bg-slate-50/80 transition flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 truncate">
                              {job.title}
                            </h3>
                            {job.fitScore !== null && (
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
                                  job.fitScore >= 80
                                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                    : job.fitScore >= 60
                                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    job.fitScore >= 80 ? "bg-emerald-500" : "bg-indigo-500"
                                  }`}
                                />
                                {job.fitScore}% Match
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span className="font-medium text-slate-700">{job.company}</span>
                            {job.location ? ` · ${job.location}` : ""}
                            {job.salary ? ` · ${job.salary}` : ""}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            setSelectedTailorJobId(job.id);
                            setTab("tailor");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          Tailor & Apply
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Quick Resume Health & Next Action */}
              <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">
                    Quick Resume Health
                  </h2>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {evaluation ? `${evaluation.overallScore}/100` : "Pending"}
                  </span>
                </div>

                {evaluation ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">{evaluation.verdict}</p>
                    {evaluation.issues.slice(0, 3).map((iss, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5"
                      >
                        <div className="font-semibold text-slate-900">{iss.section}</div>
                        <div className="text-slate-600">{iss.fix}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                      Start with your resume
                    </div>
                    <p>
                      Upload a PDF/DOCX resume or fill in the manual profile form. CareerPilot will
                      grade your ATS readiness and suggest improvements before you apply.
                    </p>
                  </div>
                )}

                <button
                  onClick={() => {
                    if (!hasProfile) setTab("profile");
                    else if (topJobs[0]) {
                      setSelectedTailorJobId(topJobs[0].id);
                      setTab("tailor");
                    } else setTab("jobs");
                  }}
                  className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  {!hasProfile
                    ? "Upload or Build My Resume →"
                    : topJobs[0]
                    ? "Tailor Top Match Now →"
                    : "Find Matching Jobs →"}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "profile" && (
          <ProfileView
            profile={profile}
            evaluation={evaluation}
            preferences={preferences}
            onProfileUpdated={(p, ev) => {
              setProfile(p);
              setEvaluation(ev);
            }}
            onPreferencesUpdated={(pr) => setPreferences(pr)}
            onGoToJobs={() => setTab("jobs")}
          />
        )}

        {tab === "jobs" && (
          <JobsView
            jobs={jobs}
            preferences={preferences}
            onRefresh={loadAll}
            onSelectForTailor={(jobId) => {
              setSelectedTailorJobId(jobId);
              setTab("tailor");
            }}
          />
        )}

        {tab === "tailor" && (
          <TailorView
            jobs={jobs}
            applications={applications}
            selectedJobId={selectedTailorJobId}
            onSelectJob={(id) => setSelectedTailorJobId(id)}
            onRefresh={loadAll}
            onGoToPipeline={() => setTab("pipeline")}
          />
        )}

        {tab === "pipeline" && (
          <PipelineEmailView
            jobs={jobs}
            applications={applications}
            emails={emails}
            onRefresh={loadAll}
            onOpenTailor={(jobId) => {
              setSelectedTailorJobId(jobId);
              setTab("tailor");
            }}
          />
        )}

        {tab === "settings" && (
          <SettingsView settings={settings} onSettingsUpdated={(s) => setSettings(s)} />
        )}
      </main>

      {/* Startup Onboarding, Hardware Check & Token Estimator Modal */}
      {showSetupModal && systemStatus && (
        <StartupSetupModal
          status={systemStatus}
          settings={settings}
          onClose={() => setShowSetupModal(false)}
          onSaved={async (updated) => {
            setSettings(updated);
            await loadAll();
          }}
        />
      )}

      {/* Mobile Bottom Navigation Bar (Native App Feel on Android) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-1 py-1.5 grid grid-cols-6">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium ${
                active ? "text-indigo-600" : "text-slate-500"
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

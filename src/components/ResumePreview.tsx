"use client";

import React from "react";
import type { ApplicationRecord, TailoredResume } from "@/lib/types";

interface ResumePreviewProps {
  resume: TailoredResume;
  templateId: ApplicationRecord["templateId"];
}

export function ResumePreview({ resume, templateId }: ResumePreviewProps) {
  const isModern = templateId === "modern-clean";
  const isCompact = templateId === "technical-compact";

  return (
    <div
      id="printable-resume"
      className={`bg-white text-slate-900 rounded-lg shadow-xl border border-slate-200 mx-auto max-w-[820px] ${
        isCompact ? "p-6 text-[12.5px] leading-snug" : "p-8 text-[13.5px] leading-relaxed"
      }`}
    >
      {/* Header */}
      <header
        className={`pb-3 mb-4 ${
          isModern
            ? "border-b-2 border-indigo-600"
            : "border-b border-slate-300 text-center"
        }`}
      >
        <h1
          className={`font-bold tracking-tight ${
            isModern
              ? "text-2xl text-indigo-950"
              : isCompact
              ? "text-xl text-slate-900"
              : "text-2xl text-slate-900 uppercase tracking-wide"
          }`}
        >
          {resume.fullName || "Your Name"}
        </h1>
        {resume.headline && (
          <p
            className={`mt-0.5 font-medium ${
              isModern ? "text-indigo-700 text-sm" : "text-slate-700 text-sm"
            }`}
          >
            {resume.headline}
          </p>
        )}
        {resume.contactLine && (
          <p className="mt-1 text-xs text-slate-600">{resume.contactLine}</p>
        )}
      </header>

      {/* Summary */}
      {resume.summary && (
        <section className="mb-4">
          <SectionHeading title="Professional Summary" templateId={templateId} />
          <p className="text-slate-800">{resume.summary}</p>
        </section>
      )}

      {/* Skills */}
      {resume.skills.length > 0 && (
        <section className="mb-4">
          <SectionHeading title="Skills" templateId={templateId} />
          <div className="space-y-1">
            {resume.skills.map((group, idx) => (
              <div key={idx} className="text-slate-800">
                <span className="font-semibold text-slate-900">{group.category}: </span>
                <span>{group.items.join(", ")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Experience */}
      {resume.experience.length > 0 && (
        <section className="mb-4">
          <SectionHeading title="Experience" templateId={templateId} />
          <div className="space-y-3">
            {resume.experience.map((exp, idx) => (
              <div key={idx}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{exp.role}</span>
                    <span className="text-slate-600"> — </span>
                    <span className="font-semibold text-slate-800">{exp.company}</span>
                  </div>
                  <div className="text-xs text-slate-600 font-medium">
                    {exp.dates}
                    {exp.location ? ` · ${exp.location}` : ""}
                  </div>
                </div>
                {exp.bullets.length > 0 && (
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-800">
                    {exp.bullets.map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects */}
      {resume.projects.length > 0 && (
        <section className="mb-4">
          <SectionHeading title="Projects" templateId={templateId} />
          <div className="space-y-2.5">
            {resume.projects.map((p, idx) => (
              <div key={idx}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{p.name}</span>
                    {p.technologies && (
                      <span className="text-xs text-slate-600"> ({p.technologies})</span>
                    )}
                  </div>
                  {p.link && <span className="text-xs text-indigo-700">{p.link}</span>}
                </div>
                {p.bullets.length > 0 && (
                  <ul className="list-disc pl-5 mt-1 space-y-0.5 text-slate-800">
                    {p.bullets.map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {resume.education.length > 0 && (
        <section className="mb-4">
          <SectionHeading title="Education" templateId={templateId} />
          <div className="space-y-1.5">
            {resume.education.map((ed, idx) => (
              <div key={idx} className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{ed.degree}</span>
                  <span className="text-slate-700">, {ed.institution}</span>
                  {ed.details && <span className="text-slate-600"> — {ed.details}</span>}
                </div>
                <span className="text-xs text-slate-600">{ed.dates}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Certifications */}
      {resume.certifications.length > 0 && (
        <section>
          <SectionHeading title="Certifications" templateId={templateId} />
          <ul className="list-disc pl-5 space-y-0.5 text-slate-800">
            {resume.certifications.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SectionHeading({
  title,
  templateId,
}: {
  title: string;
  templateId: ApplicationRecord["templateId"];
}) {
  if (templateId === "modern-clean") {
    return (
      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-700 border-b border-indigo-200 pb-0.5 mb-2">
        {title}
      </h2>
    );
  }
  return (
    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5 mb-2">
      {title}
    </h2>
  );
}

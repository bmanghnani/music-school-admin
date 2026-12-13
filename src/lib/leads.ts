export const LEAD_STATUSES = ["new", "contacted", "demo_scheduled", "demo_done", "enrolled", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_STATUS_LABEL: Record<string, string> = {
  new: "New", contacted: "Contacted", demo_scheduled: "Demo scheduled", demo_done: "Demo done", enrolled: "Enrolled", lost: "Lost",
};
export const LEAD_STATUS_STYLE: Record<string, string> = {
  new: "bg-indigo-100 text-indigo-800", contacted: "bg-sky-100 text-sky-800", demo_scheduled: "bg-violet-100 text-violet-800",
  demo_done: "bg-amber-100 text-amber-800", enrolled: "bg-emerald-100 text-emerald-800", lost: "bg-slate-200 text-slate-600",
};
export const LEAD_SOURCES = ["walk_in", "phone", "website", "instagram", "facebook", "google", "referral", "other"] as const;
export const LEAD_SOURCE_LABEL: Record<string, string> = {
  walk_in: "Walk-in", phone: "Phone call", website: "Website", instagram: "Instagram", facebook: "Facebook", google: "Google", referral: "Referral", other: "Other",
};

export const DEMO_LEVEL_LABEL: Record<string, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
export const DEMO_INTEREST_LABEL: Record<string, string> = { hot: "Hot (likely to join)", warm: "Warm (thinking)", cold: "Cold (unlikely)" };
export const DEMO_OUTCOME_LABEL: Record<string, string> = { attended: "Attended", no_show: "Didn't come" };

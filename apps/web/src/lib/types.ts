export const ROLES = [
  "super_admin", "company_admin", "operations_director", "production_manager", "maintenance_manager",
  "hse_specialist", "quality_specialist", "auditor", "shift_leader", "worker", "read_only",
] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "org.manage", "users.manage", "structure.manage", "instructions.edit", "instructions.approve", "checklists.manage",
  "control_points.manage", "qr.manage", "walks.manage", "walks.execute", "walks.view_all", "issues.manage",
  "issues.view_all", "reports.view", "audit.view", "settings.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const INSTRUCTION_CATEGORIES = ["workstation", "hse", "machine_operation", "production", "quality", "smed", "tpm",
  "five_s", "warehouse", "packing_loading", "emergency", "custom"] as const;
export type InstructionCategory = (typeof INSTRUCTION_CATEGORIES)[number];

export const ITEM_TYPES = ["yes_no", "ok_nok", "single_choice", "multi_choice", "text", "number", "temperature", "pressure",
  "dimension", "rating", "photo", "signature", "qr_scan"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const RECURRENCES = ["hourly", "daily", "per_shift", "weekly", "monthly", "weekdays", "before_production",
  "after_production", "ad_hoc"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export const WALK_STATUSES = ["planned", "in_progress", "completed", "incomplete", "missed", "cancelled"] as const;
export type WalkStatus = (typeof WALK_STATUSES)[number];

export const RESULT_STATUSES = ["ok", "nok", "na", "needs_repair", "critical", "skipped"] as const;
export type ResultStatus = (typeof RESULT_STATUSES)[number];

export const ISSUE_STATUSES = ["open", "in_progress", "resolved", "verified", "closed", "rejected"] as const;
export const ISSUE_PRIORITIES = ["low", "medium", "high", "critical"] as const;

export const QR_ENTITY_TYPES = ["control_point", "asset", "location", "instruction"] as const;
export type QrEntityType = (typeof QR_ENTITY_TYPES)[number];

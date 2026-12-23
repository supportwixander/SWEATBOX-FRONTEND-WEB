/** Member lists the API serves, by the last part of `/api/v1/members/...`. */
export const MEMBER_TABS = [
  { id: "all", label: "All Data Member" },
  { id: "active", label: "Active Member" },
  { id: "expiring-soon", label: "Expiring Soon" },
  { id: "expired", label: "Expired" },
  { id: "frozen", label: "Frozen" },
  { id: "pending-payment", label: "Pending Payment" },
] as const;

export type MemberTab = (typeof MEMBER_TABS)[number]["id"];

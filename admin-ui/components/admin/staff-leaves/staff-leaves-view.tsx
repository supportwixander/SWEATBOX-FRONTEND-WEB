"use client";

import { useState } from "react";
import { PermissionGuard } from "@/components/admin/role-guard";
import { useRole } from "@/contexts/role-context";
import { LeaveApprovalsTab } from "./leave-approvals-tab";
import { LeaveBalancesTab } from "./leave-balances-tab";
import { LeaveCalendarTab } from "./leave-calendar-tab";
import { LeaveReportsTab } from "./leave-reports-tab";
import { LeaveSettingsTab } from "./leave-settings-tab";
import { MyLeaveTab } from "./my-leave-tab";

const MANAGER_TABS = [
  { id: "requests", label: "Requests", icon: "fa-inbox", Tab: LeaveApprovalsTab },
  { id: "calendar", label: "Calendar", icon: "fa-calendar", Tab: LeaveCalendarTab },
  { id: "balances", label: "Balances", icon: "fa-scale-balanced", Tab: LeaveBalancesTab },
  { id: "reports", label: "Reports", icon: "fa-chart-column", Tab: LeaveReportsTab },
  { id: "settings", label: "Settings", icon: "fa-sliders", Tab: LeaveSettingsTab },
];

const MY_TAB = { id: "mine", label: "My Leave", icon: "fa-user", Tab: MyLeaveTab };

/**
 * Staff leave. Staff see their own; SuperAdmin and Admin also decide requests
 * and manage balances and rules. Coaches have no access.
 */
export function StaffLeavesView() {
  return (
    <PermissionGuard permission="leave.apply" message="Leave is only available to staff.">
      <Tabs />
    </PermissionGuard>
  );
}

function Tabs() {
  const { can } = useRole();
  const tabs = can("leave.manage") ? [...MANAGER_TABS, MY_TAB] : [MY_TAB];
  const [chosen, setChosen] = useState("");
  const active = tabs.find((t) => t.id === chosen) ?? tabs[0];

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4">
        <h2 className="text-lg font-display font-bold uppercase text-fg">Staff Leave</h2>
        {tabs.length > 1 ? (
          <div
            role="tablist"
            aria-label="Staff leave sections"
            className="flex max-w-full overflow-x-auto bg-sidebar border border-border rounded-lg p-1"
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active.id === t.id}
                onClick={() => setChosen(t.id)}
                className={`px-4 py-1.5 rounded-md text-sm transition inline-flex items-center gap-2 whitespace-nowrap ${
                  active.id === t.id ? "bg-sweat text-black font-bold" : "text-muted hover:text-fg"
                }`}
              >
                <i className={`fas ${t.icon}`} aria-hidden />
                {t.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <active.Tab />
    </div>
  );
}

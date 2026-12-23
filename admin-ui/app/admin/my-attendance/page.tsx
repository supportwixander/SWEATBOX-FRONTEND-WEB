import { MyAttendanceView } from "@/components/admin/attendance/my-attendance-view";
import { PermissionGuard } from "@/components/admin/role-guard";

export default function MyAttendancePage() {
  return (
    <PermissionGuard permission="attendance.self" message="Attendance is only available to staff.">
      <MyAttendanceView />
    </PermissionGuard>
  );
}

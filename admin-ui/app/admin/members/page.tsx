import { MembersView } from "@/components/admin/members/members-view";
import { MEMBER_TABS } from "@/lib/member-tabs";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const tab = MEMBER_TABS.find((t) => t.id === status)?.id;

  return <MembersView key={tab} initialTab={tab} />;
}

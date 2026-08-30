import { AdminLayout } from "@/views/admin/AdminLayout";

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}

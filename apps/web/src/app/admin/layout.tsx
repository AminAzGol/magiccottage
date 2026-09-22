import "@/styles/admin.css";
import { AdminLatinDigits } from "@/components/admin/AdminLatinDigits";

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminLatinDigits />
      {children}
    </>
  );
}

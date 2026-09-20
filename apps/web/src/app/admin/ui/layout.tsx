import "@/styles/admin-ui.css";
import { AdminUiGate } from "./gate";

export default function AdminUiLayout({ children }: { children: React.ReactNode }) {
  return <AdminUiGate>{children}</AdminUiGate>;
}

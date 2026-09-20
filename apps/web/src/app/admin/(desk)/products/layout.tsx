import "@/styles/admin-ui.css";
import { TooltipProvider } from "@/components/admin-ui/tooltip";

export default function AdminProductsLayout({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <div className="admin-ui">{children}</div>
    </TooltipProvider>
  );
}

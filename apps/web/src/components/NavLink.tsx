"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function NavLink({
  href,
  children,
  className,
  end,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  end?: boolean;
}) {
  const pathname = usePathname();
  const active = end ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const classes = [className, active ? "active" : ""].filter(Boolean).join(" ");

  return (
    <Link href={href} className={classes || undefined}>
      {children}
    </Link>
  );
}

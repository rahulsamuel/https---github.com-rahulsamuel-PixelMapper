import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function MyProductsLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>
      <TabGuard tab="my-products">{children}</TabGuard>
    </RequireAuth>;
}

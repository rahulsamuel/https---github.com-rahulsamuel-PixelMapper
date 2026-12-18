import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function AddLedLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>
      <TabGuard tab="add-led">{children}</TabGuard>
    </RequireAuth>;
}

import type { ReactNode } from "react";
import { SmallScreenGate } from "@/components/layout/small-screen-gate";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function PowerDataLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TabGuard tab="power-data">
        <SmallScreenGate>{children}</SmallScreenGate>
      </TabGuard>
</RequireAuth>
  );
}

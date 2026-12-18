import type { ReactNode } from "react";
import { SmallScreenGate } from "@/components/layout/small-screen-gate";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function PreVisualLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TabGuard tab="pre-visual">
        <SmallScreenGate>{children}</SmallScreenGate>
      </TabGuard>
</RequireAuth>
  );
}

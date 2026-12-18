import type { ReactNode } from "react";
import { SmallScreenGate } from "@/components/layout/small-screen-gate";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function SignalFlowLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TabGuard tab="signal-flow">
        <SmallScreenGate>{children}</SmallScreenGate>
      </TabGuard>
</RequireAuth>
  );
}

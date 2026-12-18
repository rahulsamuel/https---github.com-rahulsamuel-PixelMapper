import type { ReactNode } from "react";
import { SmallScreenGate } from "@/components/layout/small-screen-gate";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function CalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TabGuard tab="calculator">
        <SmallScreenGate>{children}</SmallScreenGate>
      </TabGuard>
</RequireAuth>
  );
}

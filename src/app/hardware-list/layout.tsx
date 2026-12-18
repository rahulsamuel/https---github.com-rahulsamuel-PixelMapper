import type { ReactNode } from "react";
import { SmallScreenGate } from "@/components/layout/small-screen-gate";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function HardwareListLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <TabGuard tab="hardware-list">
        <SmallScreenGate>{children}</SmallScreenGate>
      </TabGuard>
</RequireAuth>
  );
}

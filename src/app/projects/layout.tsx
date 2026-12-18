import type { ReactNode } from "react";
import { RequireAuth } from "@/components/auth/require-auth";
import { TabGuard } from "@/components/auth/tab-guard";

export default function ProjectsLayout({ children }: { children: ReactNode }) {
  return <RequireAuth>
      <TabGuard tab="projects">{children}</TabGuard>
    </RequireAuth>;
}

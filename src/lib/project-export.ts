"use client";

import { supabase } from "@/lib/supabase/client";

export interface ProjectExportPayload {
  format: "mapmyled-project-backup";
  version: 1;
  exportedAt: string;
  project: {
    name: string;
    pixelMap: unknown;
    signalFlow: { name: string; data: unknown } | null;
    tabs: {
      powerData: { screenId: string; settings: unknown }[];
      rackDrawing: unknown | null;
      preVisual: { settings: unknown; screens: unknown[] } | null;
      hardwareList: { screens: unknown[] } | null;
      techDoc: unknown | null;
      testVideoPresets: { name: string; settings: unknown }[];
    };
  };
}

export async function buildProjectExport(
  projectId: string
): Promise<{ data: ProjectExportPayload | null; error: string | null }> {
  const [projectRes, signalFlowRes, powerDataRes, rackRes, preVisualRes, hardwareRes, techDocRes, presetsRes] =
    await Promise.all([
      supabase.from("pixel_map_projects").select("project_name, project_data").eq("id", projectId).maybeSingle(),
      supabase.from("signal_flow_diagrams").select("diagram_name, diagram_data").eq("project_id", projectId).maybeSingle(),
      supabase.from("power_data_settings").select("screen_id, settings").eq("project_id", projectId),
      supabase.from("rack_drawing_saves").select("settings").eq("project_id", projectId).maybeSingle(),
      supabase.from("pre_visual_saves").select("settings, screens").eq("project_id", projectId).maybeSingle(),
      supabase.from("hardware_list_saves").select("screens").eq("project_id", projectId).maybeSingle(),
      supabase.from("tech_doc_saves").select("doc").eq("project_id", projectId).maybeSingle(),
      supabase.from("test_video_presets").select("name, settings").eq("project_id", projectId),
    ]);

  if (projectRes.error || !projectRes.data) {
    console.error("src/lib/project-export.ts:", projectRes.error?.message);
    return { data: null, error: "Could not export this project. Please try again." };
  }
  for (const res of [signalFlowRes, powerDataRes, rackRes, preVisualRes, hardwareRes, techDocRes, presetsRes]) {
    if (res.error) console.error("src/lib/project-export.ts:", res.error.message);
  }

  const payload: ProjectExportPayload = {
    format: "mapmyled-project-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    project: {
      name: projectRes.data.project_name,
      pixelMap: projectRes.data.project_data,
      signalFlow: signalFlowRes.data
        ? { name: signalFlowRes.data.diagram_name, data: signalFlowRes.data.diagram_data }
        : null,
      tabs: {
        powerData: (powerDataRes.data ?? []).map((row) => ({
          screenId: row.screen_id,
          settings: row.settings,
        })),
        rackDrawing: rackRes.data?.settings ?? null,
        preVisual: preVisualRes.data
          ? {
              settings: preVisualRes.data.settings,
              screens: Array.isArray(preVisualRes.data.screens) ? preVisualRes.data.screens : [],
            }
          : null,
        hardwareList: hardwareRes.data ? { screens: hardwareRes.data.screens } : null,
        techDoc: techDocRes.data?.doc ?? null,
        testVideoPresets: (presetsRes.data ?? []).map((row) => ({ name: row.name, settings: row.settings })),
      },
    },
  };
  return { data: payload, error: null };
}

export function downloadProjectExport(payload: ProjectExportPayload, projectName: string): void {
  const safeName =
    projectName
      .replace(/[^a-z0-9-_ ]/gi, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase() || "project";
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeName}-backup.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

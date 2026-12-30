"use client";

import { supabase } from "@/lib/supabase/client";
import type { AvDesignerData } from "@/components/av-designer/av-designer-canvas";
import { ensureTabIdentifier } from "@/lib/project-tab-identifiers";

export interface AvDesignerDiagram {
  id: string;
  projectId: string;
  userId: string;
  diagramName: string;
  diagramData: AvDesignerData;
  createdAt: string;
  updatedAt: string;
}

export async function getAvDesignerDiagram(
  projectId: string
): Promise<{ data: AvDesignerDiagram | null; error: string | null }> {
  const { data, error } = await supabase
    .from("av_designer_diagrams")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: null };

  return {
    data: {
      id: data.id,
      projectId: data.project_id,
      userId: data.user_id,
      diagramName: data.diagram_name,
      diagramData: data.diagram_data as AvDesignerData,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
    error: null,
  };
}

export async function saveAvDesignerDiagram(
  projectId: string,
  userId: string,
  diagramName: string,
  diagramData: AvDesignerData,
  existingId?: string
): Promise<{ success: boolean; id: string | null; error: string | null }> {
  const ensured = await ensureTabIdentifier(projectId, "av_designer");
  if (ensured.error) return { success: false, id: null, error: ensured.error };

  if (existingId) {
    const { error } = await supabase
      .from("av_designer_diagrams")
      .update({
        diagram_name: diagramName,
        diagram_data: diagramData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingId)
      .eq("project_id", projectId);

    if (error) return { success: false, id: null, error: error.message };
    return { success: true, id: existingId, error: null };
  }

  const { data, error } = await supabase
    .from("av_designer_diagrams")
    .insert({
      project_id: projectId,
      user_id: userId,
      diagram_name: diagramName,
      diagram_data: diagramData,
    })
    .select("id")
    .single();

  if (error) return { success: false, id: null, error: error.message };
  return { success: true, id: data.id, error: null };
}

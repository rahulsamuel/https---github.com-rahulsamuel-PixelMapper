"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { SavedProjectPicker } from "@/components/calculator/saved-project-picker";
import { useSavedPixelMapSelection } from "@/hooks/use-saved-pixel-map-selection";
import { checkSaveTarget, isSaveTargetCurrent } from "@/lib/project-selection-guard";
import { ProjectMismatchDialog } from "@/components/projects/project-mismatch-dialog";
import { useSaveActivity } from "@/contexts/save-activity-context";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  AvDesignerCanvas,
  type AvDesignerData,
} from "@/components/av-designer/av-designer-canvas";
import {
  getAvDesignerDiagram,
  saveAvDesignerDiagram,
} from "@/lib/av-designer-client";
import { sampleSystem } from "@/lib/av-designer/engine";
import { AudioLines } from "lucide-react";

const SAMPLE = sampleSystem();

const EMPTY_DATA: AvDesignerData = { devs: [], cables: [], nextId: 1 };

export default function AvDesignerPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    signedIn,
    summaries,
    listLoading,
    listError,
    activeProjectId,
    activeProject,
    projectError,
    selectProject,
    refreshActiveProject,
    tabIdentifiers,
  } = useSavedPixelMapSelection();
  const [diagram, setDiagram] = useState<{ id: string } | null>(null);
  const [diagramData, setDiagramData] = useState<AvDesignerData>(EMPTY_DATA);
  const [loadingDiagram, setLoadingDiagram] = useState(false);
  const [message, setMessage] = useState(
    "Tap a port, then a matching port, to connect. Tap a cable to label it."
  );
  const { isSaving: saving, trackSave } = useSaveActivity();
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const lastSavedRef = useRef<string>("");

  const loadDiagram = useCallback(
    async (projectId: string) => {
      setLoadingDiagram(true);
      const { data, error } = await getAvDesignerDiagram(projectId);
      setLoadingDiagram(false);
      if (error) {
        toast({ title: "Error loading diagram", description: error, variant: "destructive" });
        return;
      }
      if (data?.diagramData?.devs) {
        setDiagram({ id: data.id });
        setDiagramData(data.diagramData);
        lastSavedRef.current = JSON.stringify(data.diagramData);
      } else {
        setDiagram(null);
        setDiagramData(EMPTY_DATA);
        lastSavedRef.current = JSON.stringify(EMPTY_DATA);
      }
      setDirty(false);
    },
    [toast]
  );

  const handleSelectProject = async (projectId: string | null) => {
    setDiagram(null);
    setDirty(false);
    const project = await selectProject(projectId);
    if (projectId && project) loadDiagram(projectId);
  };

  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || !activeProjectId) return;
    restoredRef.current = true;
    loadDiagram(activeProjectId);
  }, [activeProjectId, loadDiagram]);

  const handleDataChange = (newData: AvDesignerData) => {
    setDiagramData(newData);
    if (JSON.stringify(newData) !== lastSavedRef.current) {
      setDirty(true);
    }
  };

  const handleSave = () =>
    trackSave(async () => {
      if (!user || !activeProject) return;
      const check = await checkSaveTarget(
        activeProject.id,
        "av_designer",
        tabIdentifiers.av_designer ?? null
      );
      if (check === "mismatch") {
        setMismatchOpen(true);
        return;
      }
      if (check === "error") {
        toast({
          title: "Save failed",
          description: "Could not verify this project. Please try again.",
          variant: "destructive",
        });
        return;
      }
      const { success, error } = await saveAvDesignerDiagram(
        activeProject.id,
        user.id,
        `${activeProject.projectName} — A/V Design`,
        diagramData,
        diagram?.id
      );
      if (error) {
        toast({ title: "Save failed", description: error, variant: "destructive" });
        return;
      }
      if (success) {
        toast({ title: "Saved", description: "A/V design saved to cloud." });
        setDirty(false);
        lastSavedRef.current = JSON.stringify(diagramData);
        await refreshActiveProject();
        const { data: fresh } = await getAvDesignerDiagram(activeProject.id);
        if (fresh) setDiagram({ id: fresh.id });
      }
    });

  const loadSample = () => {
    setDiagramData({ ...SAMPLE, devs: SAMPLE.devs.map((d) => ({ ...d })), cables: SAMPLE.cables.map((c) => ({ ...c })) });
    setDirty(true);
  };

  const handleClear = () => {
    setDiagramData(EMPTY_DATA);
    setDirty(true);
  };

  // Auto-save on page leave if dirty
  useEffect(() => {
    const handler = () => {
      if (dirty && user && activeProject && isSaveTargetCurrent(activeProject.id)) {
        saveAvDesignerDiagram(
          activeProject.id,
          user.id,
          `${activeProject.projectName} — A/V Design`,
          diagramData,
          diagram?.id
        );
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, user, activeProject, diagramData, diagram]);

  return (
    <div className="flex h-[calc(100svh-3.5rem)] overflow-hidden">
      <ProjectMismatchDialog
        open={mismatchOpen}
        onBackToList={() => {
          setMismatchOpen(false);
          selectProject(null);
        }}
        onClose={() => setMismatchOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-shrink-0 border-b bg-background px-3 py-2 flex items-center gap-3">
          {dirty && (
            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Unsaved changes</span>
          )}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AudioLines className="h-3.5 w-3.5" />
            <span>
              {diagramData.devs.length} devices · {diagramData.cables.length} cables
            </span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={loadSample}
              className="text-xs px-3 py-1.5 rounded-md border hover:bg-muted transition-colors"
            >
              Load sample system
            </button>
            <button
              onClick={handleClear}
              disabled={diagramData.devs.length === 0}
              className="text-xs px-3 py-1.5 rounded-md border hover:bg-muted transition-colors disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 relative">
          <AvDesignerCanvas
            data={diagramData}
            onChange={handleDataChange}
            loading={loadingDiagram}
            message={message}
            onMessage={setMessage}
            projectPicker={
              <SavedProjectPicker
                signedIn={signedIn}
                projects={summaries}
                projectsLoading={listLoading}
                projectsError={listError ?? projectError}
                activeProject={activeProject}
                showScreens={false}
                activeScreenId={null}
                saveAvailable={activeProject !== null}
                screenNotice={null}
                hasUnsavedChanges={dirty}
                saving={saving}
                saveError={null}
                onSelectProject={handleSelectProject}
                onSave={handleSave}
              />
            }
          />
        </div>
      </div>
    </div>
  );
}

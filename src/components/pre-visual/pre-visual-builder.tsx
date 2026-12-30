"use client";

import { useEffect, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { ScreenPreview } from "./screen-preview";
import PreVisualTab from "@/components/PreVisualTab";
import { PreVisualControls } from "./pre-visual-controls";
import { PreVisual3DControls, type PreVisual3DSettings } from "./pre-visual-3d-controls";
import type { PreVisualScreenData, PreVisualSettings } from "./types";
import { DEFAULT_SETTINGS } from "./types";
import { supabase } from "@/lib/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { PanelLeftClose, PanelLeftOpen, Download, FileCode2, Loader2 } from "lucide-react";
import { exportWall3dHtml } from "./export-3d-html";
import { cn } from "@/lib/utils";
import { showFeedbackPrompt } from "@/components/feedback/feedback-prompt";
import { SavedProjectPicker } from "@/components/calculator/saved-project-picker";
import { useSavedPixelMapSelection } from "@/hooks/use-saved-pixel-map-selection";
import { loadPreVisualSave, savePreVisualSave } from "@/lib/project-tab-saves";
import { checkSaveTarget } from "@/lib/project-selection-guard";
import { ProjectMismatchDialog } from "@/components/projects/project-mismatch-dialog";
import { useSaveActivity } from "@/contexts/save-activity-context";
import type { Screen } from "@/contexts/pixel-map-types";

interface Product {
  id: string;
  manufacturer: string;
  productName: string;
  tileWidthPx: number;
  tileHeightPx: number;
  tileWidthMm: number | null;
  tileHeightMm: number | null;
  tileDepthMm: number | null;
  productImageUrl: string | null;
}

function buildScreenData(screen: Screen, products: Product[]): PreVisualScreenData {
  const product = products.find(p => p.id === screen.selectedProductId) ?? null;
  const firstSection = screen.sections[0];
  const tileWidthMm = product?.tileWidthMm ?? firstSection?.tileWidthMm ?? screen.customTileWidthMm ?? 0;
  const tileHeightMm = product?.tileHeightMm ?? firstSection?.tileHeightMm ?? screen.customTileHeightMm ?? 0;
  const tileDepthMm = product?.tileDepthMm ?? 80;

  return {
    id: screen.id,
    name: screen.name,
    screenWidthTiles: screen.dimensions.screenWidth,
    screenHeightTiles: screen.dimensions.screenHeight,
    tileWidthMm,
    tileHeightMm,
    tileDepthMm,
    tileWidthPx: screen.dimensions.tileWidth,
    tileHeightPx: screen.dimensions.tileHeight,
    tileColor: screen.tileColor,
    tileColorTwo: screen.tileColorTwo,
    borderColor: screen.borderColor,
    borderWidth: screen.borderWidth,
    curveRadiusMm: 0,
    curveAngleDeg: 0,
    productImageUrl: product?.productImageUrl ?? null,
    productName: product?.productName ?? null,
    manufacturer: product?.manufacturer ?? null,
    sections: screen.sections.map(s => ({
      productId: s.productId,
      columnCount: s.columnCount,
      tileWidthPx: s.tileWidthPx,
      tileHeightPx: s.tileHeightPx,
      tileWidthMm: s.tileWidthMm,
      tileHeightMm: s.tileHeightMm,
    })),
    pixelMap: screen,
  };
}

export function PreVisualBuilder() {
  const [settings, setSettings] = usePersistentState<PreVisualSettings>("pre-visual:settings", DEFAULT_SETTINGS);
  const [panelOpen, setPanelOpen] = useState(true);
  const [screens, setScreens] = useState<PreVisualScreenData[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const exportRef = useRef<HTMLDivElement>(null);
  const { signedIn, summaries, listLoading, listError, activeProjectId, activeProject, projectError, selectProject, refreshActiveProject, tabIdentifiers } = useSavedPixelMapSelection();
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { isSaving: saving, trackSave } = useSaveActivity();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const [exportingHtml, setExportingHtml] = useState(false);
  const requestedProjectRef = useRef<string | null>(null);
  const projectScreenSourceRef = useRef<Screen[]>([]);
  const hasSavedPreVisualRef = useRef(false);

  const currentSnapshot = JSON.stringify({ settings, screens });
  const hasUnsavedChanges = activeProjectId !== null && savedSnapshot !== currentSnapshot;

  // Load screens from localStorage autosave and products from Supabase
  const loadedRef = useRef(false);
  if (!loadedRef.current) {
    loadedRef.current = true;
    (async () => {
      try {
        const raw = localStorage.getItem("pixel-mapper-autosave");
        if (raw) {
          const data = JSON.parse(raw);
          if (data.screens && data.screens.length > 0) {
            projectScreenSourceRef.current = data.screens as Screen[];
            const mapped = data.screens.map((s: Screen) => buildScreenData(s, []));
            setScreens(mapped);
            setSettings(prev => ({ ...prev, selectedScreenId: mapped[0]?.id ?? null }));
          }
        }
      } catch { /* ignore */ }

      try {
        const { data, error } = await supabase.from("led_products").select("*").order("created_at", { ascending: false });
        if (!error && data) {
          const mapped: Product[] = data.map((p: Record<string, unknown>) => ({
            id: p.id as string,
            manufacturer: p.manufacturer as string,
            productName: p.product_name as string,
            tileWidthPx: Number(p.tile_width_px),
            tileHeightPx: Number(p.tile_height_px),
            tileWidthMm: p.tile_width_mm as number | null,
            tileHeightMm: p.tile_height_mm as number | null,
            tileDepthMm: p.tile_depth_mm as number | null,
            productImageUrl: p.product_image_url as string | null,
          }));
          setProducts(mapped);
          if (!hasSavedPreVisualRef.current && projectScreenSourceRef.current.length > 0) {
            setScreens(projectScreenSourceRef.current.map((screen) => buildScreenData(screen, mapped)));
          }
        }
      } catch { /* ignore */ }

      setLoading(false);
    })();
  }

  const selectedScreen = screens.find(s => s.id === settings.selectedScreenId) ?? screens[0] ?? null;
  const [showWall3d, setShowWall3d] = useState(true);
  const [wallSettings, setWallSettings] = useState<PreVisual3DSettings>({
    half: "h",
    hn: 0,
    curve: "concave",
    a: 0,
    m: "flown",
    camera: "front",
    seams: true,
    screenOn: true,
  });

  useEffect(() => {
    if (!selectedScreen) return;
    setWallSettings((previous) => ({
      ...previous,
      w: selectedScreen.tileWidthMm > 0 ? selectedScreen.tileWidthMm : undefined,
      h: selectedScreen.tileHeightMm > 0 ? selectedScreen.tileHeightMm : undefined,
      d: selectedScreen.tileDepthMm > 0 ? selectedScreen.tileDepthMm : undefined,
      c: selectedScreen.screenWidthTiles > 0 ? selectedScreen.screenWidthTiles : undefined,
      r: selectedScreen.screenHeightTiles > 0 ? selectedScreen.screenHeightTiles : undefined,
      half: selectedScreen.pixelMap?.rightHalfTile || selectedScreen.pixelMap?.leftHalfTile
        ? "w"
        : selectedScreen.pixelMap?.topHalfTile || selectedScreen.pixelMap?.bottomHalfTile
          ? "h"
          : "h",
      hn: selectedScreen.pixelMap?.rightHalfTile || selectedScreen.pixelMap?.leftHalfTile || selectedScreen.pixelMap?.topHalfTile || selectedScreen.pixelMap?.bottomHalfTile ? 1 : 0,
    }));
  }, [selectedScreen?.id]);

  const handleExport = async () => {
    if (!exportRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(exportRef.current, { backgroundColor: settings.backgroundColor, pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `pre-visual-${selectedScreen?.name ?? "screen"}.png`;
      a.click();
      showFeedbackPrompt('grid_png');
    } catch { /* ignore */ }
  };

  const handleExportHtml = async () => {
    if (exportingHtml) return;
    setExportingHtml(true);
    try {
      await exportWall3dHtml(
        selectedScreen?.pixelMap ?? null,
        wallSettings,
        activeProject?.projectName ?? null,
        `pre-visual-3d-${selectedScreen?.name ?? "screen"}`,
      );
      showFeedbackPrompt("grid_png");
    } catch {
      setNotice("Could not create the 3D HTML download. Please try again.");
    } finally {
      setExportingHtml(false);
    }
  };

  const handleResetView = () => {
    setSettings(DEFAULT_SETTINGS);
  };

  const updateSettings = (patch: Partial<PreVisualSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  };

  const loadProject = async (projectId: string, projectScreens?: Screen[]) => {
    setSaveError(null);
    setNotice(null);
    const { data, error } = await loadPreVisualSave(projectId);
    if (requestedProjectRef.current !== projectId) return;
    if (error) {
      setSaveError(error);
      return;
    }
    if (data && data.settings && typeof data.settings === "object") {
      hasSavedPreVisualRef.current = true;
      const sourceScreens = projectScreens ?? activeProject?.projectData.screens ?? [];
      const sourceById = new Map(sourceScreens.map((screen) => [screen.id, screen]));
      const savedScreens = Array.isArray(data.screens) ? data.screens as PreVisualScreenData[] : [];
      const loadedScreens = savedScreens.map((screen) => ({
        ...screen,
        pixelMap: sourceById.get(screen.id) ?? screen.pixelMap ?? null,
      }));
      const loaded = { settings: data.settings as PreVisualSettings, screens: loadedScreens };
      projectScreenSourceRef.current = sourceScreens;
      setSettings(loaded.settings);
      setScreens(loaded.screens);
      setSavedSnapshot(JSON.stringify(loaded));
    } else {
      hasSavedPreVisualRef.current = false;
      const sourceScreens = projectScreens ?? activeProject?.projectData.screens ?? [];
      projectScreenSourceRef.current = sourceScreens;
      const mappedScreens = sourceScreens.map((screen) => buildScreenData(screen, products));
      setScreens(mappedScreens);
      setSettings((previous) => ({
        ...previous,
        selectedScreenId: mappedScreens[0]?.id ?? null,
      }));
      setSavedSnapshot(JSON.stringify({ settings, screens: mappedScreens }));
      setNotice("This project has no saved pre-visual setup yet. Save to keep this view with it.");
    }
  };

  const handleSelectProject = async (projectId: string | null) => {
    requestedProjectRef.current = projectId;
    setSavedSnapshot(null);
    setNotice(null);
    setSaveError(null);
    const project = await selectProject(projectId);
    if (projectId && project) loadProject(projectId, project.projectData.screens);
  };

  const restoredRef = useRef(false);
  useEffect(() => {
    if (loading || restoredRef.current || !activeProjectId) return;
    restoredRef.current = true;
    requestedProjectRef.current = activeProjectId;
    loadProject(activeProjectId, activeProject?.projectData.screens);
  });

  const handleSave = () => trackSave(async () => {
    if (!activeProjectId) return;
    const check = await checkSaveTarget(activeProjectId, "pre_visual", tabIdentifiers.pre_visual ?? null);
    if (check === "mismatch") {
      setMismatchOpen(true);
      return;
    }
    if (check === "error") {
      setSaveError("Could not verify this project. Please try again.");
      return;
    }
    setSaveError(null);
    const snapshot = currentSnapshot;
    const { success, error } = await savePreVisualSave(activeProjectId, { settings, screens });
    if (!success) {
      setSaveError(error ?? "Could not save to the project.");
      return;
    }
    await refreshActiveProject();
    setSavedSnapshot(snapshot);
    setNotice(null);
  });

  return (
    <div className="flex h-[calc(100svh-3.5rem)] overflow-hidden">
      <ProjectMismatchDialog
        open={mismatchOpen}
        onBackToList={() => { setMismatchOpen(false); handleSelectProject(null); }}
        onClose={() => setMismatchOpen(false)}
      />
      {/* Left controls panel */}
      <div
        className={cn(
          "flex-shrink-0 border-r bg-sidebar flex flex-col overflow-hidden transition-[width] duration-200 ease-linear",
          panelOpen ? "w-72" : "w-0"
        )}
      >
        <div className="flex-shrink-0 px-4 pt-4 pb-4 border-b">
          <SavedProjectPicker
            signedIn={signedIn}
            projects={summaries}
            projectsLoading={listLoading}
            projectsError={listError ?? projectError}
            activeProject={activeProject}
            showScreens={false}
            activeScreenId={null}
            saveAvailable={activeProjectId !== null}
            screenNotice={notice}
            hasUnsavedChanges={hasUnsavedChanges}
            saving={saving}
            saveError={saveError}
            onSelectProject={handleSelectProject}
            onSave={handleSave}
          />
        </div>
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
            {showWall3d ? (
              <PreVisual3DControls
                settings={wallSettings}
                screens={screens.map((screen) => ({ id: screen.id, name: screen.name }))}
                selectedScreenId={settings.selectedScreenId}
                onChange={(patch) => setWallSettings((previous) => ({ ...previous, ...patch }))}
                onSelectScreen={(selectedScreenId) => updateSettings({ selectedScreenId })}
              />
            ) : (
              <PreVisualControls
                settings={settings}
                onChange={updateSettings}
                onReset={handleResetView}
                screens={screens.map(s => ({ id: s.id, name: s.name }))}
              />
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main viewport */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-h-0">
        <header className="flex-shrink-0 border-b bg-background px-4 py-2 flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setPanelOpen(o => !o)}
            aria-label="Toggle controls panel"
          >
            {panelOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </Button>
          <div className="text-sm font-medium text-muted-foreground">
            Pre-Visual
            {selectedScreen && <span className="ml-2 text-foreground">{selectedScreen.name}</span>}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant={showWall3d ? "default" : "outline"}
              size="sm"
              onClick={() => setShowWall3d(o => !o)}
            >
              3D Wall
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportHtml} disabled={!showWall3d || !selectedScreen || exportingHtml}>
              {exportingHtml
                ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                : <FileCode2 className="mr-1.5 h-3.5 w-3.5" />}
              Export 3D HTML
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={showWall3d}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export PNG
            </Button>
          </div>
        </header>

        <div
          className="flex-1 overflow-auto flex items-center justify-center"
          style={{ backgroundColor: showWall3d ? "#080b10" : settings.backgroundColor }}
          ref={exportRef}
        >
          {loading ? (
            <div className="text-muted-foreground text-sm">Loading project data...</div>
          ) : selectedScreen && showWall3d ? (
            <PreVisualTab
              {...wallSettings}
              screen={selectedScreen.pixelMap ?? null}
            />
          ) : selectedScreen ? (
            <ScreenPreview screen={selectedScreen} settings={settings} />
          ) : (
            <div className="text-center space-y-2 text-muted-foreground">
              <p className="text-sm">No screens found.</p>
              <p className="text-xs">Create a screen in the Pixel Map first, then come back here to preview it in 3D.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

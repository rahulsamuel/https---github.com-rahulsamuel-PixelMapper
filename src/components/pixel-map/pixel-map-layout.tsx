
"use client";

import { usePixelMap } from "@/contexts/pixel-map-context";
import { DimensionControls } from "../pixel-mapper/dimension-controls";
import { AppearanceControls } from "../pixel-mapper/appearance-controls";
import { PixelMapActions } from "../pixel-mapper/pixel-mapper-actions";
import { LedGrid } from "./led-grid";
import { WiringDiagram } from "./wiring-diagram";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { EditTools } from "../pixel-mapper/edit-tools";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, LayoutGrid, Wand2, FileOutput, Package, RotateCcw, Trash2, GitBranch, Eraser, Expand, Palette, RefreshCw, Cpu, User, LogOut, Settings, Home, ScreenShare, Plus, MoreHorizontal, Pencil, Trash, Copy, CaseSensitive, FileText, Info, PanelLeftClose, PanelLeftOpen, ChevronUp, ChevronDown, Server, MonitorPlay } from "lucide-react";
import { LabelControls } from "../pixel-mapper/label-controls";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { MediaOutputControls } from "../pixel-mapper/media-output-controls";
const RasterMapPreview = lazy(() => import("./raster-map-preview").then(m => ({ default: m.RasterMapPreview })));
const WiringControls = lazy(() => import("../pixel-mapper/wiring-controls").then(m => ({ default: m.WiringControls })));
const PowerControls = lazy(() => import("../pixel-mapper/power-controls").then(m => ({ default: m.PowerControls })));
const ColorToolControls = lazy(() => import("../pixel-mapper/color-tool-controls").then(m => ({ default: m.ColorToolControls })));
const ManualPowerWiringModal = lazy(() => import("../pixel-mapper/manual-power-wiring-modal").then(m => ({ default: m.ManualPowerWiringModal })));
const ManualDataWiringModal = lazy(() => import("../pixel-mapper/manual-data-wiring-modal").then(m => ({ default: m.ManualDataWiringModal })));
const WiringLoadPreview = lazy(() => import("./wiring-load-preview").then(m => ({ default: m.WiringLoadPreview })));
const FreehandLabelDialog = lazy(() => import("./freehand-label-dialog").then(m => ({ default: m.FreehandLabelDialog })));
const DeliverablesView = lazy(() => import("./deliverables-view").then(m => ({ default: m.DeliverablesView })));
const EquipmentView = lazy(() => import("./equipment-view").then(m => ({ default: m.EquipmentView })));
const TestVideoView = lazy(() => import("./test-video-view").then(m => ({ default: m.TestVideoView })));
const ProjectDetailsControls = lazy(() => import("../pixel-mapper/project-details-controls").then(m => ({ default: m.ProjectDetailsControls })));
const TechnicalDocumentView = lazy(() => import("./technical-document-view").then(m => ({ default: m.TechnicalDocumentView })));
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { DevicesPanel } from "@/components/pixel-map/devices-panel";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input";
import { DownloadsControls } from "../pixel-mapper/downloads-controls";
import { useState, useRef, useMemo, useEffect, useCallback, lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

function TabContentSkeleton({ centered = false, height = "h-[480px]" }: { centered?: boolean; height?: string }) {
  return (
    <div className={cnHeightClass(centered, height)}>
      <div className="w-full max-w-3xl space-y-4">
        <Skeleton className="h-8 w-1/3 mx-auto" />
        <Skeleton className={cnWidth("h-64 w-full")} />
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="h-10 w-2/3 mx-auto" />
      </div>
    </div>
  );
}

function cnHeightClass(centered: boolean, height: string) {
  return `w-full ${height} flex ${centered ? "items-start justify-center" : "items-start"}`;
}

function cnWidth(cls: string) {
  return cls;
}
import { useAuth } from "@/contexts/auth-context";
import { PresenceBar } from "./presence-bar";
import { RemoteCursors } from "./remote-cursors";
import type { PresenceUser } from "@/hooks/use-presence";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { TabRail } from "./pixel-map-tab-rail";
import { TestVideoControls } from "./test-video-controls";
import { TestVideoSettingsProvider } from "./test-video-settings";
import { TechnicalDocumentProvider } from "./technical-document-context";
import { TechnicalDocumentControls } from "./technical-document-controls";
import { trackActivity } from "@/lib/user-activity";


export function PixelMapLayout({ onlineUsers = [], onShareClick, projectSwitcher }: { onlineUsers?: PresenceUser[]; onShareClick?: () => void; projectSwitcher?: React.ReactNode }) {
  const { 
    screens,
    currentScreen,
    currentScreenId,
    setCurrentScreenId,
    addNewScreen,
    renameScreen,
    deleteScreen,
    duplicateScreen,
    moveScreenUp,
    moveScreenDown,
    zoom, setZoom, activeBounds, deletedCount, coloredCount, restoreDeletedTiles, resetAllColors, activeTool, setActiveTool, rasterMapConfig, activeTab, setActiveTab, topHalfTile, bottomHalfTile, leftHalfTile, rightHalfTile, effectiveScreenHeight, effectiveScreenWidth, effectiveScreenWidthFromSections, isWiringMirrored, setIsWiringMirrored, wiringData, showDataLabels, showPowerLabels, sections,
    isManualPowerModalOpen, setIsManualPowerModalOpen, selectedTileForPower, applyManualPowerWiring,
    isManualDataModalOpen, setIsManualDataModalOpen, selectedTileForData, applyManualDataWiring, createDataGroupFromStart,
    handleFreehandCancel,
    isSyncing,
    pixelMapMode,
    setPixelMapMode,
    canUseAdvancedMode,
   } = usePixelMap();
  const viewportRef = useRef<HTMLDivElement>(null);
  const { user, isAdmin } = useAuth();
  const [renameValue, setRenameValue] = useState("");
  const [isRenaming, setIsRenaming] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [screenToDelete, setScreenToDelete] = useState<string | null>(null);
  const [hasAutoFitted, setHasAutoFitted] = useState(false);
  const [toolPanelOpen, setToolPanelOpen] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [showAdvancedPrompt, setShowAdvancedPrompt] = useState(false);

  useEffect(() => {
    if (!isSyncing) setLastSyncAt(Date.now());
  }, [isSyncing]);

  const dimensions = currentScreen.dimensions;
  
  const handleRename = (screenId: string) => {
    if (renameValue.trim()) {
      renameScreen(screenId, renameValue.trim());
      setIsRenaming(null);
      setRenameValue("");
    }
  }

  const totalWidth = useMemo(() => {
    if (!activeBounds || !currentScreen) return 0;
    if (sections.length > 0) return sections.reduce((sum, section) => sum + section.columnCount * section.tileWidthPx, 0);
    let width = 0;
    for (let x = activeBounds.minX; x <= activeBounds.maxX; x++) {
      const isLeftHalf = currentScreen.leftHalfTile && x === 0;
      const isRightHalf = currentScreen.rightHalfTile && x === effectiveScreenWidth - 1;
      width += (isLeftHalf || isRightHalf) ? dimensions.tileWidth / 2 : dimensions.tileWidth;
    }
    return width;
  }, [activeBounds, dimensions.tileWidth, effectiveScreenWidth, currentScreen, sections]);
  
  const totalHeight = useMemo(() => {
    if (!activeBounds || !currentScreen) return 0;
    const sectionTileHeight = sections[0]?.tileHeightPx;
    let height = 0;
    for (let y = activeBounds.minY; y <= activeBounds.maxY; y++) {
      const isTopHalfRow = currentScreen.topHalfTile && y === 0;
      const isBottomHalfRow = currentScreen.bottomHalfTile && y === effectiveScreenHeight - 1;
      const tileHeight = sectionTileHeight ?? dimensions.tileHeight;
      height += (isTopHalfRow || isBottomHalfRow) ? tileHeight / 2 : tileHeight;
    }
    return height;
  }, [activeBounds, dimensions.tileHeight, effectiveScreenHeight, currentScreen, sections]);


  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1));
  
  const handleFitToScreen = () => {
    if (!viewportRef.current) return;

    const viewportWidth = viewportRef.current.clientWidth;
    const viewportHeight = viewportRef.current.clientHeight;

    let contentWidth = 0;
    let contentHeight = 0;

    switch (activeTab) {
      case 'grid':
      case 'wiring':
        contentWidth = fullGridWidth;
        contentHeight = fullGridHeight;
        break;
      case 'raster':
        if (rasterMapConfig) {
          contentWidth = rasterMapConfig.totalWidth;
          contentHeight = rasterMapConfig.totalHeight;
        }
        break;
      case 'deliverables':
      case 'equipment':
      case 'test-video':
        return;
    }

    if (contentWidth <= 0 || contentHeight <= 0) {
      setZoom(1, true);
      return;
    }

    const padding = 80;
    const scaleX = (viewportWidth - padding) / contentWidth;
    const scaleY = (viewportHeight - padding) / contentHeight;

    const newZoom = Math.min(scaleX, scaleY, 1);
    setZoom(Math.max(newZoom, 0.1), true);
  };
  
  const AccordionSectionTrigger = ({ icon, title, colorClass }: { icon: React.ReactNode, title: string, colorClass?: string }) => (
    <AccordionTrigger className={`w-full bg-card hover:bg-muted/50 px-4 py-3 rounded-lg text-base font-semibold border data-[state=closed]:shadow-sm ${colorClass ?? ''}`}>
      <div className="flex items-center gap-3">
        {icon}
        <span>{title}</span>
      </div>
    </AccordionTrigger>
  );

  const handleTabChange = (tab: string) => {
    if (tab === 'wiring' && (activeTool === 'delete' || activeTool === 'color' || activeTool === 'power' || activeTool === 'data')) {
      setActiveTool('label');
    }
    if (tab !== 'wiring' && (activeTool === 'freehand-power' || activeTool === 'freehand-data')) {
      setActiveTool('label');
      handleFreehandCancel();
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    const tabLabels: Record<string, string> = {
      grid: "LED Grid",
      wiring: "Wiring Diagram",
      raster: "Raster Map",
      deliverables: "Content Deliverables",
      equipment: "Equipment",
      "test-video": "Test Video",
      "tech-doc": "Technical Document",
    };
    void trackActivity("tool_view", {
      name: `Opened ${tabLabels[activeTab] ?? activeTab}`,
      pagePath: "/app",
      tab: activeTab,
      screenName: currentScreen.name,
    });
  }, [activeTab, currentScreen.name]);

  const dataPortsCount = wiringData ? wiringData.filter(d => d.dataLabel).length : 0;
  const powerPortsCount = wiringData ? wiringData.filter(d => d.powerPortLabel).length : 0;
  let portCount = 0;
  let portLabelText = '';

  if (showDataLabels) {
    portCount = dataPortsCount;
    portLabelText = 'Data Ports';
  } else if (showPowerLabels) {
    portCount = powerPortsCount;
    portLabelText = 'Power Ports';
  }
  
  const fullGridHeight = useMemo(() => {
    if (!currentScreen) return 0;
    const sectionTileHeight = sections[0]?.tileHeightPx;
    let height = 0;
    for (let i = 0; i < effectiveScreenHeight; i++) {
        const isTopHalfRow = currentScreen.topHalfTile && i === 0;
        const isBottomHalfRow = currentScreen.bottomHalfTile && i === effectiveScreenHeight - 1;
        const tileHeight = sectionTileHeight ?? dimensions.tileHeight;
        height += (isTopHalfRow || isBottomHalfRow) ? tileHeight / 2 : tileHeight;
    }
    return height;
  }, [effectiveScreenHeight, dimensions.tileHeight, currentScreen, sections]);

  const fullGridWidth = useMemo(() => {
    if (!currentScreen) return 0;
    if (sections.length > 0) return sections.reduce((sum, section) => sum + section.columnCount * section.tileWidthPx, 0);
    let width = 0;
    for (let i = 0; i < effectiveScreenWidth; i++) {
        const isLeftHalf = currentScreen.leftHalfTile && i === 0;
        const isRightHalf = currentScreen.rightHalfTile && i === effectiveScreenWidth - 1;
        width += (isLeftHalf || isRightHalf) ? dimensions.tileWidth / 2 : dimensions.tileWidth;
    }
    return width;
  }, [effectiveScreenWidth, dimensions.tileWidth, currentScreen, sections, effectiveScreenWidthFromSections]);

  useEffect(() => {
    if (viewportRef.current && fullGridWidth > 0 && fullGridHeight > 0 && !hasAutoFitted) {
      const timer = setTimeout(() => {
        handleFitToScreen();
        setHasAutoFitted(true);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [fullGridWidth, fullGridHeight, hasAutoFitted]);

  useEffect(() => {
    setHasAutoFitted(false);
  }, [currentScreenId, dimensions.screenWidth, dimensions.screenHeight]);

  return (
    <TestVideoSettingsProvider>
    <TechnicalDocumentProvider>
    <div className="flex h-full w-full overflow-hidden">
      {isManualPowerModalOpen && (
        <Suspense fallback={null}>
          <ManualPowerWiringModal
            isOpen={isManualPowerModalOpen}
            onClose={() => setIsManualPowerModalOpen(false)}
            onSubmit={(data) => {
              if (selectedTileForPower !== null) {
                applyManualPowerWiring({ startTileId: selectedTileForPower, ...data });
              }
            }}
          />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <ManualDataWiringModal
          isOpen={isManualDataModalOpen}
          onClose={() => setIsManualDataModalOpen(false)}
          onSubmit={(data) => {
            if (selectedTileForData !== null) {
              applyManualDataWiring({ startTileId: selectedTileForData, ...data });
            }
          }}
          onSubmitGroup={(data) => {
            if (selectedTileForData !== null) {
              createDataGroupFromStart({ startTileId: selectedTileForData, ...data });
            }
          }}
        />
      </Suspense>
      <Suspense fallback={null}>
        <FreehandLabelDialog />
      </Suspense>
      <AlertDialog open={showAdvancedPrompt} onOpenChange={setShowAdvancedPrompt}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Advanced mode requires an account</AlertDialogTitle>
            <AlertDialogDescription>
              Sign in or create an account to unlock the full pixel-map editor and cloud project saving.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue with Basic</AlertDialogCancel>
            <AlertDialogAction onClick={() => window.location.assign('/login')}>Sign in or create account</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the screen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (screenToDelete) {
                deleteScreen(screenToDelete);
                setScreenToDelete(null);
              }
            }}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Tool panel */}
      <div
        className={`flex-shrink-0 min-w-0 border-r bg-sidebar flex flex-col overflow-hidden transition-[width] duration-200 ease-linear ${toolPanelOpen ? 'w-80' : 'w-0'}`}
      >
        <div className="flex h-full min-w-0 w-full flex-col overflow-hidden">
          <ScrollArea className="min-w-0 w-full flex-1">
            <Accordion
              type="multiple"
              className="flex min-w-0 w-full flex-col gap-2 p-4"
            >
              <AccordionItem value="project" className="w-full border-none">
                <AccordionSectionTrigger icon={<Package className="size-5" />} title="Project" colorClass="border-l-4 border-l-blue-500" />
                <AccordionContent className="bg-background border rounded-b-lg -mt-2 space-y-6 p-4">
                  <div>
                    <div className="mb-4">
                      <h3 className="font-semibold">Project Files</h3>
                      <p className="text-sm text-muted-foreground">Save your work or load a previous project.</p>
                    </div>
                    <PixelMapActions />
                  </div>
                  <Separator />
                  <div>
                    <div className="mb-4">
                      <h3 className="font-semibold">Downloads</h3>
                      <p className="text-sm text-muted-foreground">Download generated grid images, raster maps and wiring diagrams.</p>
                    </div>
                    <DownloadsControls />
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="screens" className="w-full border-none">
                <AccordionSectionTrigger icon={<ScreenShare className="size-5" />} title="Screens" colorClass="border-l-4 border-l-emerald-500" />
                <AccordionContent className="bg-background border rounded-b-lg -mt-2 space-y-6 p-4">
                  <TooltipProvider delayDuration={300}>
                  <div className="space-y-2">
                    {screens.map(screen => (
                      <div key={screen.id} className="flex items-center justify-between rounded-md border p-2 bg-muted/20">
                        {isRenaming === screen.id ? (
                          <Input
                            autoFocus
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onBlur={() => handleRename(screen.id)}
                            onKeyDown={(e) => e.key === 'Enter' && handleRename(screen.id)}
                            className="h-8"
                          />
                        ) : (
                          <div className="flex items-center gap-2 flex-grow min-w-0">
                            <Button
                              variant={screen.id === currentScreenId ? 'secondary' : 'ghost'}
                              size="sm"
                              className="flex-grow justify-start"
                              onClick={() => setCurrentScreenId(screen.id)}
                            >
                              {screen.name}
                            </Button>
                            {onlineUsers
                              .filter((u) => !u.isLocal && u.currentScreenId === screen.id)
                              .map((u) => (
                                <Tooltip key={u.sessionId}>
                                  <TooltipTrigger asChild>
                                    <div
                                      className="h-5 w-5 rounded-full border border-background shrink-0 flex items-center justify-center text-[8px] text-white font-medium"
                                      style={{ backgroundColor: u.color }}
                                    >
                                      {u.email?.slice(0, 1).toUpperCase()}
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="right" className="text-xs">
                                    {u.email} is on this screen
                                  </TooltipContent>
                                </Tooltip>
                              ))}
                          </div>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setIsRenaming(screen.id); setRenameValue(screen.name); }}>
                              <Pencil className="mr-2 size-4" /> Rename
                            </DropdownMenuItem>
                             <DropdownMenuItem onClick={() => duplicateScreen(screen.id)}>
                              <Copy className="mr-2 size-4" /> Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={screens.findIndex(s => s.id === screen.id) === 0}
                              onClick={() => moveScreenUp(screen.id)}
                            >
                              <ChevronUp className="mr-2 size-4" /> Move Up
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={screens.findIndex(s => s.id === screen.id) === screens.length - 1}
                              onClick={() => moveScreenDown(screen.id)}
                            >
                              <ChevronDown className="mr-2 size-4" /> Move Down
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => {
                                setScreenToDelete(screen.id);
                                setDeleteDialogOpen(true);
                              }}
                            >
                              <Trash className="mr-2 size-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                  </div>
                  </TooltipProvider>
                  <Button onClick={addNewScreen} variant="outline" className="w-full">
                    <Plus className="mr-2" />
                    Add New Screen
                  </Button>
                </AccordionContent>
              </AccordionItem>

              {activeTab === 'tech-doc' && isAdmin && (
                <AccordionItem value="technical-document" className="w-full border-none">
                  <AccordionSectionTrigger icon={<FileText className="size-5" />} title="Technical Document" colorClass="border-l-4 border-l-blue-500" />
                  <AccordionContent className="min-w-0 max-w-full overflow-hidden rounded-b-lg border bg-background -mt-2 p-4">
                    <TechnicalDocumentControls />
                  </AccordionContent>
                </AccordionItem>
              )}

              {activeTab === 'test-video' && (
                <AccordionItem value="test-video-settings" className="w-full border-none">
                  <AccordionSectionTrigger icon={<MonitorPlay className="size-5" />} title="Test Video Settings" colorClass="border-l-4 border-l-cyan-500" />
                  <AccordionContent className="bg-background border rounded-b-lg -mt-2 p-4">
                    <TestVideoControls />
                  </AccordionContent>
                </AccordionItem>
              )}

              {activeTab === 'equipment' && (
                <AccordionItem value="devices" className="w-full border-none">
                  <AccordionSectionTrigger icon={<Server className="size-5" />} title="Devices" colorClass="border-l-4 border-l-sky-500" />
                  <AccordionContent className="bg-background border rounded-b-lg -mt-2 space-y-6 p-4">
                    <DevicesPanel />
                  </AccordionContent>
                </AccordionItem>
              )}
              {activeTab === 'grid' && (
                <>
                  <AccordionItem value="grid-setup" className="w-full border-none">
                    <AccordionSectionTrigger icon={<LayoutGrid className="size-5" />} title="Grid Setup" colorClass="border-l-4 border-l-amber-500" />
                    <AccordionContent className="bg-background border rounded-b-lg -mt-2 space-y-6 p-4">
                      <div>
                        <div className="mb-4">
                          <h3 className="font-semibold">Dimensions</h3>
                          <p className="text-sm text-muted-foreground">Define the size of your LED tiles and the overall screen grid.</p>
                        </div>
                        <DimensionControls />
                      </div>
                      <Separator />
                      <div>
                        <div className="mb-4">
                          <h3 className="font-semibold">Appearance</h3>
                          <p className="text-sm text-muted-foreground">Customize the look of the LED tiles.</p>
                        </div>
                        <AppearanceControls />
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="labeling" className="w-full border-none">
                    <AccordionSectionTrigger icon={<CaseSensitive className="size-5" />} title="Labeling" colorClass="border-l-4 border-l-orange-500" />
                     <AccordionContent className="p-4 bg-background border rounded-b-lg -mt-2">
                       <p className="text-sm text-muted-foreground pb-4">Customize the labels on the LED tiles.</p>
                       <LabelControls />
                     </AccordionContent>
                  </AccordionItem>
                </>
              )}

              {activeTab === 'wiring' && (
                <AccordionItem value="wiring" className="w-full border-none">
                  <AccordionSectionTrigger icon={<GitBranch className="size-5" />} title="Wiring" colorClass="border-l-4 border-l-rose-500" />
                  <AccordionContent className="bg-background border rounded-b-lg -mt-2 space-y-6 p-4">
                     <div>
                      <div className="mb-4">
                        <h3 className="font-semibold">Data Wiring</h3>
                        <p className="text-sm text-muted-foreground">Define data wiring patterns and port settings.</p>
                      </div>
                      <Suspense fallback={
                        <div className="space-y-3">
                          <Skeleton className="h-4 w-1/2" />
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      }><WiringControls /></Suspense>
                    </div>
                    <Separator />
                    <div>
                      <div className="mb-4">
                        <h3 className="font-semibold">Power Wiring</h3>
                        <p className="text-sm text-muted-foreground">Define how many tiles are on each power circuit.</p>
                      </div>
                      <Suspense fallback={
                        <div className="space-y-3">
                          <Skeleton className="h-4 w-1/2" />
                          <Skeleton className="h-10 w-full" />
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-10 w-full" />
                        </div>
                      }><PowerControls /></Suspense>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
              
              {(activeTab === 'grid' || activeTab === 'wiring') && (
                <AccordionItem value="editing" className="w-full border-none">
                  <AccordionSectionTrigger icon={<Wand2 className="size-5" />} title="Editing Tools" colorClass="border-l-4 border-l-violet-500" />
                  <AccordionContent className="p-4 bg-background border rounded-b-lg -mt-2">
                    <p className="text-sm text-muted-foreground pb-4">Select a tool to apply to the grid or restore deleted tiles.</p>
                    <div className="space-y-4 pt-4">
                      <EditTools />
                      {activeTool === 'color' && <Suspense fallback={<Skeleton className="h-24 w-full" />}><ColorToolControls /></Suspense>}
                      <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Trash2 className="size-4 text-muted-foreground" />
                          <span className="text-sm font-medium">Deleted Tiles</span>
                        </div>
                        <span className="font-mono text-lg font-bold">{deletedCount}</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Palette className="size-4 text-muted-foreground" />
                          <span className="text-sm font-medium">Colored Tiles</span>
                        </div>
                        <span className="font-mono text-lg font-bold">{coloredCount}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                         <Button onClick={resetAllColors} variant="outline" size="sm" className="w-full min-w-0">
                            <Eraser className="shrink-0 mr-1.5 h-3.5 w-3.5" />
                            <span className="truncate">Reset Colors</span>
                        </Button>
                        <Button onClick={restoreDeletedTiles} variant="outline" size="sm" className="w-full min-w-0">
                            <RotateCcw className="shrink-0 mr-1.5 h-3.5 w-3.5" />
                            <span className="truncate">Restore</span>
                        </Button>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}

              {activeTab === 'raster' && (
                <AccordionItem value="export" className="w-full border-none">
                  <AccordionSectionTrigger icon={<FileOutput className="size-5" />} title="Media Output" colorClass="border-l-4 border-l-cyan-500" />
                  <AccordionContent className="p-4 bg-background border rounded-b-lg -mt-2">
                    <p className="text-sm text-muted-foreground pb-4">Create raster maps for media servers.</p>
                    <MediaOutputControls />
                  </AccordionContent>
                </AccordionItem>
              )}

              {activeTab === 'deliverables' && (
                <AccordionItem value="project-details" className="w-full border-none">
                  <AccordionSectionTrigger icon={<Info className="size-5" />} title="Project Info" colorClass="border-l-4 border-l-teal-500" />
                  <AccordionContent className="p-4 bg-background border rounded-b-lg -mt-2">
                    <Suspense fallback={
                      <div className="space-y-3">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                      </div>
                    }><ProjectDetailsControls /></Suspense>
                  </AccordionContent>
                </AccordionItem>
              )}

            </Accordion>
          </ScrollArea>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-h-0">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-col h-full w-full">
           <header className="sticky top-0 z-10 flex-shrink-0 bg-background p-2 border-b">
            <div className="flex items-center justify-between flex-wrap gap-x-4 gap-y-2 w-full">
               <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setToolPanelOpen(o => !o)}
                  aria-label="Toggle tool panel"
                >
                  {toolPanelOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
                </Button>
                <div className="flex items-center gap-1 rounded-lg border bg-muted/30 p-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={pixelMapMode === 'basic' ? 'secondary' : 'ghost'}
                    className="h-7 px-3 text-xs"
                    onClick={() => setPixelMapMode('basic')}
                  >
                    Basic
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={pixelMapMode === 'advanced' ? 'secondary' : 'ghost'}
                    className="h-7 px-3 text-xs"
                    onClick={() => {
                      if (canUseAdvancedMode) setPixelMapMode('advanced');
                      else setShowAdvancedPrompt(true);
                    }}
                  >
                    Advanced
                  </Button>
                </div>
                {projectSwitcher}
                <div className="flex items-center gap-4 whitespace-nowrap">
                  <div className="text-sm text-muted-foreground whitespace-nowrap">
                    Res: <span className="font-mono">{Math.round(totalWidth)}px</span> x <span className="font-mono">{Math.round(totalHeight)}px</span>
                  </div>
                  {activeTab === 'wiring' && portCount > 0 && (
                    <>
                      <Separator orientation="vertical" className="h-6" />
                      <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                        ({portCount} {portLabelText})
                      </span>
                    </>
                  )}
                </div>
               </div>

               <div className="flex items-center gap-2">
                 {activeTab === 'wiring' && (
                   <div className="flex items-center space-x-2">
                     <Switch id="mirror-switch" checked={isWiringMirrored} onCheckedChange={setIsWiringMirrored} />
                     <Label htmlFor="mirror-switch" className="flex items-center gap-2 whitespace-nowrap"><RefreshCw className="size-4" /> Mirror</Label>
                   </div>
                 )}
                 {activeTab !== 'deliverables' && activeTab !== 'test-video' && (
                   <>
                     <Separator orientation="vertical" className="h-6 mx-1" />
                     <div className="flex items-center gap-1">
                       <Button onClick={handleZoomOut} variant="ghost" size="icon" className="h-8 w-8" aria-label="Zoom Out">
                         <ZoomOut />
                       </Button>
                       <div className="w-14 text-center font-mono text-sm" title="Current Zoom">
                         {Math.round(zoom * 100)}%
                       </div>
                       <Button onClick={handleZoomIn} variant="ghost" size="icon" className="h-8 w-8" aria-label="Zoom In">
                         <ZoomIn />
                       </Button>
                     </div>
                     <Separator orientation="vertical" className="h-6 mx-1" />
                     <Button onClick={handleFitToScreen} variant="ghost" size="icon" className="h-8 w-8" aria-label="Fit to Screen">
                       <Expand />
                     </Button>
                   </>
                 )}
                 <Separator orientation="vertical" className="h-6 mx-1" />
                 <PresenceBar
                   onlineUsers={onlineUsers}
                   isSyncing={isSyncing}
                   lastSyncAt={lastSyncAt}
                   onShareClick={onShareClick ?? (() => {})}
                   currentScreenId={currentScreenId}
                   activeTab={activeTab}
                   screens={screens.map(s => ({ id: s.id, name: s.name }))}
                 />
               </div>
             </div>
           </header>
          <div className="flex-1 flex min-h-0">
          <div className="flex-1 min-w-0 flex flex-col min-h-0">
          {(() => {
            const sameScreenTab = onlineUsers.filter((u) => !u.isLocal && u.currentScreenId === currentScreenId && u.activeTab === activeTab);
            if (sameScreenTab.length === 0) return null;
            const screenName = screens.find((s) => s.id === currentScreenId)?.name ?? "this screen";
            const tabLabel = activeTab === 'grid' ? 'LED Grid' : activeTab === 'wiring' ? 'Wiring Diagram' : activeTab === 'raster' ? 'Raster Map' : activeTab === 'equipment' ? 'Equipment' : activeTab === 'test-video' ? 'Test Video' : 'Deliverables';
            return (
              <div className="flex items-center gap-2 bg-amber-500/10 border-b border-amber-500/30 px-4 py-1.5 text-xs text-amber-700 dark:text-amber-400">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <span>
                  <strong>Heads up:</strong> {sameScreenTab.map((u) => u.email).join(", ")} {sameScreenTab.length === 1 ? "is" : "are"} also editing &ldquo;{screenName}&rdquo; ({tabLabel}). Coordinate to avoid overwriting each other&apos;s changes.
                </span>
              </div>
            );
          })()}
          <div className="flex-1 overflow-auto bg-muted/20" ref={viewportRef}>
              <TabsContent value="grid" className="mt-0 p-8">
                <div className="inline-block relative" style={{ width: fullGridWidth * zoom, height: fullGridHeight * zoom }}>
                  <LedGrid />
                  <RemoteCursors onlineUsers={onlineUsers} />
                </div>
                {activeTab === 'grid' && (
                  <Suspense fallback={null}>
                    <WiringLoadPreview />
                  </Suspense>
                )}
              </TabsContent>
              <TabsContent value="wiring" className="mt-0 p-8">
                <div className="inline-block" style={{ width: fullGridWidth * zoom, height: fullGridHeight * zoom }}>
                  <WiringDiagram />
                </div>
                {activeTab === 'wiring' && (
                  <Suspense fallback={null}>
                    <WiringLoadPreview />
                  </Suspense>
                )}
              </TabsContent>
              <TabsContent value="raster" className="mt-0 p-8">
                 <div className="inline-block" style={{ width: (rasterMapConfig?.totalWidth ?? 0) * zoom, height: (rasterMapConfig?.totalHeight ?? 0) * zoom }}>
                  <Suspense fallback={<TabContentSkeleton />}><RasterMapPreview /></Suspense>
                </div>
              </TabsContent>
              <TabsContent value="equipment" className="mt-0 p-8 flex justify-center items-start data-[state=inactive]:hidden">
                <Suspense fallback={<TabContentSkeleton centered />}><EquipmentView /></Suspense>
              </TabsContent>
              <TabsContent value="deliverables" className="mt-0 p-8 flex justify-center items-start data-[state=inactive]:hidden">
                <Suspense fallback={<TabContentSkeleton centered />}><DeliverablesView /></Suspense>
              </TabsContent>
              <TabsContent value="test-video" className="mt-0 px-8 pb-8 pt-0 flex justify-center items-start data-[state=inactive]:hidden">
                <Suspense fallback={<TabContentSkeleton centered />}><TestVideoView /></Suspense>
              </TabsContent>
              {isAdmin && (
                <TabsContent value="tech-doc" className="mt-0 p-4 flex justify-center items-start data-[state=inactive]:hidden">
                  <Suspense fallback={<TabContentSkeleton centered />}><TechnicalDocumentView /></Suspense>
                </TabsContent>
              )}
          </div>
          </div>
          <TabRail activeTab={activeTab} onSelect={handleTabChange} adminTabs={isAdmin} />
          </div>
        </Tabs>
      </div>
    </div>
    </TechnicalDocumentProvider>
    </TestVideoSettingsProvider>
  );
}

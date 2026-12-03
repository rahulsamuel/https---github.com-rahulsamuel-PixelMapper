'use client';

import { useState, useEffect, useRef } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { Rack } from './rack';
import { EquipmentSidebar } from './equipment-sidebar';
import { EquipmentPropertiesPanel } from './equipment-properties-panel';
import type { EquipmentItem, RackBay, RackItem, RackSide, RackWidth } from '@/lib/rack-data';
import { defaultEquipmentLibrary } from '@/lib/rack-data';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, LayoutGrid, Download, ChevronLeft, ChevronRight, ImageIcon, Type } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { downloadRackPng, type RackExportMode } from '@/lib/rack-download';
import { usePersistentState } from '@/hooks/use-persistent-state';
import { SavedProjectPicker } from '@/components/calculator/saved-project-picker';
import { useSavedPixelMapSelection } from '@/hooks/use-saved-pixel-map-selection';
import { loadRackDrawingSettings, saveRackDrawingSettings } from '@/lib/project-tab-saves';
import { checkSaveTarget } from '@/lib/project-selection-guard';
import { ProjectMismatchDialog } from '@/components/projects/project-mismatch-dialog';
import { useSaveActivity } from '@/contexts/save-activity-context';

interface RackState {
  id: number;
  name: string;
  ru: number;
  width: RackWidth;
  items: RackItem[];
}

interface RackSettings {
  racks: RackState[];
  nextRackId: number;
}

function parseRackSettings(raw: unknown): RackSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const nextRackId = s.nextRackId;
  if (!Array.isArray(s.racks) || typeof nextRackId !== 'number') return null;
  const rawRacks = s.racks as Array<Partial<RackState>>;
  const valid = rawRacks.every(r =>
    r !== null &&
    typeof r === 'object' &&
    typeof r.id === 'number' &&
    typeof r.name === 'string' &&
    typeof r.ru === 'number' &&
    Array.isArray(r.items)
  );
  if (!valid) return null;
  const racks: RackState[] = rawRacks.map(r => ({
    id: r.id as number,
    name: r.name as string,
    ru: Math.max(1, Math.round(r.ru as number)),
    width: r.width === 'double' ? 'double' : 'single',
    items: (r.items as RackItem[]).map(item => ({
      ...item,
      bay: item.bay === 1 ? 1 : 0,
      ipAddress: typeof item.ipAddress === 'string' && item.ipAddress.trim() ? item.ipAddress.trim() : undefined,
    })),
  }));
  return { racks, nextRackId };
}

async function fetchEquipmentLibrary(): Promise<EquipmentItem[]> {
  try {
    const res = await fetch('/api/rack-equipment');
    if (!res.ok) throw new Error('Failed to load');
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return defaultEquipmentLibrary;
    return data;
  } catch {
    return defaultEquipmentLibrary;
  }
}

export function RackBuilder() {
  const [racks, setRacks] = usePersistentState<RackState[]>('rack-builder:racks', [
    { id: 1, name: 'Main Rack', ru: 24, width: 'single', items: [] },
  ]);
  const [nextRackId, setNextRackId] = usePersistentState<number>('rack-builder:nextRackId', 2);
  const [equipmentLibrary, setEquipmentLibrary] = useState<EquipmentItem[]>(defaultEquipmentLibrary);
  const [activeSide, setActiveSide] = usePersistentState<RackSide>('rack-builder:activeSide', 'front');
  const [showImages, setShowImages] = usePersistentState<boolean>('rack-builder:showImages', true);
  const [libraryVersion, setLibraryVersion] = useState(0);
  const { signedIn, summaries, listLoading, listError, activeProjectId, activeProject, projectError, selectProject, refreshActiveProject, tabIdentifiers } = useSavedPixelMapSelection();
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { isSaving: saving, trackSave } = useSaveActivity();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [mismatchOpen, setMismatchOpen] = useState(false);
  const [pendingSwitch, setPendingSwitch] = useState<{ projectId: string | null } | null>(null);
  const requestedProjectRef = useRef<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<{ rackId: number; instanceId: string } | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  const currentSnapshot = JSON.stringify({ racks, nextRackId });
  const hasUnsavedChanges = activeProjectId !== null && savedSnapshot !== currentSnapshot;

  useEffect(() => {
    fetchEquipmentLibrary().then(setEquipmentLibrary);
  }, [libraryVersion]);

  const loadProject = async (projectId: string) => {
    setSaveError(null);
    setNotice(null);
    const { data, error } = await loadRackDrawingSettings(projectId);
    if (requestedProjectRef.current !== projectId) return;
    if (error) {
      setSaveError(error);
      return;
    }
    const saved = parseRackSettings(data);
    if (saved) {
      setRacks(saved.racks);
      setNextRackId(saved.nextRackId);
      setSavedSnapshot(JSON.stringify(saved));
    } else {
      setSavedSnapshot(currentSnapshot);
      setNotice('This project has no saved rack drawing yet. Save to keep these racks with it.');
    }
  };

  const handleSelectProject = async (projectId: string | null) => {
    requestedProjectRef.current = projectId;
    setSavedSnapshot(null);
    setNotice(null);
    setSaveError(null);
    const project = await selectProject(projectId);
    if (projectId && project) loadProject(projectId);
  };

  const requestSelectProject = (projectId: string | null) => {
    if (hasUnsavedChanges) {
      setPendingSwitch({ projectId });
      return;
    }
    handleSelectProject(projectId);
  };

  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || !activeProjectId) return;
    restoredRef.current = true;
    requestedProjectRef.current = activeProjectId;
    loadProject(activeProjectId);
  });

  const handleSave = () => trackSave(async () => {
    if (!activeProjectId) return;
    const check = await checkSaveTarget(activeProjectId, 'rack_drawing', tabIdentifiers.rack_drawing ?? null);
    if (check === 'mismatch') {
      setMismatchOpen(true);
      return;
    }
    if (check === 'error') {
      setSaveError('Could not verify this project. Please try again.');
      return;
    }
    setSaveError(null);
    const snapshot = currentSnapshot;
    const { success, error } = await saveRackDrawingSettings(activeProjectId, { racks, nextRackId });
    if (!success) {
      setSaveError(error ?? 'Could not save to the project.');
      return;
    }
    await refreshActiveProject();
    setSavedSnapshot(snapshot);
    setNotice(null);
  });

  const addRack = () => {
    setRacks(prev => [...prev, { id: nextRackId, name: `Rack ${nextRackId}`, ru: 24, width: 'single', items: [] }]);
    setNextRackId(prev => prev + 1);
  };

  const setRackWidth = (rackId: number, width: RackWidth) => {
    setRacks(prev => prev.map(rack => {
      if (rack.id !== rackId) return rack;
      if (width === 'single' && rack.items.some(item => item.bay === 1)) {
        setNotice('Move equipment from Bay B before changing this rack to single width.');
        return rack;
      }
      return { ...rack, width };
    }));
  };

  const deleteRack = (rackId: number) => {
    setRacks(prev => prev.filter(r => r.id !== rackId));
  };

  const renameRack = (rackId: number, name: string) => {
    setRacks(prev => prev.map(r => r.id === rackId ? { ...r, name } : r));
  };

  // force=true skips the confirmation (already confirmed in Rack component)
  const resizeRack = (rackId: number, ru: number, force?: boolean) => {
    setRacks(prev => prev.map(r => {
      if (r.id !== rackId) return r;
      // When force=true, remove items that don't fit; otherwise Rack component handles the dialog
      const validItems = force
        ? r.items.filter(item => item.ru <= ru)
        : r.items;
      return { ...r, ru, items: validItems };
    }));
  };

  const clearAllRacks = () => {
    setRacks(prev => prev.map(r => ({ ...r, items: [] })));
    setSelectedItem(null);
  };

  const renameItem = (rackId: number, instanceId: string, name: string) => {
    setRacks(prev => prev.map(rack =>
      rack.id !== rackId ? rack : {
        ...rack,
        items: rack.items.map(item =>
          item.instanceId !== instanceId ? item : {
            ...item,
            customName: name || undefined,
          }
        ),
      }
    ));
  };

  const handleDrop = (rackId: number, item: EquipmentItem, targetRu: number, side: RackSide, bay: RackBay) => {
    setRacks(prev => prev.map(rack => {
      if (rack.id !== rackId) return rack;
      if (targetRu < 1 || targetRu + item.ru - 1 > rack.ru) return rack;
      // Conflict check: only items on the same side and bay conflict
      const sideItems = rack.items.filter(i => i.side === side && (i.bay ?? 0) === bay);
      for (let i = 0; i < item.ru; i++) {
        const checkRu = targetRu - i;
        if (sideItems.some(existing =>
          existing.ru >= checkRu && existing.ru - existing.equipment.ru + 1 <= checkRu
        )) return rack;
      }
      const newItem: RackItem = {
        instanceId: crypto.randomUUID(),
        equipment: item,
        ru: targetRu,
        side,
        bay,
      };
      return { ...rack, items: [...rack.items, newItem].sort((a, b) => b.ru - a.ru) };
    }));
  };

  const moveItem = (rackId: number, item: RackItem, newRu: number, bay: RackBay = item.bay ?? 0) => {
    setRacks(prev => prev.map(rack => {
      if (rack.id !== rackId) return rack;
      const others = rack.items.filter(i => i.instanceId !== item.instanceId);
      if (newRu < 1 || newRu + item.equipment.ru - 1 > rack.ru) return rack;
      const sideOthers = others.filter(i => i.side === item.side && (i.bay ?? 0) === bay);
      for (let i = 0; i < item.equipment.ru; i++) {
        const checkRu = newRu - i;
        if (sideOthers.some(existing =>
          existing.ru >= checkRu && existing.ru - existing.equipment.ru + 1 <= checkRu
        )) return rack;
      }
      const moved = { ...item, ru: newRu, bay };
      return { ...rack, items: [...others, moved].sort((a, b) => b.ru - a.ru) };
    }));
  };

  const removeItem = (rackId: number, instanceId: string) => {
    setRacks(prev => prev.map(rack =>
      rack.id !== rackId ? rack : { ...rack, items: rack.items.filter(i => i.instanceId !== instanceId) }
    ));
    setSelectedItem(sel => (sel && sel.rackId === rackId && sel.instanceId === instanceId ? null : sel));
  };

  const updateItemIp = (rackId: number, instanceId: string, ip: string) => {
    setRacks(prev => prev.map(rack =>
      rack.id !== rackId ? rack : {
        ...rack,
        items: rack.items.map(item =>
          item.instanceId !== instanceId ? item : { ...item, ipAddress: ip || undefined }
        ),
      }
    ));
  };

  const handleSelectItem = (rackId: number, instanceId: string) => {
    setSelectedItem({ rackId, instanceId });
    setPanelCollapsed(false);
  };

  const deleteRackWithSelection = (rackId: number) => {
    deleteRack(rackId);
    setSelectedItem(sel => (sel && sel.rackId === rackId ? null : sel));
  };

  const downloadAll = (mode: RackExportMode = 'color') => {
    racks.forEach(r => downloadRackPng(r.name, r.ru, r.items, showImages, mode, r.width));
  };

  const totalItems = racks.reduce((sum, r) => sum + r.items.length, 0);

  const selectedRack = selectedItem ? racks.find(r => r.id === selectedItem.rackId) ?? null : null;
  const selectedRackItem = selectedRack && selectedItem
    ? selectedRack.items.find(i => i.instanceId === selectedItem.instanceId) ?? null
    : null;
  const selectedRackId = selectedRackItem ? selectedItem?.rackId ?? null : null;

  return (
    <DndProvider backend={HTML5Backend}>
      <ProjectMismatchDialog
        open={mismatchOpen}
        onBackToList={() => { setMismatchOpen(false); handleSelectProject(null); }}
        onClose={() => setMismatchOpen(false)}
      />
      <AlertDialog open={pendingSwitch !== null} onOpenChange={(open) => { if (!open) setPendingSwitch(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch projects without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              This project&apos;s rack drawing has changes that haven&apos;t been saved. If you switch now, those changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay here</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const target = pendingSwitch?.projectId ?? null;
                setPendingSwitch(null);
                handleSelectProject(target);
              }}
            >
              Switch without saving
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="flex h-[calc(100svh-3.5rem)] overflow-hidden">
        <EquipmentSidebar
          equipment={equipmentLibrary}
          activeSide={activeSide}
          showImages={showImages}
          onEquipmentAdded={() => setLibraryVersion(v => v + 1)}
          projectPicker={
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
              saveLabel="Save Rack Drawing"
              onSelectProject={requestSelectProject}
              onSave={handleSave}
            />
          }
        />

        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Toolbar */}
          <div className="flex-shrink-0 border-b bg-background px-4 py-2 flex items-center gap-3">
            {/* Side toggle */}
            <div className="flex items-center rounded-md border overflow-hidden">
              <button
                onClick={() => setActiveSide('front')}
                className={cn(
                  'px-3 py-1 text-xs font-bold tracking-wider transition-colors flex items-center gap-1.5',
                  activeSide === 'front'
                    ? 'bg-emerald-950 text-emerald-400 border-r border-emerald-800'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted border-r border-border',
                )}
              >
                <ChevronRight className="h-3 w-3" />
                FRONT
              </button>
              <button
                onClick={() => setActiveSide('rear')}
                className={cn(
                  'px-3 py-1 text-xs font-bold tracking-wider transition-colors flex items-center gap-1.5',
                  activeSide === 'rear'
                    ? 'bg-amber-950 text-amber-400'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
              >
                <ChevronLeft className="h-3 w-3" />
                REAR
              </button>
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{racks.length} {racks.length === 1 ? 'rack' : 'racks'}</span>
              {totalItems > 0 && (
                <span className="text-xs">&middot; {totalItems} items across front and rear</span>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <div className="flex items-center rounded-md border overflow-hidden">
                <button
                  onClick={() => setShowImages(true)}
                  className={cn(
                    'px-2.5 py-1 text-xs font-bold tracking-wide transition-colors flex items-center gap-1.5',
                    showImages
                      ? 'bg-primary text-primary-foreground border-r border-primary-foreground/20'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted border-r border-border',
                  )}
                  title="Show equipment photos"
                >
                  <ImageIcon className="h-3 w-3" />
                  Photos
                </button>
                <button
                  onClick={() => setShowImages(false)}
                  className={cn(
                    'px-2.5 py-1 text-xs font-bold tracking-wide transition-colors flex items-center gap-1.5',
                    !showImages
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                  )}
                  title="Show color blocks with text labels"
                >
                  <Type className="h-3 w-3" />
                  Blocks
                </button>
              </div>
              <Button variant="outline" size="sm" onClick={() => downloadAll('color')} title="Download all racks as a color PNG">
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download PNG
              </Button>
              <Button variant="outline" size="sm" onClick={() => downloadAll('mono')} title="Download all racks in black and white">
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download B&amp;W
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" disabled={racks.every(r => r.items.length === 0)}>
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Clear All
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear all racks?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes all equipment from every rack on both sides. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={clearAllRacks}>Clear All</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button size="sm" onClick={addRack}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Rack
              </Button>
            </div>
          </div>

          {/* Rack canvas and properties panel */}
          <div className="flex-1 min-h-0 flex overflow-hidden bg-[#0f0f0f]">
            <div className="flex-1 min-w-0 overflow-auto">
              {racks.length === 0 ? (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center space-y-3">
                    <LayoutGrid className="h-10 w-10 text-muted-foreground/30 mx-auto" />
                    <p className="text-muted-foreground text-sm">No racks. Click Add Rack to start.</p>
                    <Button onClick={addRack} size="sm">
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Add Rack
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-10 p-8 items-start min-w-max min-h-full" style={{ background: '#0f0f0f' }}>
                  {racks.map(rack => {
                    const bays: RackBay[] = rack.width === 'double' ? [0, 1] : [0];
                    return (
                      <section key={rack.id} className="space-y-3">
                        <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                          <span className="font-semibold text-foreground">{rack.name}</span>
                          <span>{rack.width === 'double' ? 'Double-wide' : 'Single-wide'} · {rack.ru}U</span>
                        </div>
                        <div className="flex gap-8 items-start">
                          <div className="space-y-2">
                            <div className="text-[11px] font-bold tracking-[0.2em] text-emerald-400">FRONT VIEW</div>
                            <div className="flex gap-4 items-start">
                              {bays.map(bay => (
                                <Rack
                                  key={`front-${rack.id}-${bay}`}
                                  id={rack.id}
                                  name={rack.name}
                                  ru={rack.ru}
                                  width={rack.width}
                                  bay={bay}
                                  items={rack.items}
                                  activeSide="front"
                                  showHeader={bay === 0}
                                  onDrop={handleDrop}
                                  onMove={moveItem}
                                  onRemove={removeItem}
                                  onDelete={deleteRackWithSelection}
                                  onRename={renameRack}
                                  onResize={resizeRack}
                                  onWidthChange={setRackWidth}
                                  onRenameItem={renameItem}
                                  selectedInstanceId={selectedItem?.rackId === rack.id ? selectedItem.instanceId : undefined}
                                  onSelectItem={handleSelectItem}
                                  showImages={showImages}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="text-[11px] font-bold tracking-[0.2em] text-amber-300">REAR VIEW</div>
                            <div className="flex gap-4 items-start">
                              {bays.map(bay => (
                                <Rack
                                  key={`rear-${rack.id}-${bay}`}
                                  id={rack.id}
                                  name={rack.name}
                                  ru={rack.ru}
                                  width={rack.width}
                                  bay={bay}
                                  items={rack.items}
                                  activeSide="rear"
                                  showHeader={false}
                                  onDrop={handleDrop}
                                  onMove={moveItem}
                                  onRemove={removeItem}
                                  onDelete={deleteRackWithSelection}
                                  onRename={renameRack}
                                  onResize={resizeRack}
                                  onWidthChange={setRackWidth}
                                  onRenameItem={renameItem}
                                  selectedInstanceId={selectedItem?.rackId === rack.id ? selectedItem.instanceId : undefined}
                                  onSelectItem={handleSelectItem}
                                  showImages={showImages}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedRackItem && (
              <EquipmentPropertiesPanel
                rackId={selectedRackId}
                item={selectedRackItem}
                activeSide={activeSide}
                collapsed={panelCollapsed}
                onToggleCollapsed={() => setPanelCollapsed(c => !c)}
                onRename={renameItem}
                onIpChange={updateItemIp}
                onRemove={removeItem}
              />
            )}
          </div>
        </div>
      </div>
    </DndProvider>
  );
}

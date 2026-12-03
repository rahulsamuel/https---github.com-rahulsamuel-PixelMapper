'use client';

import { useEffect, useState } from 'react';
import type { RackItem, RackSide } from '@/lib/rack-data';
import { EQUIPMENT_TYPE_LABELS } from '@/lib/rack-data';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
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
import {
  PanelRightClose,
  PanelRightOpen,
  MousePointerClick,
  Trash2,
  Server,
  Zap,
  Network,
  Package,
  Tv,
  HelpCircle,
} from 'lucide-react';

const TYPE_ICONS: Record<string, React.ElementType> = {
  processor: Server,
  power: Zap,
  network: Network,
  utility: Package,
  media: Tv,
  other: HelpCircle,
};

export function EquipmentPropertiesPanel({
  rackId,
  item,
  activeSide,
  collapsed,
  onToggleCollapsed,
  onRename,
  onIpChange,
  onRemove,
}: {
  rackId: number | null;
  item: RackItem | null;
  activeSide: RackSide;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onRename: (rackId: number, instanceId: string, name: string) => void;
  onIpChange: (rackId: number, instanceId: string, ip: string) => void;
  onRemove: (rackId: number, instanceId: string) => void;
}) {
  const [nameValue, setNameValue] = useState('');
  const [ipValue, setIpValue] = useState('');

  useEffect(() => {
    setNameValue(item ? (item.customName ?? item.equipment.name) : '');
    setIpValue(item?.ipAddress ?? '');
  }, [item?.instanceId, item?.customName, item?.ipAddress]);

  if (collapsed) {
    return (
      <aside className="h-full w-10 flex-shrink-0 border-l bg-background/60 backdrop-blur-sm flex items-start justify-center pt-3">
        <button
          onClick={onToggleCollapsed}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Open properties panel"
        >
          <PanelRightOpen className="h-4 w-4" />
        </button>
      </aside>
    );
  }

  if (!item) {
    return (
      <aside className="h-full w-72 flex-shrink-0 border-l bg-background/60 backdrop-blur-sm flex flex-col">
        <div className="flex-shrink-0 border-b px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">Properties</span>
          <button
            onClick={onToggleCollapsed}
            className="text-muted-foreground hover:text-foreground transition-colors"
            title="Collapse panel"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <MousePointerClick className="h-8 w-8 text-muted-foreground/30 mx-auto" />
            <p className="text-sm text-muted-foreground">Select equipment on a rack to view and edit its details.</p>
          </div>
        </div>
      </aside>
    );
  }

  const displayName = item.customName ?? item.equipment.name;
  const Icon = TYPE_ICONS[item.equipment.type] ?? HelpCircle;
  const previewImage = activeSide === 'front' ? item.equipment.frontImageUrl : item.equipment.rearImageUrl;

  const commitName = () => {
    if (rackId === null) return;
    const trimmed = nameValue.trim();
    if (trimmed && trimmed !== item.equipment.name) onRename(rackId, item.instanceId, trimmed);
    else if (!trimmed || trimmed === item.equipment.name) onRename(rackId, item.instanceId, '');
  };

  const commitIp = () => {
    if (rackId === null) return;
    const trimmed = ipValue.trim();
    if (trimmed !== (item.ipAddress ?? '')) onIpChange(rackId, item.instanceId, trimmed);
  };

  return (
    <aside className="h-full w-72 flex-shrink-0 border-l bg-background/60 backdrop-blur-sm flex flex-col">
      <div className="flex-shrink-0 border-b px-4 py-2.5 flex items-center justify-between">
        <span className="text-xs font-bold tracking-[0.18em] text-muted-foreground uppercase">Properties</span>
        <button
          onClick={onToggleCollapsed}
          className="text-muted-foreground hover:text-foreground transition-colors"
          title="Collapse panel"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Preview */}
        <div
          className="rounded-md border overflow-hidden flex items-center justify-center"
          style={{
            height: item.equipment.ru * 32,
            minHeight: 44,
            background: `linear-gradient(135deg, ${item.equipment.color}ee 0%, ${item.equipment.color}99 100%)`,
          }}
        >
          {previewImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewImage} alt={displayName} className="w-full h-full object-contain" draggable={false} />
          ) : (
            <Icon className="h-6 w-6 text-white/70" />
          )}
        </div>

        {/* Name */}
        <div className="space-y-1.5">
          <Label htmlFor="equip-name" className="text-xs text-muted-foreground">Equipment name</Label>
          <Input
            id="equip-name"
            value={nameValue}
            onChange={e => setNameValue(e.target.value)}
            onBlur={commitName}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitName(); } }}
            placeholder={item.equipment.name}
            className="h-8 text-sm"
          />
        </div>

        {/* IP address */}
        <div className="space-y-1.5">
          <Label htmlFor="equip-ip" className="text-xs text-muted-foreground">IP address</Label>
          <Input
            id="equip-ip"
            value={ipValue}
            onChange={e => setIpValue(e.target.value)}
            onBlur={commitIp}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitIp(); } }}
            placeholder="e.g. 192.168.1.50"
            className="h-8 text-sm font-mono"
          />
          <p className="text-xs text-muted-foreground">Leave empty if this unit has no IP address.</p>
        </div>

        {/* Read-only details */}
        <div className="rounded-md border divide-y text-sm">
          <DetailRow label="Type" value={EQUIPMENT_TYPE_LABELS[item.equipment.type]} />
          {item.equipment.model && <DetailRow label="Model" value={item.equipment.model} />}
          <DetailRow label="Size" value={`${item.equipment.ru}U`} />
          {item.equipment.wattage ? <DetailRow label="Power" value={`${item.equipment.wattage}W`} /> : null}
          <DetailRow label="Side" value={item.side === 'front' ? 'Front' : 'Rear'} />
          <DetailRow label="Position" value={`RU ${item.ru} – ${item.ru - item.equipment.ru + 1}`} />
        </div>

        {/* Remove */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive">
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Remove from rack
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove {displayName}?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the equipment from the rack. The library item stays available for placing again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (rackId !== null) onRemove(rackId, item.instanceId);
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </aside>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between px-3 py-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs font-medium font-mono">{value}</span>
    </div>
  );
}

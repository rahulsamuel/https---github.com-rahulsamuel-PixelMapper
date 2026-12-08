"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePixelMap } from "@/contexts/pixel-map-context";

export function FreehandLabelDialog() {
  const {
    isFreehandLabelDialogOpen,
    pendingFreehandPath,
    submitFreehandLabel,
    cancelFreehandLabel,
    freehandPaths,
  } = usePixelMap();

  const [label, setLabel] = useState("");
  const [backupLabel, setBackupLabel] = useState("");

  const kind = pendingFreehandPath?.kind;
  const isData = kind === 'data';

  useEffect(() => {
    if (!isFreehandLabelDialogOpen || !kind) return;
    const siblings = freehandPaths.filter(p => p.kind === kind);
    if (isData) {
      const maxNum = siblings.reduce((max, p) => {
        const m = p.label.match(/\d+/);
        return m ? Math.max(max, parseInt(m[0], 10)) : max;
      }, 0);
      setLabel(`D${maxNum + 1}`);
      setBackupLabel("");
    } else {
      const maxNum = siblings.reduce((max, p) => {
        const m = p.label.match(/\d+/);
        return m ? Math.max(max, parseInt(m[0], 10)) : max;
      }, 0);
      setLabel(`P${maxNum + 1}`);
      setBackupLabel("");
    }
  }, [isFreehandLabelDialogOpen, kind, freehandPaths]);

  if (!pendingFreehandPath) return null;

  return (
    <Dialog open={isFreehandLabelDialogOpen} onOpenChange={(open) => { if (!open) cancelFreehandLabel(); }}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Name this {isData ? 'data line' : 'power circuit'}</DialogTitle>
          <DialogDescription>
            Dragged across {pendingFreehandPath.tileIds.length} tile{pendingFreehandPath.tileIds.length === 1 ? '' : 's'}. The tiles keep the exact order you drew.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="freehand-label">{isData ? 'Data line label' : 'Circuit label'}</Label>
            <Input
              id="freehand-label"
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={isData ? 'e.g. D1' : 'e.g. P1'}
              onKeyDown={(e) => { if (e.key === 'Enter' && label.trim()) submitFreehandLabel(label.trim(), backupLabel.trim() || undefined); }}
            />
          </div>
          {isData && (
            <div className="space-y-2">
              <Label htmlFor="freehand-backup">Backup label (optional)</Label>
              <Input
                id="freehand-backup"
                value={backupLabel}
                onChange={(e) => setBackupLabel(e.target.value)}
                placeholder="e.g. D1B"
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={cancelFreehandLabel}>Discard</Button>
          <Button onClick={() => submitFreehandLabel(label.trim() || (isData ? 'Data line' : 'Circuit'), backupLabel.trim() || undefined)}>
            Save {isData ? 'data line' : 'circuit'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

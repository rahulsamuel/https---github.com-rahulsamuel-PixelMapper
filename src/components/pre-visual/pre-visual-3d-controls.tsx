import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";

export type PreVisual3DSettings = {
  w?: number;
  h?: number;
  d?: number;
  c?: number;
  r?: number;
  half: "h" | "w";
  hn: number;
  curve: "concave" | "convex";
  a: number;
  m: "none" | "flown" | "absen" | "roe";
  camera: "front" | "side" | "back" | "top";
  seams: boolean;
  screenOn: boolean;
};

interface PreVisual3DControlsProps {
  settings: PreVisual3DSettings;
  screens: { id: string; name: string }[];
  selectedScreenId: string | null;
  onChange: (patch: Partial<PreVisual3DSettings>) => void;
  onSelectScreen: (screenId: string) => void;
}

const fieldClassName = "h-8 text-xs";

export function PreVisual3DControls({ settings, screens, selectedScreenId, onChange, onSelectScreen }: PreVisual3DControlsProps) {
  return (
    <div className="space-y-4">
      <div>
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">LED Wall 3D</Label>
        <p className="mt-1 text-xs text-muted-foreground">Adjust the wall and mounting directly in the preview.</p>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Screen</Label>
        <Select value={selectedScreenId ?? ""} onValueChange={onSelectScreen}>
          <SelectTrigger className={fieldClassName}>
            <SelectValue placeholder="Select a screen" />
          </SelectTrigger>
          <SelectContent>
            {screens.map((screen) => (
              <SelectItem key={screen.id} value={screen.id}>{screen.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <div className="grid grid-cols-2 gap-2">
        <NumberField label="Tile width (mm)" value={settings.w} onChange={(w) => onChange({ w })} />
        <NumberField label="Tile height (mm)" value={settings.h} onChange={(h) => onChange({ h })} />
        <NumberField label="Depth (mm)" value={settings.d} onChange={(d) => onChange({ d })} />
        <NumberField label="Columns" value={settings.c} onChange={(c) => onChange({ c })} />
        <NumberField label="Rows" value={settings.r} onChange={(r) => onChange({ r })} />
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Half tiles</Label>
        <Select value={settings.half} onValueChange={(half: "h" | "w") => onChange({ half })}>
          <SelectTrigger className={fieldClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="h">Half height (top rows)</SelectItem>
            <SelectItem value="w">Half width (right columns)</SelectItem>
          </SelectContent>
        </Select>
        <NumberField label="Half rows or columns" value={settings.hn} onChange={(hn) => onChange({ hn })} />
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Curve</Label>
        <div className="grid grid-cols-2 gap-2">
          <Select value={settings.curve} onValueChange={(curve: "concave" | "convex") => onChange({ curve })}>
            <SelectTrigger className={fieldClassName}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="concave">Concave</SelectItem>
              <SelectItem value="convex">Convex</SelectItem>
            </SelectContent>
          </Select>
          <NumberField label="Angle (°)" value={settings.a} onChange={(a) => onChange({ a })} />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Mounting</Label>
        <Select value={settings.m} onValueChange={(m: PreVisual3DSettings["m"]) => onChange({ m })}>
          <SelectTrigger className={fieldClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            <SelectItem value="flown">Flown</SelectItem>
            <SelectItem value="absen">Ground: Absen PL style</SelectItem>
            <SelectItem value="roe">Ground: ROE style</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Camera</Label>
        <div className="grid grid-cols-2 gap-2">
          {(["front", "side", "back", "top"] as const).map((camera) => (
            <Button
              key={camera}
              variant={settings.camera === camera ? "default" : "outline"}
              size="sm"
              className="h-8 text-xs capitalize"
              onClick={() => onChange({ camera })}
            >
              {camera}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <CheckRow label="Show seams" checked={settings.seams} onChange={(seams) => onChange({ seams })} />
        <CheckRow label="Screen on" checked={settings.screenOn} onChange={(screenOn) => onChange({ screenOn })} />
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <label className="space-y-1">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <Input
        className={fieldClassName}
        type="number"
        min={0}
        value={value ?? ""}
        onChange={(event) => {
          const value = Number(event.target.value);
          onChange(Number.isFinite(value) && value > 0 ? value : undefined);
        }}
      />
    </label>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-foreground">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      {label}
    </label>
  );
}

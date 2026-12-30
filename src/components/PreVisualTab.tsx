import { useCallback, useEffect, useRef } from "react";
import type { PreVisual3DSettings } from "@/components/pre-visual/pre-visual-3d-controls";

type Props = Partial<PreVisual3DSettings> & {
  w?: number;
  h?: number;
  d?: number;
  c?: number;
  r?: number;
};

const cameraValues: Record<NonNullable<Props["camera"]>, string> = {
  front: "0,0,1",
  side: "1,0,0",
  back: "0,0,-1",
  top: "0,1,0.01",
};

export default function PreVisualTab(props: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  const syncViewer = useCallback(() => {
    const document = frameRef.current?.contentDocument;
    if (!document) return;

    const values: Array<[string, number | string | undefined]> = [
      ["w", props.w ?? 500],
      ["h", props.h ?? 500],
      ["d", props.d ?? 80],
      ["c", props.c ?? 6],
      ["r", props.r ?? 4],
      ["half", props.half ?? "h"],
      ["hn", props.hn ?? 0],
      ["curve", props.curve ?? "concave"],
      ["a", props.a ?? 0],
      ["m", props.m ?? "flown"],
    ];
    let changedElement: HTMLInputElement | HTMLSelectElement | null = null;

    for (const [id, value] of values) {
      if (value === undefined) continue;
      const element = document.getElementById(id);
      if (!element || (element.tagName !== "INPUT" && element.tagName !== "SELECT")) continue;
      const field = element as HTMLInputElement | HTMLSelectElement;
      const nextValue = String(value);
      if (field.value !== nextValue) {
        field.value = nextValue;
        changedElement ??= field;
      }
    }

    const checkboxes: Array<[string, boolean | undefined]> = [
      ["seams", props.seams],
      ["on", props.screenOn],
    ];
    for (const [id, checked] of checkboxes) {
      if (checked === undefined) continue;
      const element = document.getElementById(id);
      if (!element || element.tagName !== "INPUT") continue;
      const checkbox = element as HTMLInputElement;
      if (checkbox.checked !== checked) {
        checkbox.checked = checked;
        changedElement ??= checkbox;
      }
    }

    if (changedElement) {
      const changeEvent = document.createEvent("Event");
      changeEvent.initEvent("change", true, false);
      changedElement.dispatchEvent(changeEvent);
    }

    if (props.camera) {
      const cameraButton = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-v]"))
        .find((button) => button.dataset.v === cameraValues[props.camera as NonNullable<Props["camera"]>]);
      cameraButton?.click();
    }
  }, [props.a, props.c, props.curve, props.d, props.h, props.half, props.hn, props.m, props.r, props.screenOn, props.seams, props.w, props.camera]);

  const handleLoad = useCallback(() => {
    const document = frameRef.current?.contentDocument;
    if (!document) return;

    let style = document.getElementById("mapmyled-3d-host-style") as HTMLStyleElement | null;
    if (!style || style.tagName !== "STYLE") {
      style = document.createElement("style");
      style.id = "mapmyled-3d-host-style";
      document.head.appendChild(style);
    }
    style.textContent = `
      :root { --bg: #080b10 !important; --panel: #080b10 !important; --ink: #e8edf5 !important; --line: #263244 !important; }
      html, body { background: #080b10 !important; }
      #view {
        background-color: #080b10 !important;
        background-image: radial-gradient(circle, rgba(112, 132, 158, .22) 1px, transparent 1px) !important;
        background-size: 24px 24px !important;
      }
      #ui { display: none !important; visibility: hidden !important; }
    `;
    const controls = document.getElementById("ui");
    if (controls) {
      controls.hidden = true;
      controls.setAttribute("aria-hidden", "true");
      controls.style.display = "none";
    }
    syncViewer();
  }, [syncViewer]);

  useEffect(() => {
    syncViewer();
  }, [syncViewer]);

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#080b10]">
      <iframe
        ref={frameRef}
        title="LED wall pre-visual"
        src="/led-wall-3d.html"
        onLoad={handleLoad}
        className="h-full min-h-0 w-full border-0"
      />
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import type { PreVisual3DSettings } from "@/components/pre-visual/pre-visual-3d-controls";
import type { Screen } from "@/contexts/pixel-map-types";
import { paintPixelMapTexture } from "@/components/pre-visual/pixel-map-texture";

type Props = Partial<PreVisual3DSettings> & {
  w?: number;
  h?: number;
  d?: number;
  c?: number;
  r?: number;
  screen?: Screen | null;
};

type ViewerHook = {
  tex?: { image: unknown; needsUpdate: boolean };
  cv?: HTMLCanvasElement;
  build?: () => void;
  look?: (a: number, b: number, c: number) => void;
};

const cameraValues: Record<NonNullable<Props["camera"]>, string> = {
  front: "0,0,1",
  side: "1,0,0",
  back: "0,0,-1",
  top: "0,1,0.01",
};

export default function PreVisualTab(props: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const viewerRef = useRef<ViewerHook | null>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const lastAutosaveRef = useRef<string | null>(null);

  const getViewer = useCallback((): ViewerHook | null => {
    if (viewerRef.current) return viewerRef.current;
    const win = frameRef.current?.contentWindow as (Window & { __mml3d?: ViewerHook }) | null;
    if (win?.__mml3d) {
      viewerRef.current = win.__mml3d;
      return viewerRef.current;
    }
    return null;
  }, []);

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

  // Repaint the wall texture with the selected screen's Pixel Map. The texture
  // spans the whole wall front, so labels and overlays bend with the curve.
  const paintTexture = useCallback((screen: Screen | null | undefined) => {
    const viewer = getViewer();
    if (!viewer?.tex || !viewer.cv) return false;
    if (!props.screenOn || !screen) return false;

    const result = paintPixelMapTexture(screen, () => {
      viewer.tex!.needsUpdate = true;
    });
    if (!result) return false;

    const texture = viewer.tex;
    const textureCanvas = texture.image as HTMLCanvasElement | undefined;
    if (!textureCanvas || typeof textureCanvas.getContext !== "function") return false;
    const tctx = textureCanvas.getContext("2d");
    const rctx = result.canvas.getContext("2d");
    if (!tctx || !rctx) return false;
    // Only resize (which clears the canvas) when the dimensions actually change,
    // otherwise repaints flash a blank texture for one frame.
    if (textureCanvas.width !== result.canvas.width) textureCanvas.width = result.canvas.width;
    if (textureCanvas.height !== result.canvas.height) textureCanvas.height = result.canvas.height;
    tctx.drawImage(result.canvas, 0, 0);
    texture.needsUpdate = true;
    return true;
  }, [getViewer, props.screenOn]);

  useEffect(() => {
    paintTexture(props.screen);
  }, [paintTexture, props.screen]);

  // The iframe finishes loading after React's first paint attempt — retry
  // briefly until the viewer hook appears, then paint.
  useEffect(() => {
    if (!props.screen) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (getViewer() || attempts > 40) {
        window.clearInterval(timer);
        paintTexture(props.screen);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [getViewer, paintTexture, props.screen]);

  // Live updates without saving: the Pixel Map tab debounces its state into
  // localStorage ("pixel-mapper-autosave"). Other tabs hear that via the
  // storage event; the same tab (this one hosts no writer) hears nothing, so
  // poll lightly as a fallback.
  useEffect(() => {
    const applyAutosave = (raw: string | null) => {
      if (!raw || !props.screen) return;
      if (raw === lastAutosaveRef.current) return;
      lastAutosaveRef.current = raw;
      try {
        const data = JSON.parse(raw);
        const screens: Screen[] = Array.isArray(data?.screens) ? data.screens : [];
        const match = screens.find(s => s.id === props.screen?.id);
        if (match) paintTexture(match);
      } catch { /* ignore malformed autosave */ }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === "pixel-mapper-autosave") applyAutosave(event.newValue);
    };
    window.addEventListener("storage", onStorage);
    const timer = window.setInterval(() => {
      applyAutosave(localStorage.getItem("pixel-mapper-autosave"));
    }, 2000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [paintTexture, props.screen, props.screen?.id]);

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
    viewerRef.current = null;
    syncViewer();
    paintTexture(props.screen);
    lastAutosaveRef.current = null;
    setViewerReady(true);
  }, [syncViewer, paintTexture, props.screen]);

  useEffect(() => {
    syncViewer();
  }, [syncViewer]);

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#080b10]">
      {/* Hidden until its dark theme is applied, so the viewer's light default
          theme never flashes. color-scheme dark keeps about:blank dark too. */}
      <iframe
        ref={frameRef}
        title="LED wall pre-visual"
        src="/led-wall-3d.html"
        onLoad={handleLoad}
        className="h-full min-h-0 w-full border-0"
        style={{ colorScheme: "dark", visibility: viewerReady ? "visible" : "hidden" }}
      />
    </div>
  );
}

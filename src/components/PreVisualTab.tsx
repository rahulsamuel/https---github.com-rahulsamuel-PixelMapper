import { useRef } from "react";
import type { PreVisual3DSettings } from "@/components/pre-visual/pre-visual-3d-controls";

type Props = Partial<PreVisual3DSettings> & {
  w?: number;
  h?: number;
  d?: number;
  c?: number;
  r?: number;
};

export default function PreVisualTab(props: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const query = new URLSearchParams(
    Object.entries(props)
      .filter(([, value]) => value !== undefined && typeof value !== "boolean" && value !== "front" && value !== "side" && value !== "back" && value !== "top")
      .map(([key, value]) => [key, String(value)])
  ).toString();

  const handleLoad = () => {
    const document = frameRef.current?.contentDocument;
    if (!document) return;

    const style = document.createElement("style");
    style.textContent = `
      :root { --bg: #080b10 !important; --panel: #080b10 !important; --ink: #e8edf5 !important; --line: #263244 !important; }
      html, body { background: #080b10 !important; }
      #view {
        background-color: #080b10 !important;
        background-image: radial-gradient(circle, rgba(112, 132, 158, .22) 1px, transparent 1px) !important;
        background-size: 24px 24px !important;
      }
      #ui { display: none !important; }
    `;
    document.head.appendChild(style);

    const seams = document.getElementById("seams") as HTMLInputElement | null;
    const screenOn = document.getElementById("on") as HTMLInputElement | null;
    if (seams && props.seams !== undefined) seams.checked = props.seams;
    if (screenOn && props.screenOn !== undefined) screenOn.checked = props.screenOn;
    seams?.dispatchEvent(new Event("change", { bubbles: true }));
    screenOn?.dispatchEvent(new Event("change", { bubbles: true }));

    if (props.camera) {
      const cameraValues: Record<NonNullable<Props["camera"]>, string> = {
        front: "0,0,1",
        side: "1,0,0",
        back: "0,0,-1",
        top: "0,1,0.01",
      };
      const cameraButton = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-v]"))
        .find((button) => button.dataset.v === cameraValues[props.camera as NonNullable<Props["camera"]>]);
      cameraButton?.click();
    }
  };

  return (
    <div className="h-full min-h-0 w-full overflow-hidden bg-[#080b10]">
      <iframe
        ref={frameRef}
        title="LED wall pre-visual"
        src={`/led-wall-3d.html${query ? `?${query}` : ""}`}
        onLoad={handleLoad}
        className="h-full min-h-0 w-full border-0"
      />
    </div>
  );
}

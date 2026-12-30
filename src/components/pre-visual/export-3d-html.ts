import type { Screen } from "@/contexts/pixel-map-types";
import type { PreVisual3DSettings } from "@/components/pre-visual/pre-visual-3d-controls";
import { paintPixelMapTexture } from "@/components/pre-visual/pixel-map-texture";

const cameraVectors: Record<PreVisual3DSettings["camera"], [number, number, number]> = {
  front: [0, 0, 1],
  side: [1, 0, 0],
  back: [0, 0, -1],
  top: [0, 1, 0.01],
};

// Builds a standalone copy of the public 3D viewer with the selected screen's
// Pixel Map baked into the front texture and the wall's current settings as the
// starting state. Orbit/zoom come from the viewer itself, same as the preview.
export async function exportWall3dHtml(
  screen: Screen | null | undefined,
  settings: PreVisual3DSettings,
  fileNameBase: string,
): Promise<void> {
  const response = await fetch("/led-wall-3d.html");
  if (!response.ok) throw new Error("Could not load the 3D viewer source.");
  const source = await response.text();

  const hook = "window.__mml3d={tex,cv,build,look};";
  if (!source.includes(hook)) throw new Error("Viewer source is missing its hook point.");

  const values: Record<string, string> = {};
  if (settings.w !== undefined) values.w = String(settings.w);
  if (settings.h !== undefined) values.h = String(settings.h);
  if (settings.d !== undefined) values.d = String(settings.d);
  if (settings.c !== undefined) values.c = String(settings.c);
  if (settings.r !== undefined) values.r = String(settings.r);
  values.half = settings.half;
  values.hn = String(settings.hn);
  values.curve = settings.curve;
  values.a = String(settings.a);
  values.m = settings.m;

  const pairs = Object.entries(values)
    .map(([id, value]) => `${JSON.stringify(id)}:${JSON.stringify(value)}`)
    .join(",");

  const textureDataUrl = screen && settings.screenOn
    ? paintPixelMapTexture(screen)?.canvas.toDataURL("image/png") ?? null
    : null;

  // The injected code runs inside the viewer's own script scope, where the
  // control helper ($), texture canvas (cv), texture (tex), build and look
  // functions live — they are not reachable from a separate script tag.
  const injection = `
;(function(){
 var vals={${pairs}};
 for(var k in vals){var el=$(k);if(el)el.value=vals[k];}
 var seamsEl=$('seams');if(seamsEl)seamsEl.checked=${settings.seams ? "true" : "false"};
 var onEl=$('on');if(onEl)onEl.checked=${settings.screenOn ? "true" : "false"};
 build();
 look(${cameraVectors[settings.camera].join(",")});
${textureDataUrl ? `
 var img=new Image();
 img.onload=function(){cv.width=img.width;cv.height=img.height;cv.getContext('2d').drawImage(img,0,0);tex.needsUpdate=true;};
 img.src=${JSON.stringify(textureDataUrl)};` : ""}
})();`;

  const html = source.replace(hook, hook + injection);

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${fileNameBase}.html`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

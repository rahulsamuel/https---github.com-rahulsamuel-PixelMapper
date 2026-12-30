import type { Screen } from "@/contexts/pixel-map-types";
import type { PreVisual3DSettings } from "@/components/pre-visual/pre-visual-3d-controls";
import { paintPixelMapTexture } from "@/components/pre-visual/pixel-map-texture";

const cameraVectors: Record<PreVisual3DSettings["camera"], [number, number, number]> = {
  front: [0, 0, 1],
  side: [1, 0, 0],
  back: [0, 0, -1],
  top: [0, 1, 0.01],
};

function feetInches(mm: number): string {
  const totalInches = mm / 25.4;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round((totalInches - feet * 12) * 10) / 10;
  return inches === 0 ? `${feet}'` : `${feet}' ${inches}"`;
}

// Embeds text as a JavaScript string literal that is also safe inside an HTML
// <script> block: quotes and backslashes escaped, and "</" broken up so the
// HTML parser can never see a closing script tag inside the string.
function jsLiteral(value: string): string {
  return JSON.stringify(value).replace(/<\//g, "<\\/");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTiles(count: number): string {
  return Number.isInteger(count) ? String(count) : String(Math.round(count * 10) / 10);
}

const mountingLabels: Record<PreVisual3DSettings["m"], string> = {
  none: "None",
  flown: "Flown",
  absen: "Ground supported (Absen PL style)",
  roe: "Ground supported (ROE style)",
};

// Builds a standalone copy of the public 3D viewer showing only the dark
// preview, with the selected screen's Pixel Map baked into the front texture
// and a draggable read-only info card. Orbit/zoom come from the viewer itself.
async function readDataUrl(path: string): Promise<string | null> {
  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const HOOK = "window.__mml3d={tex,cv,build,look};";

// The dev/preview server injects its own scripts into the viewer file it serves,
// and those scripts contain unescaped script tags that corrupt the file when it
// is saved and opened standalone — there is no clean document boundary to scrub
// on. Instead, rebuild the standalone page from the viewer's own clean pieces:
// its stylesheet, its body markup, its application script (located by the unique
// host hook it ends with), and the 3D libraries fetched fresh from their CDNs.
function extractViewerPieces(source: string): { css: string; markup: string; appScript: string } {
  const styles = Array.from(source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g), (m) => m[1]);
  const css = styles.find((block) => block.includes(":root{--bg")) ?? styles[0];
  const viewStart = source.indexOf('<div id="view"');
  const uiStart = source.indexOf('<div id="ui"', viewStart);
  const markupEnd = uiStart === -1 ? -1 : source.indexOf("<script", uiStart);
  const hookIndex = source.lastIndexOf(HOOK);
  const scriptStart = hookIndex === -1 ? -1 : source.lastIndexOf("<script", hookIndex);
  const scriptEnd = hookIndex === -1 ? -1 : source.indexOf("</script>", hookIndex);
  if (!css || viewStart === -1 || uiStart === -1 || markupEnd === -1 || scriptStart === -1 || scriptEnd === -1) {
    throw new Error("Could not read the 3D viewer source.");
  }
  return {
    css,
    markup: source.slice(viewStart, markupEnd),
    appScript: source
      .slice(source.indexOf(">", scriptStart) + 1, scriptEnd)
      .replace(/<\/script/gi, "<\\/script"),
  };
}

async function fetchViewerLibraries(source: string): Promise<string> {
  const urls = Array.from(source.matchAll(/<script src="(https?:\/\/([^"]+))"><\/script>/g), (m) => m[1]);
  const contents = await Promise.all(
    urls.map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Could not prepare the standalone 3D viewer.");
      return (await response.text()).replace(/<\/script/gi, "<\\/script");
    }),
  );
  return contents.map((content) => `<script>${content}</script>`).join("\n");
}

export async function exportWall3dHtml(
  screen: Screen | null | undefined,
  settings: PreVisual3DSettings,
  projectName: string | null,
  fileNameBase: string,
): Promise<void> {
  const response = await fetch("/led-wall-3d.html");
  if (!response.ok) throw new Error("Could not load the 3D viewer source.");
  const source = await response.text();
  const { css, markup, appScript } = extractViewerPieces(source);
  const libraries = await fetchViewerLibraries(source);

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

  const tileWmm = settings.w ?? 0;
  const tileHmm = settings.h ?? 0;
  const columns = settings.c ?? 0;
  const rows = settings.r ?? 0;
  const halfExtra = settings.hn > 0 ? settings.hn * 0.5 : 0;
  const totalWidthTiles = columns + (settings.half === "w" ? halfExtra : 0);
  const totalHeightTiles = rows + (settings.half === "h" ? halfExtra : 0);
  const totalWidthMm = columns * tileWmm + (settings.half === "w" ? halfExtra * tileWmm : 0);
  const totalHeightMm = rows * tileHmm + (settings.half === "h" ? halfExtra * tileHmm : 0);

  const textureDataUrl =
    settings.screenOn && screen ? paintPixelMapTexture(screen)?.canvas.toDataURL("image/png") ?? null : null;
  let pixelWidth = 0;
  let pixelHeight = 0;
  if (screen) {
    const effectiveWidth =
      screen.dimensions.screenWidth + (screen.leftHalfTile ? 1 : 0) + (screen.rightHalfTile ? 1 : 0);
    const effectiveHeight =
      screen.dimensions.screenHeight + (screen.topHalfTile ? 1 : 0) + (screen.bottomHalfTile ? 1 : 0);
    pixelWidth = effectiveWidth * screen.dimensions.tileWidth;
    pixelHeight = effectiveHeight * screen.dimensions.tileHeight;
    if (textureDataUrl) {
      const painted = paintPixelMapTexture(screen);
      if (painted) {
        pixelWidth = painted.totalGridPixelWidth;
        pixelHeight = painted.totalGridPixelHeight;
      }
    }
  }

  const [iconDataUrl, wordmarkDataUrl] = await Promise.all([
    readDataUrl("/MapMyLED_app_icon.png"),
    readDataUrl("/MapMyLED_wordmark_transparent copy 2.png"),
  ]);
  const logoMarkup =
    iconDataUrl || wordmarkDataUrl
      ? `<div style="display:flex;align-items:center;gap:9px;padding:12px 14px 10px;border-bottom:1px solid rgba(90,110,140,.2)">${
          iconDataUrl
            ? `<img src="${iconDataUrl}" alt="" style="display:block;width:28px;height:28px;object-fit:contain;border-radius:6px">`
            : ""
        }${
          wordmarkDataUrl
            ? `<img src="${wordmarkDataUrl}" alt="MapMyLED" style="display:block;width:142px;height:auto;max-height:32px;object-fit:contain;object-position:left center">`
            : ""
        }</div>`
      : "";

  const info = {
    project: escapeHtml(projectName?.trim() || "Untitled project"),
    screen: escapeHtml(screen?.name ?? "Screen"),
    tiles: `${formatTiles(totalWidthTiles)} × ${formatTiles(totalHeightTiles)} tiles`,
    pixels: pixelWidth > 0 ? `${pixelWidth} × ${pixelHeight} px` : "—",
    metric:
      totalWidthMm > 0 && totalHeightMm > 0
        ? `${(totalWidthMm / 1000).toFixed(2)} × ${(totalHeightMm / 1000).toFixed(2)} m`
        : "—",
    imperial:
      totalWidthMm > 0 && totalHeightMm > 0
        ? `${feetInches(totalWidthMm)} × ${feetInches(totalHeightMm)}`
        : "—",
    mounting: mountingLabels[settings.m],
  };
  const screenshotFileName = JSON.stringify(`${fileNameBase}-3d-view.png`);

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
 var ui=document.getElementById('ui');if(ui)ui.style.display='none';
 var style=document.createElement('style');
 style.textContent='html,body{background:#080b10!important;color-scheme:dark}#view{background-color:#080b10!important;background-image:radial-gradient(circle,rgba(112,132,158,.22) 1px,transparent 1px)!important;background-size:24px 24px!important}';
 document.head.appendChild(style);
${textureDataUrl ? `
 var img=new Image();
 img.onload=function(){cv.width=img.width;cv.height=img.height;cv.getContext('2d').drawImage(img,0,0);tex.needsUpdate=true;};
 img.src=${JSON.stringify(textureDataUrl)};` : ""}
 var card=document.createElement('div');
 card.style.cssText='position:fixed;top:16px;left:16px;z-index:9999;min-width:230px;max-width:300px;font:13px/1.45 system-ui,-apple-system,sans-serif;color:#e8edf5;background:rgba(13,18,26,.92);backdrop-filter:blur(8px);border:1px solid rgba(90,110,140,.35);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.5);overflow:hidden;user-select:none';
 card.innerHTML=${jsLiteral(logoMarkup + `<div id="mml-info-head" style="display:flex;align-items:center;gap:8px;padding:10px 14px;cursor:grab;background:rgba(255,255,255,.04);border-bottom:1px solid rgba(90,110,140,.25)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8fa7c7" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg><span style="font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#8fa7c7">LED wall info</span></div><div style="padding:12px 14px 14px"><div style="font-size:14px;font-weight:700;color:#f4f7fb">${info.project}</div><div style="font-size:12px;color:#9fb2cc;margin-top:1px">${info.screen}</div><div style="margin-top:10px;border-top:1px solid rgba(90,110,140,.2);padding-top:10px;display:grid;grid-template-columns:auto 1fr;gap:5px 14px;font-size:12px"><span style="color:#8fa7c7">Size (tiles)</span><span style="font-weight:600;text-align:right">${info.tiles}</span><span style="color:#8fa7c7">Resolution</span><span style="font-weight:600;text-align:right">${info.pixels}</span><span style="color:#8fa7c7">Metric</span><span style="font-weight:600;text-align:right">${info.metric}</span><span style="color:#8fa7c7">Imperial</span><span style="font-weight:600;text-align:right">${info.imperial}</span><span style="color:#8fa7c7">Rigging</span><span style="font-weight:600;text-align:right">${info.mounting}</span></div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:14px"><button type="button" data-mml-camera="0,0,1" style="font:inherit;font-size:12px;color:#263343;background:#e8edf4;border:1px solid #c1ccd9;border-radius:7px;padding:8px 4px;cursor:pointer">Front</button><button type="button" data-mml-camera="1,0,0" style="font:inherit;font-size:12px;color:#263343;background:#e8edf4;border:1px solid #c1ccd9;border-radius:7px;padding:8px 4px;cursor:pointer">Side</button><button type="button" data-mml-camera="0,0,-1" style="font:inherit;font-size:12px;color:#263343;background:#e8edf4;border:1px solid #c1ccd9;border-radius:7px;padding:8px 4px;cursor:pointer">Back</button><button type="button" data-mml-camera="0,1,0.01" style="font:inherit;font-size:12px;color:#263343;background:#e8edf4;border:1px solid #c1ccd9;border-radius:7px;padding:8px 4px;cursor:pointer">Top</button></div></div>`)};
 document.body.appendChild(card);
 var cardBody=card.lastElementChild;
 var actions=document.createElement('div');
 actions.style.cssText='display:flex;flex-direction:column;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(90,110,140,.2)';
 actions.innerHTML='<button type="button" data-mml-action="screenshot" style="width:100%;font:inherit;font-size:12px;font-weight:600;color:#ffffff;background:#1857c4;border:1px solid #2f70df;border-radius:7px;padding:9px 10px;cursor:pointer">Download high-resolution PNG</button><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span style="font-size:12px;color:#8fa7c7">Lighting</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:1"><button type="button" data-mml-light="day" aria-pressed="true" style="font:inherit;font-size:12px;color:#ffffff;background:#1857c4;border:1px solid #2f70df;border-radius:7px;padding:7px 4px;cursor:pointer">Day</button><button type="button" data-mml-light="night" aria-pressed="false" style="font:inherit;font-size:12px;color:#263343;background:#e8edf4;border:1px solid #c1ccd9;border-radius:7px;padding:7px 4px;cursor:pointer">Night</button></div></div>';
 cardBody.appendChild(actions);
 var screenshotButton=actions.querySelector('[data-mml-action="screenshot"]');
 screenshotButton.addEventListener('click',function(){
  var captureRenderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
  var captureScale=Math.min(Math.max(devicePixelRatio||1,1)*2,4);
  captureRenderer.setPixelRatio(captureScale);
  captureRenderer.setSize(Math.max(1,view.clientWidth),Math.max(1,view.clientHeight),false);
  captureRenderer.setClearColor(0x080b10,1);
  captureRenderer.render(scene,cam);
  var image=captureRenderer.domElement.toDataURL('image/png');
  captureRenderer.dispose();
  var download=document.createElement('a');download.href=image;download.download=${screenshotFileName};download.click();
 });
 var hemisphere=scene.children.find(function(object){return object.isHemisphereLight;});
 var lightButtons=actions.querySelectorAll('[data-mml-light]');
 function applyLighting(mode){
  var isDay=mode==='day';
  if(hemisphere){hemisphere.intensity=isDay?1:.22;hemisphere.color.set(isDay?0xffffff:0x7184b0);hemisphere.groundColor.set(isDay?0x334455:0x06080e);}
  sun.intensity=isDay?.5:.08;sun.color.set(isDay?0xffffff:0x8ea9e8);
  lightButtons.forEach(function(button){var active=button.dataset.mmlLight===mode;button.style.background=active?'#1857c4':'#e8edf4';button.style.color=active?'#ffffff':'#263343';button.setAttribute('aria-pressed',active?'true':'false');});
 }
 lightButtons.forEach(function(button){button.addEventListener('click',function(){applyLighting(button.dataset.mmlLight);});});
 applyLighting('day');
 card.querySelectorAll('[data-mml-camera]').forEach(function(button){
  button.addEventListener('click',function(){
   var vector=button.dataset.mmlCamera.split(',').map(Number);look(vector[0],vector[1],vector[2]);
  });
 });
 var head=document.getElementById('mml-info-head');
 var dragging=false,sx=0,sy=0,ox=0,oy=0;
 head.addEventListener('pointerdown',function(e){
  if(e.button!==0)return;
  dragging=true;sx=e.clientX;sy=e.clientY;
  var r=card.getBoundingClientRect();ox=r.left;oy=r.top;
  head.setPointerCapture(e.pointerId);head.style.cursor='grabbing';e.preventDefault();
 });
 head.addEventListener('pointermove',function(e){
  if(!dragging)return;
  var nx=Math.min(Math.max(8,ox+e.clientX-sx),innerWidth-card.offsetWidth-8);
  var ny=Math.min(Math.max(8,oy+e.clientY-sy),innerHeight-card.offsetHeight-8);
  card.style.left=nx+'px';card.style.top=ny+'px';
 });
 head.addEventListener('pointerup',function(){dragging=false;head.style.cursor='grab';});
})();`;

  const html = [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${escapeHtml(projectName?.trim() || "LED wall 3D preview")}</title>`,
    `<style>${css}</style>`,
    '<style id="mml-export-first-paint">html,body{background:#080b10!important;color-scheme:dark}#view{background-color:#080b10!important;background-image:radial-gradient(circle,rgba(112,132,158,.22) 1px,transparent 1px)!important;background-size:24px 24px!important}#ui{display:none!important}</style>',
    "</head>",
    "<body>",
    markup,
    libraries,
    `<script id="app">${appScript}${injection}</script>`,
    "</body>",
    "</html>",
  ].join("\n");

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${fileNameBase}.html`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

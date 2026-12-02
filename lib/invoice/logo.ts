/** Browser-side helpers for the invoice logo. */

const MAX_SAVED_CHARS = 400_000; // matches the server's limit for a saved logo

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't read that image."));
    img.src = src;
  });
}

/**
 * Shrinks a logo so it is cheap to store and send: at most 400×160 px, keeping
 * its proportions. PNGs stay PNGs (transparency survives), JPEGs stay JPEGs.
 * Returns a data URL under the saved-logo size limit, or throws if it can't.
 */
export async function downscaleLogo(dataUrl: string): Promise<string> {
  const img = await loadImage(dataUrl);
  const isPng = dataUrl.startsWith("data:image/png");

  for (const [maxW, maxH, quality] of [
    [400, 160, 0.9],
    [300, 120, 0.85],
    [200, 80, 0.8],
  ] as const) {
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Couldn't process that image in this browser.");
    if (!isPng) {
      ctx.fillStyle = "#ffffff"; // JPEGs have no transparency
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const out = isPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
    if (out.length <= MAX_SAVED_CHARS) return out;
  }
  throw new Error("That logo is too detailed to save. Try a simpler or smaller image.");
}

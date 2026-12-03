type NativeDetector = {
  detect(source: HTMLVideoElement | ImageBitmap): Promise<{rawValue: string}[]>;
};
type NativeDetectorConstructor = {
  new(options: {formats: string[]}): NativeDetector;
  getSupportedFormats?: () => Promise<string[]>;
};

const formats = ["data_matrix","qr_code","code_128","code_39","code_93","ean_13","ean_8","itf","upc_a","upc_e","pdf417","aztec"];

export async function createTicketScanner() {
  const Native = (window as Window & {BarcodeDetector?: NativeDetectorConstructor}).BarcodeDetector;
  const supported = Native?.getSupportedFormats ? await Native.getSupportedFormats().catch(()=>[]) : formats;
  const usable = formats.filter(format => supported.includes(format));
  const native = Native && usable.length ? new Native({formats:usable}) : null;
  let fallback: Promise<import("@zxing/browser").BrowserMultiFormatReader> | undefined;
  return async (source: HTMLVideoElement | HTMLImageElement | ImageBitmap) => {
    if (native && !(source instanceof HTMLImageElement)) {
      try {
        const matches = (await native.detect(source)).map(result=>result.rawValue);
        const coreFormats = ["qr_code", "data_matrix", "code_128"];
        if (matches.length || coreFormats.every(format=>usable.includes(format))) return matches;
      } catch { /* try the software reader */ }
    }
    fallback ??= import("@zxing/browser").then(({BrowserMultiFormatReader})=>new BrowserMultiFormatReader());
    const reader = await fallback;
    const canvas = document.createElement("canvas");
    const width = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
    const height = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
    if (!width || !height) return [];
    const ratio = Math.min(1, 1600 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const context = canvas.getContext("2d");
    if (!context) return [];
    context.drawImage(source,0,0,canvas.width,canvas.height);
    try { return [reader.decodeFromCanvas(canvas).getText()]; } catch { return []; }
  };
}

export async function loadTicketImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    const loaded = new Promise<void>((resolve,reject)=>{
      image.onload = ()=>resolve();
      image.onerror = ()=>reject(new Error("Could not read image"));
    });
    image.src = url;
    await loaded;
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

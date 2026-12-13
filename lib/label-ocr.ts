import { createWorker } from "tesseract.js";

export type OcrProgress = {
  progress: number;
  status: string;
};

export type PreparedLabelImage = {
  canvas: HTMLCanvasElement;
  upload: Blob;
};

async function decodeImage(file: File): Promise<{ image: HTMLImageElement; objectUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  image.src = objectUrl;
  try {
    await image.decode();
    return { image, objectUrl };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not prepare the label image for Gemini."));
    }, "image/jpeg", quality);
  });
}

export async function prepareLabelImage(file: File): Promise<PreparedLabelImage> {
  const decoded = await decodeImage(file);
  try {
    const image = decoded.image;
    if (!image.width || !image.height) throw new Error("The selected image has no readable dimensions.");
    const largestDimension = Math.max(image.width, image.height);
    const scale = Math.min(3, 2200 / largestDimension);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const uploadCanvas = document.createElement("canvas");
    uploadCanvas.width = width;
    uploadCanvas.height = height;
    const uploadContext = uploadCanvas.getContext("2d");
    if (!uploadContext) throw new Error("Image preparation is not supported in this browser.");
    uploadContext.fillStyle = "#fff";
    uploadContext.fillRect(0, 0, width, height);
    uploadContext.drawImage(image, 0, 0, width, height);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Image enhancement is not supported in this browser.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    let brightnessTotal = 0;
    const pixelCount = pixels.data.length / 4;
    for (let index = 0; index < pixels.data.length; index += 16) {
      brightnessTotal += (pixels.data[index] * 0.299) + (pixels.data[index + 1] * 0.587) + (pixels.data[index + 2] * 0.114);
    }
    const sampledPixels = Math.ceil(pixelCount / 4);
    const brightnessOffset = brightnessTotal / sampledPixels < 105 ? 18 : 0;
    for (let index = 0; index < pixels.data.length; index += 4) {
      const luminance = (pixels.data[index] * 0.299) + (pixels.data[index + 1] * 0.587) + (pixels.data[index + 2] * 0.114);
      const enhanced = Math.max(0, Math.min(255, ((luminance - 128) * 1.18) + 128 + brightnessOffset));
      pixels.data[index] = enhanced;
      pixels.data[index + 1] = enhanced;
      pixels.data[index + 2] = enhanced;
    }
    context.putImageData(pixels, 0, 0);

    let upload = await canvasToJpeg(uploadCanvas, 0.82);
    if (upload.size > 2_800_000) {
      const resized = document.createElement("canvas");
      const resizeScale = Math.min(1, 1500 / Math.max(uploadCanvas.width, uploadCanvas.height));
      resized.width = Math.max(1, Math.round(uploadCanvas.width * resizeScale));
      resized.height = Math.max(1, Math.round(uploadCanvas.height * resizeScale));
      const resizedContext = resized.getContext("2d");
      if (!resizedContext) throw new Error("Image compression is not supported in this browser.");
      resizedContext.fillStyle = "#fff";
      resizedContext.fillRect(0, 0, resized.width, resized.height);
      resizedContext.drawImage(uploadCanvas, 0, 0, resized.width, resized.height);
      upload = await canvasToJpeg(resized, 0.72);
    }
    if (upload.size > 3 * 1024 * 1024) throw new Error("The prepared image is still too large. Choose a smaller or clearer photo.");
    return { canvas, upload };
  } finally {
    URL.revokeObjectURL(decoded.objectUrl);
  }
}

function rotateCanvas(source: HTMLCanvasElement, degrees: number) {
  const rotated = document.createElement("canvas");
  const swapsDimensions = degrees === 90 || degrees === 270;
  rotated.width = swapsDimensions ? source.height : source.width;
  rotated.height = swapsDimensions ? source.width : source.height;
  const context = rotated.getContext("2d");
  if (!context) throw new Error("Image rotation is not supported in this browser.");
  context.translate(rotated.width / 2, rotated.height / 2);
  context.rotate((degrees * Math.PI) / 180);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return rotated;
}

export async function recognizeLabel(
  canvas: HTMLCanvasElement,
  onProgress: (progress: OcrProgress) => void,
) {
  let latestProgress = 0;
  const worker = await createWorker(["eng", "hin"], 1, {
    logger: (message) => {
      const status = message.status;
      const isRecognizing = status.toLocaleLowerCase().includes("recognizing");
      const stageProgress = isRecognizing ? 20 + (message.progress * 75) : message.progress * 18;
      latestProgress = Math.max(latestProgress, Math.min(98, Math.round(stageProgress)));
      onProgress({ progress: latestProgress, status });
    },
  });
  try {
    const first = await worker.recognize(canvas, { rotateAuto: true });
    let best = first.data;
    if (best.confidence < 45 || best.text.trim().length < 20) {
      for (const degrees of [90, 180, 270]) {
        const candidate = await worker.recognize(rotateCanvas(canvas, degrees));
        if (candidate.data.confidence > best.confidence) best = candidate.data;
      }
    }
    onProgress({ progress: 100, status: "Text extraction complete" });
    return { text: best.text.trim(), confidence: Math.round(best.confidence) };
  } finally {
    await worker.terminate();
  }
}

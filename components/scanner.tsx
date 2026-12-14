"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AlertCircle, Camera, Check, ImagePlus, LoaderCircle, RotateCcw, ScanLine, ShieldCheck, Upload, X } from "lucide-react";
import { useAppState } from "@/lib/app-state";
import { prepareLabelImage, recognizeLabel } from "@/lib/label-ocr";
import { isIndianLabelAnalysis } from "@/lib/indian-label";
import { scanFromAnalysis } from "@/lib/scan-format";

export function Scanner() {
  const router = useRouter();
  const { preferences, addScan, isReady, remoteMode } = useAppState();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [previewProgress, setPreviewProgress] = useState(0);
  const [previewFit, setPreviewFit] = useState<"fit" | "fill">("fit");
  const [preparedImage, setPreparedImage] = useState<Blob | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");
  const [validating, setValidating] = useState(false);
  const [readingLabel, setReadingLabel] = useState(false);
  const [ocrReady, setOcrReady] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [originalOcrText, setOriginalOcrText] = useState("");
  const [ocrConfidence, setOcrConfidence] = useState(0);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState("");
  const [ocrError, setOcrError] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [cameraOn]);

  async function chooseFile(nextFile?: File) {
    if (!nextFile) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (nextFile.size > 12 * 1024 * 1024) {
      setError("That image is larger than 12 MB. Please choose a smaller one.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setError("");
    setOcrError("");
    setOcrReady(false);
    setOcrText("");
    setOriginalOcrText("");
    setOcrConfidence(0);
    setOcrProgress(0);
    setPreparedImage(null);
    setValidating(true);
    setPreviewProgress(0);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (event) => {
          if (event.lengthComputable) {
            setPreviewProgress(Math.round((event.loaded / event.total) * 85));
          }
        };
        reader.onerror = () => reject(reader.error ?? new Error("Could not read the selected image."));
        reader.onabort = () => reject(new Error("Reading the selected image was interrupted."));
        reader.onload = () => {
          if (typeof reader.result !== "string") {
            reject(new Error("The selected image could not be prepared for preview."));
            return;
          }
          setPreviewProgress(90);
          resolve(reader.result);
        };
        reader.readAsDataURL(nextFile);
      });
      const image = new window.Image();
      image.src = dataUrl;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("Image has no dimensions.");
      setPreview(dataUrl);
      setPreviewProgress(100);
      setFile(nextFile);
      stopCamera();
    } catch {
      setError("We couldn’t read that image. Try a valid JPG, PNG, or WEBP file.");
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setValidating(false);
    }
  }

  async function extractLabelText() {
    if (!file || readingLabel) return;
    setOcrError("");
    setOcrReady(false);
    setOcrText("");
    setOriginalOcrText("");
    setOcrConfidence(0);
    setOcrProgress(0);
    setOcrStatus("Preparing image…");
    setReadingLabel(true);
    let imagePrepared = false;
    try {
      const prepared = await prepareLabelImage(file);
      setPreparedImage(prepared.upload);
      setOcrReady(true);
      imagePrepared = true;
      const result = await recognizeLabel(prepared.canvas, ({ progress, status }) => {
        setOcrProgress(progress);
        setOcrStatus(status);
      });
      setOcrText(result.text);
      setOriginalOcrText(result.text);
      setOcrConfidence(result.confidence);
      if (!result.text) {
        setOcrError("No readable label text was found. Type any visible details below or retake a clearer photo.");
      } else if (result.confidence < 45) {
        setOcrError("OCR confidence is low. Review and correct the extracted text before analysis.");
      }
    } catch (caughtError) {
      const reason = caughtError instanceof Error ? caughtError.message : "Unknown OCR error.";
      console.error("Label OCR could not complete.", reason);
      setOcrError(`Text extraction could not complete. ${reason} You can still type the label text manually.`);
      setOcrReady(imagePrepared);
    } finally {
      setReadingLabel(false);
    }
  }

  async function analyzeProduct() {
    if (!file || !preparedImage || !ocrReady || analyzing || !isReady) return;
    setError("");
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append("image", preparedImage, "product-label.jpg");
      formData.append("ocrText", ocrText);
      formData.append("originalOcrText", originalOcrText);
      formData.append("ocrConfidence", String(ocrConfidence));
      formData.append("preferences", JSON.stringify({
        dietaryPreferences: preferences.dietaryPreferences,
        vegetarian: preferences.vegetarian,
        vegan: preferences.vegan,
        avoidGluten: preferences.avoidGluten,
        avoidLactose: preferences.avoidLactose,
        monitoredIngredients: preferences.monitoredIngredients,
      }));
      const response = await fetch("/api/analyze", { method: "POST", body: formData });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error(`The analysis service returned an unreadable response (HTTP ${response.status}).`);
      }
      if (!response.ok) {
        const apiError = typeof payload === "object" && payload !== null && "error" in payload ? payload.error : null;
        const message = typeof apiError === "object" && apiError !== null && "message" in apiError && typeof apiError.message === "string"
          ? apiError.message
          : `Label analysis failed (HTTP ${response.status}). Please try again.`;
        throw new Error(message);
      }
      const analysis = typeof payload === "object" && payload !== null && "analysis" in payload ? payload.analysis : null;
      if (!isIndianLabelAnalysis(analysis)) {
        throw new Error("The analysis response was incomplete. Please retry or review the label manually.");
      }
      const scanId = typeof payload === "object" && payload !== null && "scanId" in payload && typeof payload.scanId === "string"
        ? payload.scanId
        : undefined;
      const savedScan = addScan(scanFromAnalysis(analysis, ocrText, file.name, scanId, undefined, originalOcrText));
      router.push(`/analysis?id=${encodeURIComponent(savedScan.id)}`);
    } catch (caughtError) {
      const message = caughtError instanceof Error ? caughtError.message : "Unknown analysis error.";
      console.error("Could not complete product-label analysis.", message);
      setError(message);
      setAnalyzing(false);
    }
  }

  async function startCamera() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera access isn’t available in this browser. You can upload a photo instead.");
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      setCameraOn(true);
    } catch {
      setError("We couldn’t access your camera. Check your browser permissions or upload a photo instead.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) chooseFile(new File([blob], "label-photo.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  }

  function clearFile() {
    setPreview("");
    setFile(null);
    setPreviewProgress(0);
    setPreparedImage(null);
    setOcrReady(false);
    setOcrText("");
    setOcrConfidence(0);
    setOcrProgress(0);
    setOcrStatus("");
    setOcrError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
      <section className="rounded-2xl border border-[#e8ece7] bg-white p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="text-sm font-semibold text-ink">Your product label</h2><p className="mt-1 text-xs text-muted">A well-lit, in-focus photo works best.</p></div>{file && <button type="button" disabled={validating || analyzing} onClick={clearFile} className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink disabled:opacity-50"><X size={14} />Remove</button>}</div>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload product label image" disabled={validating || analyzing} className="sr-only" onChange={(event) => { void chooseFile(event.target.files?.[0]); }} />
        {cameraOn ? (
          <div className="overflow-hidden rounded-2xl bg-[#16231c]">
            <video ref={videoRef} autoPlay playsInline muted className="aspect-[4/3] w-full object-cover" />
            <div className="flex items-center justify-center gap-3 p-4"><button type="button" onClick={stopCamera} className="flex h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-medium text-white"><X size={16} />Close camera</button><button type="button" onClick={capturePhoto} className="flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-ink"><Camera size={16} />Take photo</button></div>
          </div>
        ) : preview ? (
          <div className="relative overflow-hidden rounded-2xl border border-[#e8ece7] bg-[#f7f8f5]">
            <div className="relative aspect-[4/3] w-full">
              <Image src={preview} alt="Selected product label" fill unoptimized className={previewFit === "fit" ? "object-contain p-3" : "object-cover"} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e8ece7] bg-white px-4 py-3">
              <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#5b6d61]"><Check size={15} className="shrink-0 text-forest" /><span className="truncate">{file?.name}</span></span>
              <div className="flex items-center gap-2">
                <div role="group" aria-label="Preview framing" className="flex rounded-lg border border-[#e5e9e4] p-0.5">
                  {(["fit", "fill"] as const).map((mode) => <button key={mode} type="button" aria-pressed={previewFit === mode} onClick={() => setPreviewFit(mode)} className={`rounded-md px-2 py-1 text-[10px] font-medium capitalize ${previewFit === mode ? "bg-[#edf5ef] text-forest" : "text-[#738078] hover:bg-[#f7f8f5]"}`}>{mode}</button>)}
                </div>
                <button type="button" disabled={validating || analyzing} onClick={() => inputRef.current?.click()} className="text-xs font-semibold text-forest disabled:opacity-50">Change photo</button>
              </div>
            </div>
            <p className="border-t border-[#eef0ec] bg-white px-4 py-2 text-[10px] text-[#8b958e]">Fit or fill changes the preview only; the original image stays unchanged.</p>
          </div>
        ) : (
            <div role="button" tabIndex={0} aria-label="Choose a product label image" onClick={() => inputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") inputRef.current?.click(); }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]); }} className="flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#d5dfd6] bg-[#fafbf9] px-5 text-center transition hover:border-[#8db69a] hover:bg-[#f5f9f4] sm:min-h-[380px]">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#eaf3e9] text-forest"><ImagePlus size={25} strokeWidth={1.7} /></span>
            <p className="mt-5 text-sm font-semibold text-ink">Drop your product photo here</p>
            <p className="mt-1 text-xs text-muted">or click to browse your files</p>
              <span className="mt-5 flex items-center gap-2 rounded-lg border border-[#e5e9e4] bg-white px-3.5 py-2 text-xs font-semibold text-[#506057]"><Upload size={14} /> Choose an image</span>
            <span className="mt-4 text-[10px] text-[#9aa39c]">JPG, PNG or WEBP · Up to 12 MB</span>
            </div>
        )}
        {validating && <div role="status" className="mt-4">
          <div className="flex items-center justify-between text-xs text-[#647168]"><span className="flex items-center gap-2"><LoaderCircle size={14} className="animate-spin text-forest" />Reading image locally…</span><span>{previewProgress}%</span></div>
          <div role="progressbar" aria-label="Image preview preparation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={previewProgress} className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8eee8]"><div className="h-full rounded-full bg-forest transition-[width] duration-150" style={{ width: `${previewProgress}%` }} /></div>
        </div>}
        {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl bg-[#fff3f0] p-3 text-xs leading-5 text-[#a14536]"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</p>}
        {file && !ocrReady && <button type="button" disabled={validating || readingLabel || analyzing} onClick={() => { void extractLabelText(); }} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#dce7dc] bg-[#f7faf6] text-sm font-semibold text-forest transition hover:bg-[#eff5ef] disabled:cursor-wait disabled:opacity-60">
          {readingLabel ? <><LoaderCircle size={17} className="animate-spin" />Reading with English + Hindi OCR…</> : <><ScanLine size={17} />Read label text</>}
        </button>}
        {readingLabel && <div role="status" aria-live="polite" className="mt-3 rounded-xl bg-[#f7f8f5] p-3">
          <div className="flex items-center justify-between gap-3 text-xs text-[#647168]"><span className="truncate">{ocrStatus || "Loading OCR engine…"}</span><span>{ocrProgress}%</span></div>
          <div role="progressbar" aria-label="Label text extraction progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ocrProgress} className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e4eae3]"><div className="h-full rounded-full bg-forest transition-[width] duration-150" style={{ width: `${ocrProgress}%` }} /></div>
        </div>}
        {ocrReady && <section className="mt-5 rounded-xl border border-[#e8ece7] bg-[#fbfcfa] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="text-sm font-semibold text-ink">Review extracted label text</h3><p className="mt-1 text-[11px] leading-5 text-muted">Correct OCR mistakes before Gemini interprets the label.</p></div>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${ocrConfidence >= 70 ? "bg-[#edf5ef] text-forest" : ocrConfidence >= 45 ? "bg-[#faf3e6] text-[#80643a]" : "bg-[#fff3f0] text-[#934739]"}`}>
              {ocrConfidence >= 70 ? "Higher" : ocrConfidence >= 45 ? "Moderate" : "Low"} OCR confidence · {ocrConfidence}%
            </span>
          </div>
          <label htmlFor="extracted-label-text" className="mt-4 block text-xs font-medium text-[#526159]">Extracted text (editable)</label>
          <textarea id="extracted-label-text" value={ocrText} onChange={(event) => setOcrText(event.target.value)} rows={8} maxLength={25000} disabled={analyzing} placeholder="If OCR found no text, type visible ingredients or nutrition details here. You can still ask Gemini to inspect the image." className="mt-2 w-full resize-y rounded-xl border border-[#e1e7e0] bg-white p-3 text-xs leading-5 text-ink outline-none placeholder:text-[#9aa39c] focus:border-[#9bbca3] disabled:bg-[#f7f8f5]" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] text-[#89948c]">Hindi and English OCR; unclear text remains your decision to correct.</p>
            <button type="button" disabled={readingLabel || analyzing} onClick={() => { void extractLabelText(); }} className="text-[11px] font-semibold text-forest disabled:opacity-50">Read again</button>
          </div>
          {ocrError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff7eb] p-3 text-[11px] leading-5 text-[#705c38]"><AlertCircle size={14} className="mt-0.5 shrink-0" />{ocrError}</p>}
        </section>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 text-[11px] text-[#849087]"><ShieldCheck size={14} className="text-forest" />Image stays local until you choose Analyze.</span>
          <button type="button" disabled={analyzing} onClick={cameraOn ? stopCamera : startCamera} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#e4e9e4] px-3.5 py-2.5 text-xs font-semibold text-[#536159] transition hover:border-[#c5d5c8] hover:bg-[#f8faf7] disabled:opacity-50"><Camera size={15} />{cameraOn ? "Close camera" : "Use camera"}</button>
        </div>
        {file && ocrReady && <button type="button" disabled={analyzing || readingLabel || !preparedImage || !isReady} onClick={() => { void analyzeProduct(); }} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest text-sm font-semibold text-white transition hover:bg-[#126541] disabled:cursor-wait disabled:opacity-80">
          {analyzing ? <><LoaderCircle size={17} className="animate-spin" />Analyzing label with Gemini…</> : <><ScanLine size={17} />Analyze product label</>}
        </button>}
        {remoteMode && !isReady && <p role="status" className="mt-2 text-center text-[11px] text-muted">Loading your secure account preferences…</p>}
        {analyzing && <div role="status" aria-live="polite" className="mt-3 flex items-center justify-center gap-2 text-center text-[11px] text-muted"><LoaderCircle size={14} className="animate-spin text-forest" />Sending the compressed image and corrected text to Gemini…</div>}
      </section>
      <aside className="space-y-4">
        <div className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6"><h2 className="text-sm font-semibold text-ink">For the clearest read</h2><div className="mt-4 space-y-3">{["Keep the label flat and in focus", "Use bright, even lighting", "Include the whole ingredients panel"].map((tip) => <p key={tip} className="flex items-start gap-2.5 text-xs leading-5 text-[#647168]"><span className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#edf5ef]"><Check size={10} className="text-forest" /></span>{tip}</p>)}</div></div>
        <div className="rounded-2xl bg-[#eef4ed] p-5 sm:p-6"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-forest"><ShieldCheck size={18} /></span><h2 className="mt-4 text-sm font-semibold text-ink">Label details, not medical advice.</h2><p className="mt-2 text-xs leading-5 text-[#6d7971]">Detected facts and AI interpretation are shown separately. Always confirm allergens and nutrition on the package.</p></div>
        <p className="rounded-xl border border-[#e8ece7] bg-white p-4 text-[11px] leading-5 text-[#718078]">English + Hindi OCR runs in your browser. On Analyze, the compressed image and corrected text are sent to Gemini through LabelLens.{remoteMode ? " The image and analysis are saved to your private account for scan history." : " This demo does not save the image to an account."} Gemini may return uncertain or missing fields.</p>
        <p className="flex items-center gap-2 px-1 text-[11px] leading-5 text-[#8b958e]"><RotateCcw size={13} />Rotated, dim, and low-resolution photos receive local enhancement and orientation retries; manual review is still recommended.</p>
      </aside>
    </div>
  );
}

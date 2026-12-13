"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { BARCODE } from "@/lib/foods/off";
import { Sheet } from "./Sheet";

/** Product barcodes: what food packaging carries. */
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];
/** Time between two reads of the video: often enough to feel instant, light on the battery. */
const SCAN_EVERY_MS = 200;

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

/**
 * The browser's own BarcodeDetector where it reads product codes (Chrome on Android, among
 * others); elsewhere (Safari, Firefox) the zxing-based polyfill, loaded only then, with its
 * decoder served from our own origin (see scripts/copy-zxing-wasm.mjs).
 */
async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
  if (Native) {
    const supported = await Native.getSupportedFormats().catch(() => [] as string[]);
    if (FORMATS.every((f) => supported.includes(f))) return new Native({ formats: FORMATS });
  }
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + path) } });
  return new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
}

type Status = "starting" | "scanning" | "denied" | "unavailable";

/** The camera, reading until it finds a product barcode; then `onDetected` gets it and the sheet closes. */
export function BarcodeScanner({ onDetected, onClosed }: { onDetected: (code: string) => void; onClosed: () => void }) {
  const t = useTranslations("Diary.scanner");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [open, setOpen] = useState(true);
  const detected = useRef(onDetected);
  useEffect(() => {
    detected.current = onDetected;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch (error) {
        if (!stopped) setStatus(error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "unavailable");
        return;
      }
      const video = videoRef.current;
      if (stopped || !video) return;
      video.srcObject = stream;
      await video.play().catch(() => {});
      let detector: Detector;
      try {
        detector = await createDetector();
      } catch {
        if (!stopped) setStatus("unavailable");
        return;
      }
      if (stopped) return;
      setStatus("scanning");
      const tick = async () => {
        if (stopped) return;
        if (video.readyState >= 2) {
          const codes = await detector.detect(video).catch(() => []);
          const hit = codes.find((c) => BARCODE.test(c.rawValue));
          if (hit && !stopped) {
            stopped = true;
            navigator.vibrate?.(30);
            detected.current(hit.rawValue);
            setOpen(false);
            return;
          }
        }
        timer = setTimeout(tick, SCAN_EVERY_MS);
      };
      void tick();
    }

    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const message = status === "starting" ? t("starting") : status === "scanning" ? t("hint") : t(status);

  return (
    <Sheet open={open} onClose={onClosed} title={t("title")}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-ink">
        <video ref={videoRef} muted playsInline className="size-full object-cover" />
        {status === "scanning" && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] top-1/2 h-[38%] -translate-y-1/2 rounded-2xl border-2 border-paper/90 shadow-[0_0_0_100vmax_rgb(0_0_0/0.35)]" />
        )}
      </div>
      <p role="status" className={`mt-4 text-sm ${status === "denied" || status === "unavailable" ? "text-alert" : "text-ink-2"}`}>
        {message}
      </p>
    </Sheet>
  );
}

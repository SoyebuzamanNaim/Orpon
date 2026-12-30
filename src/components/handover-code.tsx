"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { numericQrMatrix } from "@/lib/client/handover-qr";
import { Button, Notice } from "./ui";

export function HandoverQr({
  token,
  label = "One-time handover code",
}: {
  token: string;
  label?: string;
}) {
  if (!/^[0-9]{8}$/.test(token)) return <p>Use the manual code shown above.</p>;
  const matrix = numericQrMatrix(token);
  const path = matrix
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${x + 4},${y + 4}h1v1h-1z`] : [])),
    )
    .join("");
  return (
    <figure className="handover-qr">
      <svg
        role="img"
        aria-label={label}
        viewBox="0 0 29 29"
        width="232"
        height="232"
        shapeRendering="crispEdges"
      >
        <rect width="29" height="29" fill="white" />
        <path d={path} fill="#103c2d" />
      </svg>
      <figcaption>
        Show only to the authorized handover participant. The QR contains the
        same one-time PIN.
      </figcaption>
    </figure>
  );
}

type Detector = {
  detect: (video: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

export function ScanHandoverCode({
  onScan,
}: {
  onScan: (token: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const stop = useCallback(() => {
    generation.current++;
    if (timer.current) clearTimeout(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  useEffect(() => stop, [stop]);
  async function scan() {
    stop();
    setMessage("");
    const DetectorClass = (
      window as unknown as { BarcodeDetector?: DetectorConstructor }
    ).BarcodeDetector;
    if (!DetectorClass || !navigator.mediaDevices?.getUserMedia) {
      setMessage(
        "QR scanning is unavailable in this browser. Enter the eight-digit PIN manually.",
      );
      return;
    }
    const attempt = generation.current;
    setActive(true);
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "environment" },
      });
      if (attempt !== generation.current || !video.current) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = camera;
      video.current.srcObject = camera;
      await video.current.play();
      const detector = new DetectorClass({ formats: ["qr_code"] });
      const detect = async () => {
        if (attempt !== generation.current || !video.current) return;
        try {
          const codes = await detector.detect(video.current);
          if (attempt !== generation.current) return;
          const pin = codes.find((code) =>
            /^[0-9]{8}$/.test(code.rawValue),
          )?.rawValue;
          if (pin) {
            onScan(pin);
            stop();
            setActive(false);
            setMessage(
              "PIN read. Check the handover stage and safety confirmation before continuing.",
            );
            return;
          }
        } catch {
          /* Continue scanning frames; manual entry always remains available. */
        }
        if (attempt === generation.current)
          timer.current = setTimeout(() => void detect(), 250);
      };
      void detect();
    } catch {
      if (attempt !== generation.current) return;
      stop();
      setActive(false);
      setMessage(
        "Camera access is unavailable. Enter the eight-digit PIN manually instead.",
      );
    }
  }
  return (
    <div className="stack">
      <div className="actions">
        <Button
          variant="secondary"
          onClick={() => void scan()}
          disabled={active}
        >
          Scan a QR code
        </Button>
        {active && (
          <Button
            variant="secondary"
            onClick={() => {
              stop();
              setActive(false);
            }}
          >
            Stop camera
          </Button>
        )}
      </div>
      <video
        ref={video}
        hidden={!active}
        muted
        playsInline
        aria-label="Handover QR camera"
        className="handover-camera"
      />
      {message && <Notice>{message}</Notice>}
      <p className="field-hint">
        Camera access starts only when you choose Scan. Images stay in this
        browser. Scanning never confirms a handover automatically.
      </p>
    </div>
  );
}

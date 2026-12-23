"use client";

import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";

/**
 * Takes the clock-in photo from the live camera.
 *
 * There is no file picker on purpose: like the staff app, the photo has to be
 * taken at the moment of clocking in.
 */
export function SelfieModal({
  busy,
  error,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (photo: Blob) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let closed = false;

    async function start() {
      try {
        if (!navigator.mediaDevices) throw new Error("unsupported");
        const opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
        // Closed while the browser was still asking for permission.
        if (closed) return opened.getTracks().forEach((t) => t.stop());
        stream = opened;
        if (video.current) video.current.srcObject = opened;
      } catch {
        if (!closed) {
          setCameraError(
            "The camera could not be opened. Allow camera access for this site, or clock in with the staff app."
          );
        }
      }
    }
    void start();

    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const source = video.current;
    if (!source?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
    canvas.toBlob(
      (photo) =>
        photo ? onConfirm(photo) : setCameraError("The photo could not be taken. Please try again."),
      "image/jpeg",
      0.85
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title="Clock In"
      subtitle="Look at the camera, then take the photo to clock in."
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton
            type="button"
            submitting={busy}
            disabled={!ready || Boolean(cameraError)}
            onClick={capture}
          >
            <i className="fas fa-camera" aria-hidden />
            Take photo &amp; clock in
          </SubmitButton>
        </div>
      }
    >
      <div className="space-y-4">
        {cameraError ? null : (
          <video
            ref={video}
            autoPlay
            playsInline
            muted
            onLoadedData={() => setReady(true)}
            className="w-full aspect-[4/3] object-cover rounded-lg bg-sidebar border border-border -scale-x-100"
          />
        )}
        <FormError message={cameraError ?? error} />
      </div>
    </Modal>
  );
}

import { useEffect, useRef, useState } from "react";
import { uploadFileWithProgress } from "./api";
import type { MediaKind } from "@magic-cottage/shared";
import type { LibraryMedia } from "./media";

export type PendingUpload = {
  id: string;
  file: File;
  previewUrl: string;
  kind: MediaKind;
  progress: number;
  status: "uploading" | "processing" | "error";
  error?: string;
};

function kindOf(file: File): MediaKind {
  return file.type.startsWith("video/") ? "VIDEO" : "IMAGE";
}

export function useMediaUploads(onDone?: (media: LibraryMedia) => void) {
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const aborts = useRef(new Map<string, () => void>());
  const itemsRef = useRef<PendingUpload[]>([]);
  const mounted = useRef(true);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  itemsRef.current = pending;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const row of itemsRef.current) URL.revokeObjectURL(row.previewUrl);
    };
  }, []);

  function patch(id: string, update: Partial<PendingUpload>) {
    if (!mounted.current) return;
    setPending((rows) => rows.map((row) => (row.id === id ? { ...row, ...update } : row)));
  }

  function drop(id: string, revokeUrl?: string) {
    if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    aborts.current.delete(id);
    if (!mounted.current) return;
    setPending((rows) => rows.filter((row) => row.id !== id));
  }

  function start(files: FileList | File[] | null) {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      const id = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      setPending((rows) => [
        ...rows,
        { id, file, previewUrl, kind: kindOf(file), progress: 0, status: "uploading" },
      ]);
      const { promise, abort } = uploadFileWithProgress<LibraryMedia>("/admin/uploads", file, (progress) => {
        patch(id, { progress, status: progress >= 100 ? "processing" : "uploading" });
      });
      aborts.current.set(id, abort);
      void promise
        .then((media) => {
          drop(id, previewUrl);
          if (mounted.current) onDoneRef.current?.(media);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") {
            drop(id, previewUrl);
            return;
          }
          patch(id, {
            status: "error",
            error: error instanceof Error ? error.message : "بارگذاری نشد",
          });
        });
    }
  }

  function cancel(id: string) {
    const abort = aborts.current.get(id);
    if (abort) {
      abort();
      return;
    }
    const row = itemsRef.current.find((item) => item.id === id);
    drop(id, row?.previewUrl);
  }

  return { pending, start, cancel };
}
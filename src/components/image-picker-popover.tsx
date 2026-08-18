"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ImagePickerPopoverProps {
  currentImageUrl: string | null;
  fallbackLabel: string;
  entityLabel: string;
}

export function ImagePickerPopover({
  currentImageUrl,
  fallbackLabel,
  entityLabel,
}: ImagePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const [imageAction, setImageAction] = useState<"keep" | "remove" | "url" | "upload">(
    "keep"
  );
  const [imageUrlInput, setImageUrlInput] = useState(currentImageUrl ?? "");
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentImageUrl);
  const [localPreviewObjectUrl, setLocalPreviewObjectUrl] = useState<string | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initials = useMemo(() => {
    return fallbackLabel
      .split(" ")
      .map((value) => value[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }, [fallbackLabel]);

  useEffect(() => {
    return () => {
      if (localPreviewObjectUrl) {
        URL.revokeObjectURL(localPreviewObjectUrl);
      }
    };
  }, [localPreviewObjectUrl]);

  function handleFileChange(file: File | null) {
    if (localPreviewObjectUrl) {
      URL.revokeObjectURL(localPreviewObjectUrl);
      setLocalPreviewObjectUrl(null);
    }

    if (!file) {
      if (imageAction === "upload") {
        setImageAction("keep");
        setPreviewUrl(currentImageUrl);
      }
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewObjectUrl(objectUrl);
    setPreviewUrl(objectUrl);
    setImageAction("upload");
  }

  function applyUrl() {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) {
      setImageAction("remove");
      setPreviewUrl(null);
      return;
    }
    setImageAction("url");
    setPreviewUrl(trimmed);
  }

  function removeImage() {
    setImageAction("remove");
    setImageUrlInput("");
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (localPreviewObjectUrl) {
      URL.revokeObjectURL(localPreviewObjectUrl);
      setLocalPreviewObjectUrl(null);
    }
  }

  return (
    <div className="relative">
      <input type="hidden" name="imageAction" value={imageAction} />
      <input type="hidden" name="imageUrlInput" value={imageUrlInput} />

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="h-24 w-24 overflow-hidden rounded-full border bg-muted"
        aria-label={`Edit ${entityLabel} image`}
      >
        {previewUrl ? (
          <img src={previewUrl} alt={entityLabel} className="h-full w-full object-cover" />
        ) : (
          <span className="inline-flex h-full w-full items-center justify-center text-lg font-medium text-muted-foreground">
            {initials || "?"}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-28 z-30 w-72 rounded-lg border bg-popover p-3 shadow-md">
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-medium">Upload image</p>
              <input
                ref={fileInputRef}
                type="file"
                name="imageFile"
                accept="image/*"
                onChange={(event) =>
                  handleFileChange(event.target.files?.[0] ?? null)
                }
                className="block w-full text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                File uploads are staged and only stored when you save.
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium">Or use image URL</p>
              <input
                type="url"
                value={imageUrlInput}
                onChange={(event) => setImageUrlInput(event.target.value)}
                placeholder="https://..."
                className="w-full rounded-md border bg-background px-2 py-1.5 text-sm"
              />
              <Button type="button" size="sm" variant="outline" onClick={applyUrl}>
                Use URL
              </Button>
            </div>

            <div className="flex gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={removeImage}>
                Remove
              </Button>
              <Button type="button" size="sm" onClick={() => setOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

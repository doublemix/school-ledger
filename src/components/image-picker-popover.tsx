"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Camera, X } from "lucide-react";
import Image from "next/image";

interface ImageModalProps {
  currentImageUrl: string | null;
  fallbackLabel: string;
  entityLabel: string;
  onSave: (formData: FormData) => Promise<{ imageUrl: string | null }>;
  /** Extra hidden fields to include in the form (e.g. childId, familyId) */
  hiddenFields?: Record<string, string>;
}

export function ImagePickerPopover({
  currentImageUrl,
  fallbackLabel,
  entityLabel,
  onSave,
  hiddenFields = {},
}: ImageModalProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"upload" | "url">("upload");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [committedImageUrl, setCommittedImageUrl] = useState<string | null>(
    currentImageUrl,
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initials = useMemo(
    () =>
      fallbackLabel
        .split(" ")
        .map(v => v[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "?",
    [fallbackLabel],
  );

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  function openModal() {
    setMode("upload");
    setImageUrlInput("");
    setSelectedFile(null);
    setPreviewUrl(null);
    setError(null);
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setOpen(true);
  }

  function closeModal() {
    setOpen(false);
  }

  function handleFileChange(file: File | null) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      setObjectUrl(null);
    }
    setSelectedFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      setObjectUrl(url);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  }

  function handleUrlChange(value: string) {
    setImageUrlInput(value);
    const trimmed = value.trim();
    setPreviewUrl(trimmed || null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData();
    for (const [key, value] of Object.entries(hiddenFields)) {
      formData.append(key, value);
    }

    if (mode === "upload") {
      if (!selectedFile) {
        setError("Please select an image file.");
        return;
      }
      formData.append("imageAction", "upload");
      formData.append("imageFile", selectedFile);
    } else {
      const trimmed = imageUrlInput.trim();
      if (!trimmed) {
        setError("Please enter an image URL.");
        return;
      }
      formData.append("imageAction", "url");
      formData.append("imageUrlInput", trimmed);
    }

    startTransition(async () => {
      try {
        const result = await onSave(formData);
        setCommittedImageUrl(result.imageUrl);
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save image.");
      }
    });
  }

  function handleRemove() {
    setError(null);
    const formData = new FormData();
    for (const [key, value] of Object.entries(hiddenFields)) {
      formData.append(key, value);
    }
    formData.append("imageAction", "remove");

    startTransition(async () => {
      try {
        await onSave(formData);
        setCommittedImageUrl(null);
        closeModal();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to remove image.");
      }
    });
  }

  const displayPreview = previewUrl;

  return (
    <>
      {/* Trigger — circular image button */}
      <button
        type="button"
        onClick={openModal}
        className="group relative h-24 w-24 overflow-hidden rounded-full border bg-muted"
        aria-label={`Edit ${entityLabel}`}
      >
        {committedImageUrl
          ? (
              <Image
                src={committedImageUrl}
                alt={entityLabel}
                className="h-full w-full object-cover"
              />
            )
          : (
              <span className="inline-flex h-full w-full items-center justify-center text-lg font-medium text-muted-foreground">
                {initials}
              </span>
            )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
          <Camera className="h-6 w-6 text-white" />
        </span>
      </button>

      {/* Modal — portalled to body so it's never a descendant of another <form> */}
      {open && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="w-full rounded-t-2xl bg-background p-6 shadow-xl sm:w-96 sm:rounded-2xl">
            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Update
                {entityLabel}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Large circular preview */}
              <div className="flex justify-center">
                <div className="h-32 w-32 overflow-hidden rounded-full border-2 bg-muted">
                  {displayPreview
                    ? (
                        <Image
                          src={displayPreview}
                          alt="Preview"
                          className="h-full w-full object-cover"
                        />
                      )
                    : (
                        <span className="inline-flex h-full w-full items-center justify-center text-2xl font-medium text-muted-foreground">
                          {initials}
                        </span>
                      )}
                </div>
              </div>

              {/* Mode radio */}
              <div className="flex gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="imageMode"
                    value="upload"
                    checked={mode === "upload"}
                    onChange={() => {
                      setMode("upload");
                      setPreviewUrl(null);
                      setSelectedFile(null);
                      if (objectUrl) {
                        URL.revokeObjectURL(objectUrl);
                        setObjectUrl(null);
                      }
                    }}
                  />
                  Upload image
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="imageMode"
                    value="url"
                    checked={mode === "url"}
                    onChange={() => {
                      setMode("url");
                      setPreviewUrl(null);
                      setSelectedFile(null);
                      if (objectUrl) {
                        URL.revokeObjectURL(objectUrl);
                        setObjectUrl(null);
                      }
                    }}
                  />
                  Image URL
                </label>
              </div>

              {/* Upload input */}
              {mode === "upload" && (
                <div className="space-y-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={e => handleFileChange(e.target.files?.[0] ?? null)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {selectedFile ? selectedFile.name : "Choose image…"}
                  </Button>
                </div>
              )}

              {/* URL input */}
              {mode === "url" && (
                <div className="space-y-2">
                  <input
                    type="url"
                    value={imageUrlInput}
                    onChange={e => handleUrlChange(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              )}

              {/* Error */}
              {error && (
                <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </p>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={isPending}
                >
                  {isPending ? "Saving…" : "Save"}
                </Button>
                {committedImageUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleRemove}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>,
        document.body)}
    </>
  );
}

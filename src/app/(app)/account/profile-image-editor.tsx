"use client";

import { updateProfileImage } from "@/actions/auth";
import { ImagePickerPopover } from "@/components/image-picker-popover";

interface ProfileImageEditorProps {
  currentImageUrl: string | null;
  fallbackLabel: string;
}

export function ProfileImageEditor({
  currentImageUrl,
  fallbackLabel,
}: ProfileImageEditorProps) {
  return (
    <ImagePickerPopover
      currentImageUrl={currentImageUrl}
      fallbackLabel={fallbackLabel}
      entityLabel="Profile image"
      onSave={updateProfileImage}
    />
  );
}

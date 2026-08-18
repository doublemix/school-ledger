"use client";

import { updateChildImage } from "@/actions/family";
import { ImagePickerPopover } from "@/components/image-picker-popover";

interface ChildImageEditorProps {
  currentImageUrl: string | null;
  childId: string;
  familyId: string;
  fallbackLabel: string;
}

export function ChildImageEditor({
  currentImageUrl,
  childId,
  familyId,
  fallbackLabel,
}: ChildImageEditorProps) {
  return (
    <ImagePickerPopover
      currentImageUrl={currentImageUrl}
      fallbackLabel={fallbackLabel}
      entityLabel="Child image"
      onSave={updateChildImage}
      hiddenFields={{ childId, familyId }}
    />
  );
}

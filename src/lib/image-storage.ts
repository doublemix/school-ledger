import { del, put } from "@vercel/blob";
import { z } from "zod";

type ImageSource = "url" | "blob";

interface ExistingImage {
  imageUrl: string | null;
  imageSource: string | null;
  imageBlobPath: string | null;
}

interface ResolveImageInput {
  imageAction: FormDataEntryValue | null;
  imageUrlInput: FormDataEntryValue | null;
  imageFile: FormDataEntryValue | null;
  existingImage: ExistingImage;
  folder: "profiles" | "children";
  keyPrefix: string;
}

interface ResolvedImage {
  imageUrl: string | null;
  imageSource: ImageSource | null;
  imageBlobPath: string | null;
}

function normalizeImageUrl(input: string) {
  const value = input.trim();
  if (!value) {
    throw new Error("Image URL is required.");
  }

  const parsed = z.string().url().safeParse(value);
  if (!parsed.success) {
    throw new Error("Image URL must be a valid URL.");
  }

  return value;
}

async function deleteExistingBlobIfNeeded(existingImage: ExistingImage) {
  if (
    existingImage.imageSource === "blob"
    && existingImage.imageBlobPath
    && existingImage.imageBlobPath.length > 0
  ) {
    await del(existingImage.imageBlobPath);
  }
}

export async function resolveImageUpdate({
  imageAction,
  imageUrlInput,
  imageFile,
  existingImage,
  folder,
  keyPrefix,
}: ResolveImageInput): Promise<ResolvedImage> {
  const action = typeof imageAction === "string" ? imageAction : "keep";

  if (action === "keep") {
    return {
      imageUrl: existingImage.imageUrl,
      imageSource:
        existingImage.imageSource === "blob" || existingImage.imageSource === "url"
          ? existingImage.imageSource
          : null,
      imageBlobPath: existingImage.imageBlobPath,
    };
  }

  if (action === "remove") {
    await deleteExistingBlobIfNeeded(existingImage);
    return { imageUrl: null, imageSource: null, imageBlobPath: null };
  }

  if (action === "url") {
    if (typeof imageUrlInput !== "string") {
      throw new Error("Image URL is required.");
    }

    const normalizedUrl = normalizeImageUrl(imageUrlInput);
    await deleteExistingBlobIfNeeded(existingImage);

    return {
      imageUrl: normalizedUrl,
      imageSource: "url",
      imageBlobPath: null,
    };
  }

  if (action === "upload") {
    if (!(imageFile instanceof File) || imageFile.size === 0) {
      throw new Error("Choose an image file to upload.");
    }

    const safeFileName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const pathname = `school-ledger/${folder}/${keyPrefix}-${Date.now()}-${safeFileName}`;
    const blob = await put(pathname, imageFile, { access: "public" });

    await deleteExistingBlobIfNeeded(existingImage);

    return {
      imageUrl: blob.url,
      imageSource: "blob",
      imageBlobPath: blob.pathname,
    };
  }

  throw new Error("Invalid image action.");
}

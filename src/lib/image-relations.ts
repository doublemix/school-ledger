import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { images } from "@/db/schema";

export interface ImageRecord {
  imageUrl: string | null;
  imageSource: "url" | "blob" | null;
  imageBlobPath: string | null;
}

export async function getImageById(imageId: string | null | undefined) {
  if (!imageId) {
    return { imageUrl: null, imageSource: null, imageBlobPath: null } as ImageRecord;
  }

  const [row] = await db
    .select({
      imageUrl: images.url,
      imageSource: images.storageSource,
      imageBlobPath: images.blobPath,
    })
    .from(images)
    .where(eq(images.id, imageId))
    .limit(1);

  if (!row) {
    return { imageUrl: null, imageSource: null, imageBlobPath: null } as ImageRecord;
  }

  return row;
}

export async function getImagesByIds(imageIds: Array<string | null | undefined>) {
  const normalizedIds = [...new Set(imageIds.filter((value): value is string => !!value))];
  if (normalizedIds.length === 0) {
    return new Map<string, ImageRecord>();
  }

  const rows = await db
    .select({
      id: images.id,
      imageUrl: images.url,
      imageSource: images.storageSource,
      imageBlobPath: images.blobPath,
    })
    .from(images)
    .where(inArray(images.id, normalizedIds));

  const result = new Map<string, ImageRecord>();
  for (const row of rows) {
    result.set(row.id, {
      imageUrl: row.imageUrl,
      imageSource: row.imageSource,
      imageBlobPath: row.imageBlobPath,
    });
  }
  return result;
}

export async function saveImageById(
  existingImageId: string | null | undefined,
  image: ImageRecord,
) {
  if (!image.imageUrl || !image.imageSource) {
    if (existingImageId) {
      await db.delete(images).where(eq(images.id, existingImageId));
    }
    return null;
  }

  if (existingImageId) {
    await db
      .update(images)
      .set({
        url: image.imageUrl,
        storageSource: image.imageSource,
        blobPath: image.imageBlobPath,
        updatedAt: new Date(),
      })
      .where(eq(images.id, existingImageId));
    return existingImageId;
  }

  const [createdImage] = await db
    .insert(images)
    .values({
      url: image.imageUrl,
      storageSource: image.imageSource,
      blobPath: image.imageBlobPath,
    })
    .returning({ id: images.id });

  return createdImage.id;
}

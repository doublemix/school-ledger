"use server";

import { db } from "@/db";
import {
  users,
  families,
  familyMembers,
  ledgerAccounts,
  userPreferences,
} from "@/db/schema";
import { auth } from "@/auth";
import { and, eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveImageUpdate } from "@/lib/image-storage";
import { getImageById, saveImageById } from "@/lib/image-relations";

const registerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function registerUser(formData: FormData) {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { name, email, password } = parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await db.insert(users).values({
    name,
    email,
    passwordHash,
  });

  return { success: true };
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user as {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export async function getUserFamilies(userId: string) {
  const rows = await db
    .select({
      family: families,
      role: familyMembers.role,
    })
    .from(familyMembers)
    .innerJoin(families, eq(familyMembers.familyId, families.id))
    .where(eq(familyMembers.userId, userId));

  return rows;
}

export async function getUserDefaultFamilyId(userId: string) {
  const [preference] = await db
    .select({ defaultFamilyId: userPreferences.defaultFamilyId })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (!preference?.defaultFamilyId) {
    return null;
  }

  const [member] = await db
    .select({ familyId: familyMembers.familyId })
    .from(familyMembers)
    .where(
      and(
        eq(familyMembers.userId, userId),
        eq(familyMembers.familyId, preference.defaultFamilyId),
      ),
    )
    .limit(1);

  return member?.familyId ?? null;
}

export async function setDefaultFamilyForUser(userId: string, familyId: string) {
  const [member] = await db
    .select({ familyId: familyMembers.familyId })
    .from(familyMembers)
    .where(
      and(eq(familyMembers.userId, userId), eq(familyMembers.familyId, familyId)),
    )
    .limit(1);

  if (!member) {
    throw new Error("Cannot set default for a family the user does not belong to.");
  }

  const [preference] = await db
    .select({ userId: userPreferences.userId })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  if (!preference) {
    await db.insert(userPreferences).values({
      userId,
      defaultFamilyId: familyId,
    });
    return;
  }

  await db
    .update(userPreferences)
    .set({ defaultFamilyId: familyId, updatedAt: new Date() })
    .where(eq(userPreferences.userId, userId));
}

export async function setDefaultFamily(formData: FormData) {
  const user = await requireAuth();
  const familyId = formData.get("familyId");
  const redirectTo = formData.get("redirectTo");

  if (typeof familyId !== "string") {
    throw new Error("Missing family ID.");
  }

  await setDefaultFamilyForUser(user.id, familyId);

  if (typeof redirectTo === "string" && redirectTo.startsWith("/")) {
    redirect(redirectTo);
  }
}

export async function createFamily(formData: FormData) {
  const user = await requireAuth();

  const name = (formData.get("name") as string)?.trim();
  if (!name) return { error: "Family name is required." };

  // Create ledger account first
  const [ledgerAccount] = await db
    .insert(ledgerAccounts)
    .values({ name: `${name} Account` })
    .returning();

  // Create family
  const [family] = await db
    .insert(families)
    .values({ name, ledgerAccountId: ledgerAccount.id })
    .returning();

  // Add creator as owner
  await db.insert(familyMembers).values({
    familyId: family.id,
    userId: user.id,
    role: "owner",
  });

  const [preference] = await db
    .select({ defaultFamilyId: userPreferences.defaultFamilyId })
    .from(userPreferences)
    .where(eq(userPreferences.userId, user.id))
    .limit(1);

  if (!preference) {
    await db.insert(userPreferences).values({
      userId: user.id,
      defaultFamilyId: family.id,
    });
  } else if (!preference.defaultFamilyId) {
    await db
      .update(userPreferences)
      .set({ defaultFamilyId: family.id, updatedAt: new Date() })
      .where(eq(userPreferences.userId, user.id));
  }

  redirect(`/family/${family.id}`);
}

export async function deleteFamily(formData: FormData) {
  const user = await requireAuth();
  const familyId = formData.get("familyId");

  if (typeof familyId !== "string") {
    throw new Error("Missing family ID.");
  }

  const [member] = await db
    .select({ role: familyMembers.role })
    .from(familyMembers)
    .where(
      and(eq(familyMembers.userId, user.id), eq(familyMembers.familyId, familyId)),
    )
    .limit(1);

  if (!member || member.role !== "owner") {
    throw new Error("Only family owners can delete a family.");
  }

  const [family] = await db
    .select({ ledgerAccountId: families.ledgerAccountId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);

  if (!family) {
    throw new Error("Family not found.");
  }

  await db.delete(families).where(eq(families.id, familyId));
  await db
    .delete(ledgerAccounts)
    .where(eq(ledgerAccounts.id, family.ledgerAccountId));

  const [preference] = await db
    .select({ defaultFamilyId: userPreferences.defaultFamilyId })
    .from(userPreferences)
    .where(eq(userPreferences.userId, user.id))
    .limit(1);

  if (preference?.defaultFamilyId === familyId) {
    const [nextFamily] = await db
      .select({ familyId: familyMembers.familyId })
      .from(familyMembers)
      .where(eq(familyMembers.userId, user.id))
      .limit(1);

    await db
      .update(userPreferences)
      .set({
        defaultFamilyId: nextFamily?.familyId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(userPreferences.userId, user.id));
  }

  redirect("/account");
}

export async function updateProfileImage(formData: FormData) {
  const user = await requireAuth();
  const [existingUser] = await db
    .select({ imageId: users.imageId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!existingUser) {
    throw new Error("User not found.");
  }

  const existingImage = await getImageById(existingUser.imageId);

  const resolvedImage = await resolveImageUpdate({
    imageAction: formData.get("imageAction"),
    imageUrlInput: formData.get("imageUrlInput"),
    imageFile: formData.get("imageFile"),
    existingImage: {
      imageUrl: existingImage.imageUrl,
      imageSource: existingImage.imageSource,
      imageBlobPath: existingImage.imageBlobPath,
    },
    folder: "profiles",
    keyPrefix: user.id,
  });

  const nextImageId = await saveImageById(existingUser.imageId, resolvedImage);

  await db
    .update(users)
    .set({
      image: resolvedImage.imageUrl,
      imageId: nextImageId,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  return { imageUrl: resolvedImage.imageUrl };
}

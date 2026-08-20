"use server";

import { db } from "@/db";
import {
  children,
  attendances,
  transactions,
  families,
  familyMembers,
  payments,
  images,
} from "@/db/schema";
import { requireAuth } from "./auth";
import { eq, and, desc, sum } from "drizzle-orm";
import { dollarsToCents } from "@/lib/money";
import { getFullName, getKebabName } from "@/lib/utils";
import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveImageUpdate } from "@/lib/image-storage";
import {
  getImageById,
  getImagesByIds,
  saveImageById,
} from "@/lib/image-relations";

/** Verify the current user has access to the given family */
async function assertFamilyAccess(familyId: string) {
  const user = await requireAuth();
  const [member] = await db
    .select()
    .from(familyMembers)
    .where(
      and(
        eq(familyMembers.familyId, familyId),
        eq(familyMembers.userId, user.id)
      )
    )
    .limit(1);
  if (!member) throw new Error("Access denied");
  return { user, member };
}

// ---------------------------------------------------------------------------
// Family queries
// ---------------------------------------------------------------------------

export async function getFamilyWithBalance(familyId: string) {
  await assertFamilyAccess(familyId);

  const [family] = await db
    .select()
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);
  if (!family) return null;

  const [balanceRow] = await db
    .select({ total: sum(transactions.amountCents) })
    .from(transactions)
    .where(eq(transactions.accountId, family.ledgerAccountId));

  const balanceCents = Number(balanceRow?.total ?? 0);

  return { family, balanceCents };
}

export async function getFamilyChildren(familyId: string) {
  await assertFamilyAccess(familyId);
  const rows = await db
    .select()
    .from(children)
    .where(eq(children.familyId, familyId));

  const imageMap = await getImagesByIds(rows.map((row) => row.imageId));

  return rows.map((row) => ({
    ...row,
    imageUrl: row.imageId ? imageMap.get(row.imageId)?.imageUrl ?? null : null,
  }));
}

// ---------------------------------------------------------------------------
// Children
// ---------------------------------------------------------------------------

const addChildSchema = z.object({
  familyId: z.string().uuid(),
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

const updateChildSchema = z.object({
  childId: z.string().uuid(),
  familyId: z.string().uuid(),
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

export async function addChild(
  _prevState: { error: string } | undefined,
  formData: FormData
) {
  const parsed = addChildSchema.safeParse({
    familyId: formData.get("familyId"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName") || undefined,
    dateOfBirth: formData.get("dateOfBirth") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  await assertFamilyAccess(parsed.data.familyId);

  let resolvedImage;
  try {
    resolvedImage = await resolveImageUpdate({
      imageAction: formData.get("imageAction"),
      imageUrlInput: formData.get("imageUrlInput"),
      imageFile: formData.get("imageFile"),
      existingImage: { imageUrl: null, imageSource: null, imageBlobPath: null },
      folder: "children",
      keyPrefix: `${parsed.data.familyId}-${getKebabName(parsed.data)}`,
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Image update failed." };
  }

  const imageId = await saveImageById(null, resolvedImage);

  await db.insert(children).values({
    familyId: parsed.data.familyId,
    firstName: parsed.data.firstName,
    lastName: parsed.data.lastName,
    dateOfBirth: parsed.data.dateOfBirth,
    imageId,
  });

  redirect(`/family/${parsed.data.familyId}/children`);
}

export async function getFamilyChild(familyId: string, childId: string) {
  await assertFamilyAccess(familyId);

  const [child] = await db
    .select()
    .from(children)
    .where(and(eq(children.familyId, familyId), eq(children.id, childId)))
    .limit(1);

  if (!child) {
    return null;
  }

  const image = await getImageById(child.imageId);
  return { ...child, imageUrl: image.imageUrl };
}

export async function updateChild(formData: FormData) {
  const parsed = updateChildSchema.safeParse({
    childId: formData.get("childId"),
    familyId: formData.get("familyId"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName") || undefined,
    dateOfBirth: formData.get("dateOfBirth") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { childId, familyId, firstName, lastName, dateOfBirth } = parsed.data;

  await assertFamilyAccess(familyId);

  const [existing] = await db
    .select({
      id: children.id,
      imageId: children.imageId,
    })
    .from(children)
    .where(and(eq(children.id, childId), eq(children.familyId, familyId)))
    .limit(1);

  if (!existing) {
    throw new Error("Child not found.");
  }

  const existingImage = await getImageById(existing.imageId);

  const resolvedImage = await resolveImageUpdate({
    imageAction: formData.get("imageAction"),
    imageUrlInput: formData.get("imageUrlInput"),
    imageFile: formData.get("imageFile"),
    existingImage: {
      imageUrl: existingImage.imageUrl,
      imageSource: existingImage.imageSource,
      imageBlobPath: existingImage.imageBlobPath,
    },
    folder: "children",
    keyPrefix: childId,
  });

  const nextImageId = await saveImageById(existing.imageId, resolvedImage);

  await db
    .update(children)
    .set({
      firstName,
      lastName,
      imageId: nextImageId,
      dateOfBirth,
      updatedAt: new Date(),
    })
    .where(eq(children.id, childId));

  redirect(`/family/${familyId}/children/${childId}`);
}

export async function updateChildImage(formData: FormData) {
  "use server";
  const childId = formData.get("childId");
  const familyId = formData.get("familyId");

  if (typeof childId !== "string" || typeof familyId !== "string") {
    throw new Error("Missing child or family ID.");
  }

  await assertFamilyAccess(familyId);

  const [existing] = await db
    .select({ id: children.id, imageId: children.imageId })
    .from(children)
    .where(and(eq(children.id, childId), eq(children.familyId, familyId)))
    .limit(1);

  if (!existing) {
    throw new Error("Child not found.");
  }

  const existingImage = await getImageById(existing.imageId);

  const resolvedImage = await resolveImageUpdate({
    imageAction: formData.get("imageAction"),
    imageUrlInput: formData.get("imageUrlInput"),
    imageFile: formData.get("imageFile"),
    existingImage: {
      imageUrl: existingImage.imageUrl,
      imageSource: existingImage.imageSource,
      imageBlobPath: existingImage.imageBlobPath,
    },
    folder: "children",
    keyPrefix: childId,
  });

  const nextImageId = await saveImageById(existing.imageId, resolvedImage);

  await db
    .update(children)
    .set({ imageId: nextImageId, updatedAt: new Date() })
    .where(eq(children.id, childId));

  return { imageUrl: resolvedImage.imageUrl };
}

export async function deleteChild(childId: string, familyId: string) {
  await assertFamilyAccess(familyId);
  const [child] = await db
    .select({ imageId: children.imageId })
    .from(children)
    .where(and(eq(children.id, childId), eq(children.familyId, familyId)))
    .limit(1);

  if (child?.imageId) {
    await db.delete(images).where(eq(images.id, child.imageId));
  }

  await db.delete(children).where(eq(children.id, childId));
  redirect(`/family/${familyId}/children`);
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

const addAttendanceSchema = z.object({
  familyId: z.string().uuid(),
  childId: z.string().uuid(),
  attendanceDate: z.string().min(1),
  costDollars: z.string().min(1),
  notes: z.string().optional(),
});

export async function addAttendance(
  _prevState: { error: string } | undefined,
  formData: FormData
) {
  const parsed = addAttendanceSchema.safeParse({
    familyId: formData.get("familyId"),
    childId: formData.get("childId"),
    attendanceDate: formData.get("attendanceDate"),
    costDollars: formData.get("costDollars"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { familyId, childId, attendanceDate, costDollars, notes } =
    parsed.data;

  await assertFamilyAccess(familyId);

  const [family] = await db
    .select({ ledgerAccountId: families.ledgerAccountId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);

  const costCents = dollarsToCents(costDollars);

  // Create the transaction (debit = negative amount)
  const [txn] = await db
    .insert(transactions)
    .values({
      accountId: family.ledgerAccountId,
      type: "debit",
      amountCents: -costCents,
      description: `Attendance on ${attendanceDate}`,
      transactedAt: new Date(),
    })
    .returning();

  // Create the attendance record
  const [attendance] = await db
    .insert(attendances)
    .values({
      childId,
      familyId,
      attendanceDate,
      costCents,
      notes,
      transactionId: txn.id,
    })
    .returning();

  // Back-link transaction to attendance
  await db
    .update(transactions)
    .set({ attendanceId: attendance.id })
    .where(eq(transactions.id, txn.id));

  redirect(`/family/${familyId}/attendance`);
}

export async function getFamilyAttendances(familyId: string) {
  await assertFamilyAccess(familyId);
  const rows = await db
    .select({
      attendance: attendances,
      child: children,
    })
    .from(attendances)
    .innerJoin(children, eq(attendances.childId, children.id))
    .where(eq(attendances.familyId, familyId))
    .orderBy(desc(attendances.attendanceDate));

  const imageIds = [...new Set(rows.map((row) => row.child.imageId))];
  const imageMap = await getImagesByIds(imageIds);

  return rows.map((row) => ({
    ...row,
    child: {
      ...row.child,
      imageUrl: row.child.imageId
        ? imageMap.get(row.child.imageId)?.imageUrl ?? null
        : null,
    },
  }));
}

export async function deleteAttendance(
  attendanceId: string,
  familyId: string
) {
  await assertFamilyAccess(familyId);

  const [att] = await db
    .select()
    .from(attendances)
    .where(eq(attendances.id, attendanceId))
    .limit(1);

  if (att?.transactionId) {
    await db
      .delete(transactions)
      .where(eq(transactions.id, att.transactionId));
  }

  await db.delete(attendances).where(eq(attendances.id, attendanceId));
  redirect(`/family/${familyId}/attendance`);
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

const addPaymentSchema = z.object({
  familyId: z.string().uuid(),
  amountDollars: z.string().min(1),
  paidAt: z.string().min(1),
  notes: z.string().optional(),
});

export async function addPayment(
  _prevState: { error: string } | undefined,
  formData: FormData
) {
  const parsed = addPaymentSchema.safeParse({
    familyId: formData.get("familyId"),
    amountDollars: formData.get("amountDollars"),
    paidAt: formData.get("paidAt"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { familyId, amountDollars, paidAt, notes } = parsed.data;

  await assertFamilyAccess(familyId);

  const [family] = await db
    .select({ ledgerAccountId: families.ledgerAccountId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);

  const amountCents = dollarsToCents(amountDollars);

  // Create the transaction (credit = positive amount)
  const [txn] = await db
    .insert(transactions)
    .values({
      accountId: family.ledgerAccountId,
      type: "credit",
      amountCents: amountCents,
      description: `Payment on ${paidAt}`,
      transactedAt: new Date(),
    })
    .returning();

  const [payment] = await db
    .insert(payments)
    .values({
      familyId,
      amountCents,
      paidAt,
      notes,
      transactionId: txn.id,
    })
    .returning();

  await db
    .update(transactions)
    .set({ paymentId: payment.id })
    .where(eq(transactions.id, txn.id));

  redirect(`/family/${familyId}/payments`);
}

export async function getFamilyPayments(familyId: string) {
  await assertFamilyAccess(familyId);
  return db
    .select()
    .from(payments)
    .where(eq(payments.familyId, familyId))
    .orderBy(desc(payments.paidAt));
}

export async function deletePayment(paymentId: string, familyId: string) {
  await assertFamilyAccess(familyId);

  const [pmt] = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId))
    .limit(1);

  if (pmt?.transactionId) {
    await db
      .delete(transactions)
      .where(eq(transactions.id, pmt.transactionId));
  }

  await db.delete(payments).where(eq(payments.id, paymentId));
  redirect(`/family/${familyId}/payments`);
}

// ---------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------

export async function getFamilyTransactions(familyId: string) {
  await assertFamilyAccess(familyId);

  const [family] = await db
    .select({ ledgerAccountId: families.ledgerAccountId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);

  return db
    .select()
    .from(transactions)
    .where(eq(transactions.accountId, family.ledgerAccountId))
    .orderBy(desc(transactions.transactedAt));
}

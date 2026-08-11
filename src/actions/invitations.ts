"use server";

import { db } from "@/db";
import { invitations, familyMembers, families } from "@/db/schema";
import {
  getUserDefaultFamilyId,
  requireAuth,
  setDefaultFamilyForUser,
} from "./auth";
import { eq, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";

export async function createInvitation(formData: FormData) {
  const user = await requireAuth();

  const parsed = z
    .object({
      familyId: z.string().uuid(),
      email: z.string().email(),
    })
    .safeParse({
      familyId: formData.get("familyId"),
      email: formData.get("email"),
    });

  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { familyId, email } = parsed.data;

  // Verify inviter is owner
  const [member] = await db
    .select()
    .from(familyMembers)
    .where(
      and(
        eq(familyMembers.familyId, familyId),
        eq(familyMembers.userId, user.id),
        eq(familyMembers.role, "owner")
      )
    )
    .limit(1);

  if (!member) return { error: "Only family owners can send invitations." };

  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db.insert(invitations).values({
    familyId,
    invitedByUserId: user.id,
    email,
    token,
    expiresAt,
  });

  return { success: true, token };
}

export async function acceptInvitation(token: string) {
  const user = await requireAuth();

  const [invitation] = await db
    .select()
    .from(invitations)
    .where(eq(invitations.token, token))
    .limit(1);

  if (!invitation) return { error: "Invitation not found." };
  if (invitation.acceptedAt) return { error: "Invitation already used." };
  if (invitation.expiresAt < new Date())
    return { error: "Invitation has expired." };

  // Add user to family
  const [existing] = await db
    .select()
    .from(familyMembers)
    .where(
      and(
        eq(familyMembers.familyId, invitation.familyId),
        eq(familyMembers.userId, user.id)
      )
    )
    .limit(1);

  if (!existing) {
    await db.insert(familyMembers).values({
      familyId: invitation.familyId,
      userId: user.id,
      role: "member",
    });
  }

  const defaultFamilyId = await getUserDefaultFamilyId(user.id);
  if (!defaultFamilyId) {
    await setDefaultFamilyForUser(user.id, invitation.familyId);
  }

  await db
    .update(invitations)
    .set({ acceptedAt: new Date() })
    .where(eq(invitations.token, token));

  redirect(`/family/${invitation.familyId}`);
}

export async function getFamilyInvitations(familyId: string) {
  return db
    .select()
    .from(invitations)
    .where(eq(invitations.familyId, familyId));
}

export async function getFamilyMembers(familyId: string) {
  return db
    .select({ member: familyMembers })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId));
}

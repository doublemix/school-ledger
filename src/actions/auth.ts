"use server";

import { db } from "@/db";
import {
  users,
  families,
  familyMembers,
  ledgerAccounts,
} from "@/db/schema";
import { auth } from "@/auth";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";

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
  return session.user as { id: string; name?: string | null; email?: string | null };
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

  redirect(`/family/${family.id}`);
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray, sum } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  attendances,
  children,
  families,
  familyMembers,
  payments,
  scheduleAttendanceRecords,
  scheduleChildren,
  scheduleExceptions,
  schedules,
  scheduleWeekdays,
  transactions,
} from "@/db/schema";
import { requireAuth } from "@/actions/auth";
import { dollarsToCents, todayISO } from "@/lib/money";
import { generateScheduleDates } from "@/lib/schedules";
import { getImagesByIds } from "@/lib/image-relations";
import { getFullName } from "@/lib/utils";

async function assertFamilyAccess(familyId: string) {
  const user = await requireAuth();
  const [member] = await db
    .select({ familyId: familyMembers.familyId })
    .from(familyMembers)
    .where(
      and(eq(familyMembers.familyId, familyId), eq(familyMembers.userId, user.id))
    )
    .limit(1);

  if (!member) {
    throw new Error("Access denied.");
  }

  return user;
}

const createScheduleSchema = z.object({
  familyId: z.string().uuid(),
  name: z.string().min(1, "Schedule name is required."),
  startDate: z.string().min(1, "Start date is required."),
  endDate: z.string().optional(),
  timeOfDay: z.string().optional(),
  defaultCostDollars: z.string().min(1, "Default cost is required."),
  weekdayValues: z.array(z.string()).min(1, "Select at least one weekday."),
  childIds: z.array(z.string().uuid()).min(1, "Select at least one child."),
  redirectTo: z.string().optional(),
});

const attachScheduleSchema = z.object({
  familyId: z.string().uuid(),
  childId: z.string().uuid(),
  scheduleId: z.string().uuid(),
});

const recordScheduledSchema = z.object({
  familyId: z.string().uuid(),
  scheduleId: z.string().uuid(),
  childId: z.string().uuid(),
  occurrenceDate: z.string().min(1),
  outcome: z.enum(["present", "absent"]),
});

const removeOccurrenceSchema = z.object({
  familyId: z.string().uuid(),
  scheduleId: z.string().uuid(),
  occurrenceDate: z.string().min(1),
});

const quickPaymentSchema = z.object({
  familyId: z.string().uuid(),
  amountDollars: z.string().min(1, "Amount is required."),
  notes: z.string().optional(),
});

const addExceptionSchema = z.object({
  familyId: z.string().uuid(),
  scheduleId: z.string().uuid(),
  type: z.enum(["add", "remove", "move"]),
  effectiveDate: z.string().min(1, "Effective date is required."),
  originalDate: z.string().optional(),
  notes: z.string().optional(),
});

const endScheduleSchema = z.object({
  familyId: z.string().uuid(),
  scheduleId: z.string().uuid(),
  endDate: z.string().min(1, "End date is required."),
});

export async function getFamilySchedules(familyId: string) {
  await assertFamilyAccess(familyId);

  const familySchedules = await db
    .select()
    .from(schedules)
    .where(eq(schedules.familyId, familyId))
    .orderBy(desc(schedules.createdAt));

  if (familySchedules.length === 0) {
    return [];
  }

  const scheduleIds = familySchedules.map((schedule) => schedule.id);
  const [weekdayRows, scheduleChildRows] = await Promise.all([
    db
      .select()
      .from(scheduleWeekdays)
      .where(inArray(scheduleWeekdays.scheduleId, scheduleIds)),
    db
      .select({
        scheduleId: scheduleChildren.scheduleId,
        childId: scheduleChildren.childId,
        childFirstName: children.firstName,
        childLastName: children.lastName,
        childImageId: children.imageId,
      })
      .from(scheduleChildren)
      .innerJoin(children, eq(scheduleChildren.childId, children.id))
      .where(inArray(scheduleChildren.scheduleId, scheduleIds)),
  ]);

  return familySchedules.map((schedule) => ({
    ...schedule,
    weekdays: weekdayRows
      .filter((weekday) => weekday.scheduleId === schedule.id)
      .map((weekday) => weekday.dayOfWeek)
      .sort((a, b) => a - b),
    children: scheduleChildRows.filter((child) => child.scheduleId === schedule.id),
  }));
}

export async function getChildSchedules(familyId: string, childId: string) {
  await assertFamilyAccess(familyId);

  const childScheduleRows = await db
    .select({ scheduleId: scheduleChildren.scheduleId })
    .from(scheduleChildren)
    .innerJoin(children, eq(scheduleChildren.childId, children.id))
    .where(and(eq(scheduleChildren.childId, childId), eq(children.familyId, familyId)));

  return childScheduleRows.map((row) => row.scheduleId);
}

export async function getFamilySchedule(familyId: string, scheduleId: string) {
  await assertFamilyAccess(familyId);

  const [schedule] = await db
    .select()
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)))
    .limit(1);

  if (!schedule) {
    return null;
  }

  const [weekdayRows, childRows, exceptionRows] = await Promise.all([
    db
      .select()
      .from(scheduleWeekdays)
      .where(eq(scheduleWeekdays.scheduleId, scheduleId)),
    db
      .select({
        childId: children.id,
        firstName: children.firstName,
        lastName: children.lastName,
      })
      .from(scheduleChildren)
      .innerJoin(children, eq(scheduleChildren.childId, children.id))
      .where(eq(scheduleChildren.scheduleId, scheduleId)),
    db
      .select()
      .from(scheduleExceptions)
      .where(eq(scheduleExceptions.scheduleId, scheduleId))
      .orderBy(desc(scheduleExceptions.createdAt)),
  ]);

  return {
    ...schedule,
    weekdays: weekdayRows.map((row) => row.dayOfWeek).sort((a, b) => a - b),
    children: childRows,
    exceptions: exceptionRows,
  };
}

export async function createSchedule(formData: FormData) {
  const parsed = createScheduleSchema.safeParse({
    familyId: formData.get("familyId"),
    name: formData.get("name"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate") || undefined,
    timeOfDay: formData.get("timeOfDay") || undefined,
    defaultCostDollars: formData.get("defaultCostDollars"),
    weekdayValues: formData.getAll("weekdayValues").map(String),
    childIds: formData.getAll("childIds").map(String),
    redirectTo: formData.get("redirectTo") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const {
    familyId,
    name,
    startDate,
    endDate,
    timeOfDay,
    defaultCostDollars,
    weekdayValues,
    childIds,
    redirectTo,
  } = parsed.data;

  await assertFamilyAccess(familyId);

  const familyChildren = await db
    .select({ id: children.id })
    .from(children)
    .where(eq(children.familyId, familyId));
  const allowedChildIds = new Set(familyChildren.map((child) => child.id));

  for (const childId of childIds) {
    if (!allowedChildIds.has(childId)) {
      throw new Error("Selected child does not belong to this family.");
    }
  }

  const [schedule] = await db
    .insert(schedules)
    .values({
      familyId,
      name,
      startDate,
      endDate: endDate || null,
      timeOfDay: timeOfDay || null,
      defaultCostCents: dollarsToCents(defaultCostDollars),
    })
    .returning();

  await db.insert(scheduleWeekdays).values(
    weekdayValues.map((weekdayValue) => ({
      scheduleId: schedule.id,
      dayOfWeek: Number(weekdayValue),
    }))
  );

  await db.insert(scheduleChildren).values(
    childIds.map((childId) => ({
      scheduleId: schedule.id,
      childId,
    }))
  );

  revalidatePath(`/family/${familyId}`);

  if (redirectTo && redirectTo.startsWith("/")) {
    redirect(redirectTo);
  }

  redirect(`/family/${familyId}`);
}

export async function attachScheduleToChild(formData: FormData) {
  const parsed = attachScheduleSchema.safeParse({
    familyId: formData.get("familyId"),
    childId: formData.get("childId"),
    scheduleId: formData.get("scheduleId"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, childId, scheduleId } = parsed.data;
  await assertFamilyAccess(familyId);

  const [child] = await db
    .select({ id: children.id })
    .from(children)
    .where(and(eq(children.id, childId), eq(children.familyId, familyId)))
    .limit(1);

  if (!child) {
    throw new Error("Child not found.");
  }

  const [schedule] = await db
    .select({ id: schedules.id })
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)))
    .limit(1);

  if (!schedule) {
    throw new Error("Schedule not found.");
  }

  const [existing] = await db
    .select({ id: scheduleChildren.id })
    .from(scheduleChildren)
    .where(
      and(
        eq(scheduleChildren.childId, childId),
        eq(scheduleChildren.scheduleId, scheduleId)
      )
    )
    .limit(1);

  if (!existing) {
    await db.insert(scheduleChildren).values({ scheduleId, childId });
  }

  revalidatePath(`/family/${familyId}`);
  redirect(`/family/${familyId}/children/${childId}`);
}

export async function getPendingScheduleOccurrences(familyId: string) {
  await assertFamilyAccess(familyId);

  const familySchedules = await getFamilySchedules(familyId);
  if (familySchedules.length === 0) {
    return [];
  }

  const scheduleIds = familySchedules.map((schedule) => schedule.id);
  const [exceptionRows, recordRows] = await Promise.all([
    db
      .select()
      .from(scheduleExceptions)
      .where(inArray(scheduleExceptions.scheduleId, scheduleIds))
      .orderBy(scheduleExceptions.createdAt),
    db
      .select()
      .from(scheduleAttendanceRecords)
      .where(inArray(scheduleAttendanceRecords.scheduleId, scheduleIds)),
  ]);

  const today = todayISO();
  const recordsByKey = new Set(
    recordRows.map(
      (record) => `${record.scheduleId}:${record.childId}:${record.occurrenceDate}`
    )
  );

  const pending: Array<{
    scheduleId: string;
    familyId: string;
    childId: string;
    childName: string;
    childImageUrl: string | null;
    scheduleName: string;
    occurrenceDate: string;
    timeOfDay: string | null;
    defaultCostCents: number;
  }> = [];
  const allImageIds = [
    ...new Set(
      familySchedules.flatMap((schedule) =>
        schedule.children.map((assignedChild) => assignedChild.childImageId)
      )
    ),
  ];
  const childImageMap = await getImagesByIds(allImageIds);

  for (const schedule of familySchedules) {
    const occurrenceDates = generateScheduleDates(
      {
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        weekdays: schedule.weekdays,
        exceptions: exceptionRows
          .filter((exception) => exception.scheduleId === schedule.id)
          .map((exception) => ({
            type: exception.type,
            effectiveDate: exception.effectiveDate,
            originalDate: exception.originalDate,
          })),
      },
      today
    );

    for (const assignedChild of schedule.children) {
      for (const occurrenceDate of occurrenceDates) {
        const key = `${schedule.id}:${assignedChild.childId}:${occurrenceDate}`;
        if (recordsByKey.has(key)) {
          continue;
        }

        pending.push({
          scheduleId: schedule.id,
          familyId,
          childId: assignedChild.childId,
          childName: getFullName({
            firstName: assignedChild.childFirstName,
            lastName: assignedChild.childLastName,
          }),
          childImageUrl:
            assignedChild.childImageId
              ? childImageMap.get(assignedChild.childImageId)?.imageUrl ?? null
              : null,
          scheduleName: schedule.name,
          occurrenceDate,
          timeOfDay: schedule.timeOfDay,
          defaultCostCents: schedule.defaultCostCents,
        });
      }
    }
  }

  return pending.sort((left, right) => {
    const dateCompare = left.occurrenceDate.localeCompare(right.occurrenceDate);
    if (dateCompare !== 0) {
      return dateCompare;
    }

    return (left.timeOfDay ?? "").localeCompare(right.timeOfDay ?? "");
  });
}

export async function recordScheduledOccurrence(formData: FormData) {
  const parsed = recordScheduledSchema.safeParse({
    familyId: formData.get("familyId"),
    scheduleId: formData.get("scheduleId"),
    childId: formData.get("childId"),
    occurrenceDate: formData.get("occurrenceDate"),
    outcome: formData.get("outcome"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, scheduleId, childId, occurrenceDate, outcome } = parsed.data;

  await assertFamilyAccess(familyId);

  const [schedule] = await db
    .select()
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)))
    .limit(1);

  if (!schedule) {
    throw new Error("Schedule not found.");
  }

  const [assignment] = await db
    .select({ childId: scheduleChildren.childId })
    .from(scheduleChildren)
    .innerJoin(children, eq(scheduleChildren.childId, children.id))
    .where(
      and(
        eq(scheduleChildren.scheduleId, scheduleId),
        eq(scheduleChildren.childId, childId),
        eq(children.familyId, familyId)
      )
    )
    .limit(1);

  if (!assignment) {
    throw new Error("Schedule is not attached to that child.");
  }

  const [existing] = await db
    .select({ id: scheduleAttendanceRecords.id })
    .from(scheduleAttendanceRecords)
    .where(
      and(
        eq(scheduleAttendanceRecords.scheduleId, scheduleId),
        eq(scheduleAttendanceRecords.childId, childId),
        eq(scheduleAttendanceRecords.occurrenceDate, occurrenceDate)
      )
    )
    .limit(1);

  if (existing) {
    revalidatePath("/dashboard");
    return;
  }

  let attendanceId: string | null = null;

  if (outcome === "present") {
    const [family] = await db
      .select({ ledgerAccountId: families.ledgerAccountId })
      .from(families)
      .where(eq(families.id, familyId))
      .limit(1);

    if (!family) {
      throw new Error("Family not found.");
    }

    const [transaction] = await db
      .insert(transactions)
      .values({
        accountId: family.ledgerAccountId,
        type: "debit",
        amountCents: -schedule.defaultCostCents,
        description: `${schedule.name} attendance on ${occurrenceDate}`,
        transactedAt: new Date(),
      })
      .returning();

    const [attendance] = await db
      .insert(attendances)
      .values({
        childId,
        familyId,
        attendanceDate: occurrenceDate,
        costCents: schedule.defaultCostCents,
        notes: `Recorded from schedule "${schedule.name}"`,
        transactionId: transaction.id,
      })
      .returning();

    await db
      .update(transactions)
      .set({ attendanceId: attendance.id })
      .where(eq(transactions.id, transaction.id));

    attendanceId = attendance.id;
  }

  await db.insert(scheduleAttendanceRecords).values({
    scheduleId,
    childId,
    occurrenceDate,
    status: outcome,
    attendanceId,
  });

  revalidatePath("/dashboard");
  revalidatePath(`/family/${familyId}`);
  revalidatePath(`/family/${familyId}/attendance`);
}

export async function removeScheduledOccurrence(formData: FormData) {
  const parsed = removeOccurrenceSchema.safeParse({
    familyId: formData.get("familyId"),
    scheduleId: formData.get("scheduleId"),
    occurrenceDate: formData.get("occurrenceDate"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, scheduleId, occurrenceDate } = parsed.data;
  await assertFamilyAccess(familyId);

  const [schedule] = await db
    .select({ id: schedules.id })
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)))
    .limit(1);

  if (!schedule) {
    throw new Error("Schedule not found.");
  }

  const [existing] = await db
    .select({ id: scheduleExceptions.id })
    .from(scheduleExceptions)
    .where(
      and(
        eq(scheduleExceptions.scheduleId, scheduleId),
        eq(scheduleExceptions.type, "remove"),
        eq(scheduleExceptions.effectiveDate, occurrenceDate)
      )
    )
    .limit(1);

  if (!existing) {
    await db.insert(scheduleExceptions).values({
      scheduleId,
      type: "remove",
      effectiveDate: occurrenceDate,
      notes: "Removed from dashboard",
    });
  }

  revalidatePath("/dashboard");
  revalidatePath(`/family/${familyId}`);
}

export async function addScheduleException(formData: FormData) {
  const parsed = addExceptionSchema.safeParse({
    familyId: formData.get("familyId"),
    scheduleId: formData.get("scheduleId"),
    type: formData.get("type"),
    effectiveDate: formData.get("effectiveDate"),
    originalDate: formData.get("originalDate") || undefined,
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, scheduleId, type, effectiveDate, originalDate, notes } =
    parsed.data;

  await assertFamilyAccess(familyId);

  const [schedule] = await db
    .select({ id: schedules.id })
    .from(schedules)
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)))
    .limit(1);

  if (!schedule) {
    throw new Error("Schedule not found.");
  }

  if (type === "move" && !originalDate) {
    throw new Error("Original date is required for a moved session.");
  }

  await db.insert(scheduleExceptions).values({
    scheduleId,
    type,
    effectiveDate,
    originalDate: type === "move" ? originalDate ?? null : null,
    notes,
  });

  revalidatePath("/dashboard");
  revalidatePath(`/family/${familyId}`);
  revalidatePath(`/family/${familyId}/schedules/${scheduleId}`);
}

export async function endSchedule(formData: FormData) {
  const parsed = endScheduleSchema.safeParse({
    familyId: formData.get("familyId"),
    scheduleId: formData.get("scheduleId"),
    endDate: formData.get("endDate"),
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, scheduleId, endDate } = parsed.data;
  await assertFamilyAccess(familyId);

  await db
    .update(schedules)
    .set({ endDate, updatedAt: new Date() })
    .where(and(eq(schedules.id, scheduleId), eq(schedules.familyId, familyId)));

  revalidatePath("/dashboard");
  revalidatePath(`/family/${familyId}`);
  revalidatePath(`/family/${familyId}/schedules/${scheduleId}`);
}

export async function recordDashboardPayment(formData: FormData) {
  const parsed = quickPaymentSchema.safeParse({
    familyId: formData.get("familyId"),
    amountDollars: formData.get("amountDollars"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const { familyId, amountDollars, notes } = parsed.data;
  await assertFamilyAccess(familyId);

  const [family] = await db
    .select({ ledgerAccountId: families.ledgerAccountId })
    .from(families)
    .where(eq(families.id, familyId))
    .limit(1);

  if (!family) {
    throw new Error("Family not found.");
  }

  const amountCents = dollarsToCents(amountDollars);
  const paidAt = todayISO();

  const [transaction] = await db
    .insert(transactions)
    .values({
      accountId: family.ledgerAccountId,
      type: "credit",
      amountCents,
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
      transactionId: transaction.id,
    })
    .returning();

  await db
    .update(transactions)
    .set({ paymentId: payment.id })
    .where(eq(transactions.id, transaction.id));

  revalidatePath("/dashboard");
  revalidatePath(`/family/${familyId}`);
  revalidatePath(`/family/${familyId}/payments`);
}

export async function getDashboardSummary(familyId: string) {
  await assertFamilyAccess(familyId);

  const [family, balanceRow] = await Promise.all([
    db.select().from(families).where(eq(families.id, familyId)).limit(1),
    db
      .select({ total: sum(transactions.amountCents) })
      .from(transactions)
      .innerJoin(families, eq(transactions.accountId, families.ledgerAccountId))
      .where(eq(families.id, familyId)),
  ]);

  return {
    family: family[0] ?? null,
    balanceCents: Number(balanceRow[0]?.total ?? 0),
  };
}

import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  pgEnum,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const transactionTypeEnum = pgEnum("transaction_type", [
  "debit",
  "credit",
]);

export const familyMemberRoleEnum = pgEnum("family_member_role", [
  "owner",
  "member",
]);

export const imageStorageSourceEnum = pgEnum("image_storage_source", [
  "url",
  "blob",
]);

export const scheduleExceptionTypeEnum = pgEnum("schedule_exception_type", [
  "add",
  "remove",
  "move",
]);

export const scheduleAttendanceStatusEnum = pgEnum("schedule_attendance_status", [
  "present",
  "absent",
]);

// ---------------------------------------------------------------------------
// Auth tables (required by Auth.js DrizzleAdapter)
// ---------------------------------------------------------------------------

export const users = pgTable("user_accounts", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const accounts = pgTable("auth_accounts", {
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  provider: text("provider").notNull(),
  providerAccountId: text("provider_account_id").notNull(),
  refresh_token: text("refresh_token"),
  access_token: text("access_token"),
  expires_at: integer("expires_at"),
  token_type: text("token_type"),
  scope: text("scope"),
  id_token: text("id_token"),
  session_state: text("session_state"),
});

export const sessions = pgTable("auth_sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable("auth_verification_tokens", {
  identifier: text("identifier").notNull(),
  token: text("token").notNull(),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

// ---------------------------------------------------------------------------
// Core bookkeeping tables
// ---------------------------------------------------------------------------

/**
 * A ledger account. Each family gets one account.
 * Balance = SUM of transaction amounts (credits positive, debits negative).
 */
export const ledgerAccounts = pgTable("ledger_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * Every financial event is a transaction row.
 * Debits (charges) are stored as negative amounts.
 * Credits (payments) are stored as positive amounts.
 * Balance = SUM(amount) for the account.
 */
export const transactions = pgTable("transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => ledgerAccounts.id, { onDelete: "cascade" }),
  type: transactionTypeEnum("type").notNull(),
  /** Stored in cents to avoid floating-point issues */
  amountCents: integer("amount_cents").notNull(),
  description: text("description"),
  transactedAt: timestamp("transacted_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Optional back-references to source records */
  attendanceId: uuid("attendance_id"),
  paymentId: uuid("payment_id"),
});

// ---------------------------------------------------------------------------
// Domain tables
// ---------------------------------------------------------------------------

export const families = pgTable("families", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ledgerAccountId: uuid("ledger_account_id")
    .notNull()
    .references(() => ledgerAccounts.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** Join table — many users ↔ many families */
export const familyMembers = pgTable("family_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: familyMemberRoleEnum("role").notNull().default("member"),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

export const children = pgTable("children", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  imageId: uuid("image_id").references(() => images.id, { onDelete: "set null" }),
  dateOfBirth: text("date_of_birth"), // ISO date string YYYY-MM-DD
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const images = pgTable("images", {
  id: uuid("id").primaryKey().defaultRandom(),
  url: text("url").notNull(),
  storageSource: imageStorageSourceEnum("storage_source").notNull(),
  blobPath: text("blob_path"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});


export const attendances = pgTable("attendances", {
  id: uuid("id").primaryKey().defaultRandom(),
  childId: uuid("child_id")
    .notNull()
    .references(() => children.id, { onDelete: "cascade" }),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  /** Date of attendance as ISO string YYYY-MM-DD */
  attendanceDate: text("attendance_date").notNull(),
  /** Cost in cents */
  costCents: integer("cost_cents").notNull(),
  notes: text("notes"),
  /** FK to the transaction this attendance generated */
  transactionId: uuid("transaction_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  /** Amount paid in cents */
  amountCents: integer("amount_cents").notNull(),
  paidAt: text("paid_at").notNull(), // ISO date string
  notes: text("notes"),
  /** FK to the transaction this payment generated */
  transactionId: uuid("transaction_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const schedules = pgTable("schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  timeOfDay: text("time_of_day"),
  defaultCostCents: integer("default_cost_cents").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const scheduleWeekdays = pgTable(
  "schedule_weekdays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    scheduleDayUnique: uniqueIndex("schedule_weekdays_schedule_day_idx").on(
      table.scheduleId,
      table.dayOfWeek
    ),
  })
);

export const scheduleChildren = pgTable(
  "schedule_children",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    scheduleChildUnique: uniqueIndex("schedule_children_schedule_child_idx").on(
      table.scheduleId,
      table.childId
    ),
  })
);

export const scheduleExceptions = pgTable("schedule_exceptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  scheduleId: uuid("schedule_id")
    .notNull()
    .references(() => schedules.id, { onDelete: "cascade" }),
  type: scheduleExceptionTypeEnum("type").notNull(),
  effectiveDate: text("effective_date").notNull(),
  originalDate: text("original_date"),
  timeOfDay: text("time_of_day"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const scheduleAttendanceRecords = pgTable(
  "schedule_attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scheduleId: uuid("schedule_id")
      .notNull()
      .references(() => schedules.id, { onDelete: "cascade" }),
    childId: uuid("child_id")
      .notNull()
      .references(() => children.id, { onDelete: "cascade" }),
    occurrenceDate: text("occurrence_date").notNull(),
    status: scheduleAttendanceStatusEnum("status").notNull(),
    attendanceId: uuid("attendance_id").references(() => attendances.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    scheduleAttendanceUnique: uniqueIndex(
      "schedule_attendance_records_schedule_child_date_idx"
    ).on(table.scheduleId, table.childId, table.occurrenceDate),
  })
);

// ---------------------------------------------------------------------------
// Invitations
// ---------------------------------------------------------------------------

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  invitedByUserId: text("invited_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  defaultFamilyId: uuid("default_family_id").references(() => families.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

export const usersRelations = relations(users, ({ many, one }) => ({
  familyMembers: many(familyMembers),
  accounts: many(accounts),
  sessions: many(sessions),
  image: one(images, {
    fields: [users.imageId],
    references: [images.id],
  }),
}));

export const ledgerAccountsRelations = relations(
  ledgerAccounts,
  ({ many, one }) => ({
    transactions: many(transactions),
    family: one(families, {
      fields: [ledgerAccounts.id],
      references: [families.ledgerAccountId],
    }),
  })
);

export const transactionsRelations = relations(transactions, ({ one }) => ({
  ledgerAccount: one(ledgerAccounts, {
    fields: [transactions.accountId],
    references: [ledgerAccounts.id],
  }),
}));

export const familiesRelations = relations(families, ({ one, many }) => ({
  ledgerAccount: one(ledgerAccounts, {
    fields: [families.ledgerAccountId],
    references: [ledgerAccounts.id],
  }),
  members: many(familyMembers),
  children: many(children),
  attendances: many(attendances),
  payments: many(payments),
  schedules: many(schedules),
  invitations: many(invitations),
}));

export const familyMembersRelations = relations(familyMembers, ({ one }) => ({
  family: one(families, {
    fields: [familyMembers.familyId],
    references: [families.id],
  }),
  user: one(users, {
    fields: [familyMembers.userId],
    references: [users.id],
  }),
}));

export const childrenRelations = relations(children, ({ one, many }) => ({
  family: one(families, {
    fields: [children.familyId],
    references: [families.id],
  }),
  image: one(images, {
    fields: [children.imageId],
    references: [images.id],
  }),
  attendances: many(attendances),
  scheduleChildren: many(scheduleChildren),
  scheduleAttendanceRecords: many(scheduleAttendanceRecords),
}));

export const imagesRelations = relations(images, () => ({}));

export const attendancesRelations = relations(attendances, ({ one }) => ({
  child: one(children, {
    fields: [attendances.childId],
    references: [children.id],
  }),
  family: one(families, {
    fields: [attendances.familyId],
    references: [families.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  family: one(families, {
    fields: [payments.familyId],
    references: [families.id],
  }),
}));

export const schedulesRelations = relations(schedules, ({ one, many }) => ({
  family: one(families, {
    fields: [schedules.familyId],
    references: [families.id],
  }),
  weekdays: many(scheduleWeekdays),
  children: many(scheduleChildren),
  exceptions: many(scheduleExceptions),
  attendanceRecords: many(scheduleAttendanceRecords),
}));

export const scheduleWeekdaysRelations = relations(
  scheduleWeekdays,
  ({ one }) => ({
    schedule: one(schedules, {
      fields: [scheduleWeekdays.scheduleId],
      references: [schedules.id],
    }),
  })
);

export const scheduleChildrenRelations = relations(
  scheduleChildren,
  ({ one }) => ({
    schedule: one(schedules, {
      fields: [scheduleChildren.scheduleId],
      references: [schedules.id],
    }),
    child: one(children, {
      fields: [scheduleChildren.childId],
      references: [children.id],
    }),
  })
);

export const scheduleExceptionsRelations = relations(
  scheduleExceptions,
  ({ one }) => ({
    schedule: one(schedules, {
      fields: [scheduleExceptions.scheduleId],
      references: [schedules.id],
    }),
  })
);

export const scheduleAttendanceRecordsRelations = relations(
  scheduleAttendanceRecords,
  ({ one }) => ({
    schedule: one(schedules, {
      fields: [scheduleAttendanceRecords.scheduleId],
      references: [schedules.id],
    }),
    child: one(children, {
      fields: [scheduleAttendanceRecords.childId],
      references: [children.id],
    }),
    attendance: one(attendances, {
      fields: [scheduleAttendanceRecords.attendanceId],
      references: [attendances.id],
    }),
  })
);

export const invitationsRelations = relations(invitations, ({ one }) => ({
  family: one(families, {
    fields: [invitations.familyId],
    references: [families.id],
  }),
  invitedBy: one(users, {
    fields: [invitations.invitedByUserId],
    references: [users.id],
  }),
}));

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userPreferences.userId],
    references: [users.id],
  }),
  defaultFamily: one(families, {
    fields: [userPreferences.defaultFamilyId],
    references: [families.id],
  }),
}));

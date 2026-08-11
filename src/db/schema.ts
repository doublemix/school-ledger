import {
  pgTable,
  text,
  timestamp,
  uuid,
  numeric,
  integer,
  pgEnum,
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
  dateOfBirth: text("date_of_birth"), // ISO date string YYYY-MM-DD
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

export const usersRelations = relations(users, ({ many }) => ({
  familyMembers: many(familyMembers),
  accounts: many(accounts),
  sessions: many(sessions),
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
  attendances: many(attendances),
}));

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

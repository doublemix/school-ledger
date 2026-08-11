import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getFamilyWithBalance,
  getFamilyChildren,
  getFamilyAttendances,
  getFamilyPayments,
} from "@/actions/family";
import {
  getUserDefaultFamilyId,
  getUserFamilies,
  requireAuth,
  setDefaultFamily,
} from "@/actions/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { FamilySwitcher } from "@/components/family-switcher";
import { formatCents } from "@/lib/money";
import {
  Users,
  BookOpen,
  CreditCard,
  CalendarDays,
  ChevronRight,
  Plus,
} from "lucide-react";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default async function FamilyPage({ params }: Props) {
  const user = await requireAuth();
  const { familyId } = await params;
  const data = await getFamilyWithBalance(familyId);
  if (!data) notFound();

  const { family, balanceCents } = data;
  const [allFamilies, defaultFamilyId] = await Promise.all([
    getUserFamilies(user.id),
    getUserDefaultFamilyId(user.id),
  ]);
  const isDefaultFamily = defaultFamilyId === familyId;

  const [childList, recentAttendances, recentPayments] = await Promise.all([
    getFamilyChildren(familyId),
    getFamilyAttendances(familyId),
    getFamilyPayments(familyId),
  ]);

  const isOwing = balanceCents < 0;
  const isCredit = balanceCents > 0;

  return (
    <>
      <PageHeader
        title={family.name}
        backHref="/dashboard"
        backLabel="Dashboard"
        action={
          !isDefaultFamily ? (
            <form action={setDefaultFamily}>
              <input type="hidden" name="familyId" value={familyId} />
              <input
                type="hidden"
                name="redirectTo"
                value={`/family/${familyId}`}
              />
              <Button type="submit" size="sm" variant="outline">
                Make Default
              </Button>
            </form>
          ) : undefined
        }
      />

      <FamilySwitcher
        currentFamilyId={familyId}
        families={allFamilies.map(({ family: userFamily }) => ({
          id: userFamily.id,
          name: userFamily.name,
        }))}
      />

      {/* Balance card */}
      <Card
        className={`mb-6 ${
          isOwing
            ? "border-destructive bg-destructive/5"
            : isCredit
            ? "border-green-500 bg-green-50 dark:bg-green-950/20"
            : ""
        }`}
      >
        <CardHeader className="pb-2">
          <CardDescription>Current Balance</CardDescription>
          <CardTitle
            className={`text-4xl font-bold ${
              isOwing ? "text-destructive" : isCredit ? "text-green-600" : ""
            }`}
          >
            {isOwing ? `-${formatCents(Math.abs(balanceCents))}` : formatCents(balanceCents)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {isOwing
              ? "Amount owed"
              : isCredit
              ? "Credit on account"
              : "All paid up!"}
          </p>
          <div className="mt-3 flex gap-2">
            <Button asChild size="sm">
              <Link href={`/family/${familyId}/payments/new`}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Record Payment
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/family/${familyId}/attendance/new`}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Log Attendance
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick nav cards */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <Link href={`/family/${familyId}/children`}>
          <Card className="transition-colors hover:bg-accent h-full">
            <CardHeader className="pb-2">
              <Users className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-sm">Children</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{childList.length}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/family/${familyId}/attendance`}>
          <Card className="transition-colors hover:bg-accent h-full">
            <CardHeader className="pb-2">
              <CalendarDays className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-sm">Attendances</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{recentAttendances.length}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/family/${familyId}/payments`}>
          <Card className="transition-colors hover:bg-accent h-full">
            <CardHeader className="pb-2">
              <CreditCard className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-sm">Payments</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{recentPayments.length}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/family/${familyId}/ledger`}>
          <Card className="transition-colors hover:bg-accent h-full">
            <CardHeader className="pb-2">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-sm">Ledger</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">View all transactions</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent attendance */}
      {recentAttendances.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Recent Attendances</CardTitle>
              <Link
                href={`/family/${familyId}/attendance`}
                className="flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
              >
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentAttendances.slice(0, 3).map(({ attendance, child }) => (
              <div
                key={attendance.id}
                className="flex items-center justify-between text-sm"
              >
                <span>
                  {child.firstName} — {attendance.attendanceDate}
                </span>
                <span className="text-destructive font-medium">
                  -{formatCents(attendance.costCents)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent payments */}
      {recentPayments.length > 0 && (
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Recent Payments</CardTitle>
              <Link
                href={`/family/${familyId}/payments`}
                className="flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground"
              >
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentPayments.slice(0, 3).map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between text-sm"
              >
                <span>{payment.paidAt}</span>
                <span className="text-green-600 font-medium">
                  +{formatCents(payment.amountCents)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Manage family link */}
      <div className="mt-4 text-center">
        <Link
          href={`/family/${familyId}/invite`}
          className="text-sm text-muted-foreground underline-offset-2 hover:underline"
        >
          Invite a partner
        </Link>
      </div>
    </>
  );
}

import Link from "next/link";
import {
  getUserDefaultFamilyId,
  getUserFamilies,
  requireAuth,
} from "@/actions/auth";
import {
  getDashboardSummary,
  getPendingScheduleOccurrences,
  recordDashboardPayment,
  recordScheduledOccurrence,
  removeScheduledOccurrence,
} from "@/actions/schedules";
import { FamilySwitcher } from "@/components/family-switcher";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCents, formatDate } from "@/lib/money";
import { Plus, Users } from "lucide-react";
import Image from "next/image";

interface Props {
  searchParams: Promise<{ familyId?: string }>;
}

export default async function DashboardPage({ searchParams }: Props) {
  const user = await requireAuth();
  const { familyId: requestedFamilyId } = await searchParams;
  const families = await getUserFamilies(user.id);

  if (families.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Card className="text-center">
          <CardHeader>
            <Users className="mx-auto h-10 w-10 text-muted-foreground" />
            <CardTitle className="text-lg">No families yet</CardTitle>
            <CardDescription>
              Create your first family to start tracking school expenses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/family/new">
                <Plus className="mr-1 h-4 w-4" />
                Create a family
              </Link>
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  const defaultFamilyId = await getUserDefaultFamilyId(user.id);
  const availableFamilyIds = new Set(families.map(({ family }) => family.id));
  const selectedFamilyId
    = requestedFamilyId && availableFamilyIds.has(requestedFamilyId)
      ? requestedFamilyId
      : defaultFamilyId && availableFamilyIds.has(defaultFamilyId)
        ? defaultFamilyId
        : families[0].family.id;

  const [{ family, balanceCents }, pendingOccurrences] = await Promise.all([
    getDashboardSummary(selectedFamilyId),
    getPendingScheduleOccurrences(selectedFamilyId),
  ]);

  if (!family) {
    throw new Error("Family not found.");
  }

  const isOwing = balanceCents < 0;
  const isCredit = balanceCents > 0;

  return (
    <>
      <PageHeader title="Dashboard" />

      <FamilySwitcher
        currentFamilyId={selectedFamilyId}
        families={families.map(({ family: userFamily }) => ({
          id: userFamily.id,
          name: userFamily.name,
        }))}
        hrefBase="/dashboard?familyId="
      />

      <div className="mb-6">
        <Link
          href={`/family/${family.id}`}
          className="text-xl font-semibold underline-offset-2 hover:underline"
        >
          {family.name}
        </Link>
        <p className="text-sm text-muted-foreground">
          {selectedFamilyId === defaultFamilyId
            ? "Default family dashboard"
            : "Viewing another family"}
        </p>
      </div>

      <Card
        className={`mb-6 ${
          isOwing
            ? "border-destructive bg-destructive/5"
            : isCredit
              ? "border-green-500 bg-green-50 dark:bg-green-950/20"
              : ""
        }`}
      >
        <CardContent className="py-4">
          <p className="text-xs text-muted-foreground">Current Balance</p>
          <p
            className={`text-3xl font-bold ${isOwing ? "text-destructive" : isCredit ? "text-green-600" : ""}`}
          >
            {isOwing ? `-${formatCents(Math.abs(balanceCents))}` : formatCents(balanceCents)}
          </p>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Record Payment</CardTitle>
          <CardDescription>
            Applies to today for
            {family.name}
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={recordDashboardPayment} className="space-y-3">
            <input type="hidden" name="familyId" value={family.id} />
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <Input
                name="amountDollars"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Amount"
                required
              />
              <Button type="submit">Save</Button>
            </div>
            <Input name="notes" placeholder="Notes (optional)" />
          </form>
        </CardContent>
      </Card>

      <section>
        <div className="mb-2">
          <h2 className="text-base font-semibold">Scheduled Attendance to Record</h2>
          <p className="text-sm text-muted-foreground">
            Unrecorded scheduled days up to today.
          </p>
        </div>

        {pendingOccurrences.length === 0
          ? (
              <Card>
                <CardContent className="py-6 text-sm text-muted-foreground">
                  Nothing pending right now.
                </CardContent>
              </Card>
            )
          : (
              <div className="space-y-3">
                {pendingOccurrences.map(occurrence => (
                  <Card key={`${occurrence.scheduleId}:${occurrence.childId}:${occurrence.occurrenceDate}`}>
                    <CardContent className="py-4">
                      <div className="mb-3">
                        <div
                          className={occurrence.childImageUrl ? "mb-1 flex items-center gap-3" : "mb-1"}
                        >
                          {occurrence.childImageUrl && (
                            <Image
                              src={occurrence.childImageUrl}
                              alt={occurrence.childName}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          )}
                          <p className="font-medium">{occurrence.childName}</p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {occurrence.scheduleName}
                          {" "}
                          •
                          {formatDate(occurrence.occurrenceDate)}
                          {occurrence.timeOfDay ? ` • ${occurrence.timeOfDay}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Charge if attended:
                          {" "}
                          {formatCents(occurrence.defaultCostCents)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <form action={recordScheduledOccurrence}>
                          <input type="hidden" name="familyId" value={family.id} />
                          <input type="hidden" name="scheduleId" value={occurrence.scheduleId} />
                          <input type="hidden" name="childId" value={occurrence.childId} />
                          <input
                            type="hidden"
                            name="occurrenceDate"
                            value={occurrence.occurrenceDate}
                          />
                          <input type="hidden" name="outcome" value="present" />
                          <Button type="submit" size="sm">
                            Attended
                          </Button>
                        </form>
                        <form action={recordScheduledOccurrence}>
                          <input type="hidden" name="familyId" value={family.id} />
                          <input type="hidden" name="scheduleId" value={occurrence.scheduleId} />
                          <input type="hidden" name="childId" value={occurrence.childId} />
                          <input
                            type="hidden"
                            name="occurrenceDate"
                            value={occurrence.occurrenceDate}
                          />
                          <input type="hidden" name="outcome" value="absent" />
                          <Button type="submit" size="sm" variant="outline">
                            Not Attended
                          </Button>
                        </form>
                        <form action={removeScheduledOccurrence}>
                          <input type="hidden" name="familyId" value={family.id} />
                          <input type="hidden" name="scheduleId" value={occurrence.scheduleId} />
                          <input
                            type="hidden"
                            name="occurrenceDate"
                            value={occurrence.occurrenceDate}
                          />
                          <Button type="submit" size="sm" variant="ghost">
                            Remove Date
                          </Button>
                        </form>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
      </section>
    </>
  );
}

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
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FamilySwitcher } from "@/components/family-switcher";
import { formatCents, formatDate } from "@/lib/money";
import { getFullName } from "@/lib/utils";
import { Plus, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Image from "next/image";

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
      <FamilySwitcher
        currentFamilyId={familyId}
        families={allFamilies.map(({ family: userFamily }) => ({
          id: userFamily.id,
          name: userFamily.name,
        }))}
      />

      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{family.name}</h1>
          {!isDefaultFamily && (
            <form action={setDefaultFamily} className="mt-2">
              <input type="hidden" name="familyId" value={familyId} />
              <input type="hidden" name="redirectTo" value={`/family/${familyId}`} />
              <Button type="submit" size="sm" variant="outline">
                Make Default
              </Button>
            </form>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="outline" aria-label="Family actions">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href={`/family/${familyId}/schedules/new`}>Create schedule</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/family/${familyId}/attendance/new`}>Log attendance</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/family/${familyId}/payments/new`}>Record payment</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/family/${familyId}/ledger`}>All transactions</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/family/${familyId}/invite`}>Invite partner</Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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

      <section className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <Link
            href={`/family/${familyId}/children`}
            className="text-base font-semibold hover:underline"
          >
            Children
          </Link>
          <Button asChild size="sm" variant="outline">
            <Link href={`/family/${familyId}/children/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Add Child
            </Link>
          </Button>
        </div>
        {childList.length === 0
          ? (
              <p className="rounded-lg border px-4 py-3 text-sm text-muted-foreground">
                No children added yet.
              </p>
            )
          : (
              <div className="overflow-hidden rounded-lg border">
                {childList.map((child, index) => (
                  <Link
                    key={child.id}
                    href={`/family/${familyId}/children/${child.id}`}
                    className={`block px-4 py-3 ${index < childList.length - 1 ? "border-b" : ""}`}
                  >
                    <div className={child.imageUrl ? "flex items-center gap-3" : ""}>
                      {child.imageUrl && (
                        <img
                          src={child.imageUrl}
                          alt={getFullName(child)}
                          className="h-10 w-10 rounded-full object-cover"
                          width={40}
                          height={40}
                        />
                      )}
                      <div>
                        <p className="text-sm font-medium">
                          {getFullName(child)}
                        </p>
                        {child.dateOfBirth && (
                          <p className="text-xs text-muted-foreground">
                            Born
                            {" "}
                            {formatDate(child.dateOfBirth)}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
      </section>

      <section className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <Link
            href={`/family/${familyId}/attendance`}
            className="text-base font-semibold hover:underline"
          >
            Attendance
          </Link>
          <Button asChild size="sm" variant="outline">
            <Link href={`/family/${familyId}/attendance/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Log
            </Link>
          </Button>
        </div>
        {recentAttendances.length === 0
          ? (
              <p className="rounded-lg border px-4 py-3 text-sm text-muted-foreground">
                No attendances logged yet.
              </p>
            )
          : (
              <div className="overflow-hidden rounded-lg border">
                {recentAttendances.slice(0, 3).map(({ attendance, child }, index, rows) => (
                  <div
                    key={attendance.id}
                    className={`flex items-center justify-between px-4 py-3 text-sm ${index < rows.length - 1 ? "border-b" : ""}`}
                  >
                    <div className={child.imageUrl ? "flex items-center gap-3" : ""}>
                      {child.imageUrl && (
                        <img
                          src={child.imageUrl}
                          alt={getFullName(child)}
                          className="h-9 w-9 rounded-full object-cover"
                          width={36}
                          height={36}
                        />
                      )}
                      <div>
                        <p className="font-medium">{getFullName(child)}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(attendance.attendanceDate)}
                        </p>
                      </div>
                    </div>
                    <span className="font-medium text-destructive">
                      -
                      {formatCents(attendance.costCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <Link
            href={`/family/${familyId}/payments`}
            className="text-base font-semibold hover:underline"
          >
            Payments
          </Link>
          <Button asChild size="sm" variant="outline">
            <Link href={`/family/${familyId}/payments/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Add
            </Link>
          </Button>
        </div>
        {recentPayments.length === 0
          ? (
              <p className="rounded-lg border px-4 py-3 text-sm text-muted-foreground">
                No payments recorded yet.
              </p>
            )
          : (
              <div className="overflow-hidden rounded-lg border">
                {recentPayments.slice(0, 3).map((payment, index, rows) => (
                  <div
                    key={payment.id}
                    className={`flex items-center justify-between px-4 py-3 text-sm ${index < rows.length - 1 ? "border-b" : ""}`}
                  >
                    <p>{formatDate(payment.paidAt)}</p>
                    <span className="font-medium text-green-600">
                      +
                      {formatCents(payment.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
      </section>
    </>
  );
}

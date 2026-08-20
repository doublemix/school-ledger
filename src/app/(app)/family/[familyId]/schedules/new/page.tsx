import Link from "next/link";
import { getFamilyChildren } from "@/actions/family";
import { createSchedule } from "@/actions/schedules";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WEEKDAY_OPTIONS } from "@/lib/schedules";
import { getFullName } from "@/lib/utils";

interface Props {
  params: Promise<{ familyId: string }>;
  searchParams: Promise<{ childId?: string; redirectTo?: string }>;
}

export default async function NewSchedulePage({
  params,
  searchParams,
}: Props) {
  const { familyId } = await params;
  const { childId, redirectTo } = await searchParams;
  const childList = await getFamilyChildren(familyId);

  return (
    <>
      <PageHeader
        title="Create Schedule"
        backHref={redirectTo ?? `/family/${familyId}`}
        backLabel="Back"
      />

      <Card>
        <CardContent className="pt-6">
          {childList.length === 0
            ? (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">
                    Add at least one child before creating a schedule.
                  </p>
                  <Button asChild>
                    <Link href={`/family/${familyId}/children/new`}>Add Child</Link>
                  </Button>
                </div>
              )
            : (
                <form action={createSchedule} className="space-y-5">
                  <input type="hidden" name="familyId" value={familyId} />
                  <input
                    type="hidden"
                    name="redirectTo"
                    value={redirectTo ?? `/family/${familyId}`}
                  />

                  <div className="space-y-1.5">
                    <Label htmlFor="name">Schedule name</Label>
                    <Input id="name" name="name" placeholder="After school class" required />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="startDate">Start date</Label>
                      <Input id="startDate" name="startDate" type="date" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="endDate">End date (optional)</Label>
                      <Input id="endDate" name="endDate" type="date" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="timeOfDay">Time of day (optional)</Label>
                      <Input id="timeOfDay" name="timeOfDay" type="time" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="defaultCostDollars">Default cost ($)</Label>
                      <Input
                        id="defaultCostDollars"
                        name="defaultCostDollars"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Days of week</Label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {WEEKDAY_OPTIONS.map(weekday => (
                        <label
                          key={weekday.value}
                          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            name="weekdayValues"
                            value={weekday.value}
                          />
                          {weekday.label}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Attach to children</Label>
                    <div className="space-y-2">
                      {childList.map(child => (
                        <label
                          key={child.id}
                          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            name="childIds"
                            value={child.id}
                            defaultChecked={child.id === childId}
                          />
                          {getFullName(child)}
                        </label>
                      ))}
                    </div>
                  </div>

                  <Button type="submit" className="w-full">
                    Create Schedule
                  </Button>
                </form>
              )}
        </CardContent>
      </Card>
    </>
  );
}

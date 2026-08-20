import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChild, getFamilyChild, updateChild } from "@/actions/family";
import {
  attachScheduleToChild,
  getChildSchedules,
  getFamilySchedules,
} from "@/actions/schedules";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { formatCents, todayISO } from "@/lib/money";
import { describeSchedule } from "@/lib/schedules";
import { getFullName } from "@/lib/utils";
import { ChildImageEditor } from "../child-image-editor";

interface Props {
  params: Promise<{ familyId: string; childId: string }>;
}

export default async function ChildPage({ params }: Props) {
  const { familyId, childId } = await params;
  const [child, familySchedules, attachedScheduleIds] = await Promise.all([
    getFamilyChild(familyId, childId),
    getFamilySchedules(familyId),
    getChildSchedules(familyId, childId),
  ]);

  if (!child) {
    notFound();
  }

  const attachedSchedules = familySchedules.filter(schedule =>
    attachedScheduleIds.includes(schedule.id),
  );
  const today = todayISO();
  const attachableSchedules = familySchedules.filter(
    schedule =>
      !attachedScheduleIds.includes(schedule.id)
      && (!schedule.endDate || schedule.endDate >= today),
  );

  return (
    <>
      <PageHeader
        title={getFullName(child)}
        backHref={`/family/${familyId}/children`}
        backLabel="Children"
      />

      <Card className="mb-4">
        <CardContent className="pt-6">
          <form action={updateChild} className="space-y-4">
            <input type="hidden" name="familyId" value={familyId} />
            <input type="hidden" name="childId" value={childId} />

            <ChildImageEditor
              currentImageUrl={child.imageUrl ?? null}
              childId={childId}
              familyId={familyId}
              fallbackLabel={getFullName(child)}
            />

            <div className="space-y-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                name="firstName"
                required
                defaultValue={child.firstName}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name (optional)</Label>
              <Input
                id="lastName"
                name="lastName"
                defaultValue={child.lastName ?? ""}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dateOfBirth">Date of birth (optional)</Label>
              <Input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                defaultValue={child.dateOfBirth ?? ""}
              />
            </div>

            <Button type="submit" className="w-full">
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">Schedules</CardTitle>
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/family/${familyId}/schedules/new?childId=${childId}&redirectTo=/family/${familyId}/children/${childId}`}
              >
                Create New Schedule
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {attachedSchedules.length === 0
            ? (
                <p className="text-sm text-muted-foreground">
                  No schedules attached yet.
                </p>
              )
            : (
                <div className="overflow-hidden rounded-lg border">
                  {attachedSchedules.map((schedule, index) => (
                    <div
                      key={schedule.id}
                      className={`px-4 py-3 text-sm ${index < attachedSchedules.length - 1 ? "border-b" : ""}`}
                    >
                      <Link
                        href={`/family/${familyId}/schedules/${schedule.id}`}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {schedule.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {describeSchedule(schedule)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Default cost:
                        {" "}
                        {formatCents(schedule.defaultCostCents)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

          {attachableSchedules.length > 0 && (
            <form action={attachScheduleToChild} className="space-y-2">
              <input type="hidden" name="familyId" value={familyId} />
              <input type="hidden" name="childId" value={childId} />
              <Label htmlFor="scheduleId">Attach active schedule</Label>
              <div className="flex gap-2">
                <select
                  id="scheduleId"
                  name="scheduleId"
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select a schedule</option>
                  {attachableSchedules.map(schedule => (
                    <option key={schedule.id} value={schedule.id}>
                      {schedule.name}
                      {" "}
                      —
                      {describeSchedule(schedule)}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="outline">
                  Attach
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <form action={deleteChild.bind(null, childId, familyId)}>
        <Button type="submit" variant="destructive" className="w-full">
          Delete Child
        </Button>
      </form>
    </>
  );
}

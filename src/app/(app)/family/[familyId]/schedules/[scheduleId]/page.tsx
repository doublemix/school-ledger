import { notFound } from "next/navigation";
import {
  addScheduleException,
  endSchedule,
  getFamilySchedule,
} from "@/actions/schedules";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCents } from "@/lib/money";
import { describeSchedule } from "@/lib/schedules";
import { getFullName } from "@/lib/utils";

interface Props {
  params: Promise<{ familyId: string; scheduleId: string }>;
}

export default async function SchedulePage({ params }: Props) {
  const { familyId, scheduleId } = await params;
  const schedule = await getFamilySchedule(familyId, scheduleId);

  if (!schedule) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={schedule.name}
        backHref={`/family/${familyId}`}
        backLabel="Family"
      />

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base">Schedule Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>{describeSchedule(schedule)}</p>
          <p className="text-muted-foreground">
            Default cost:
            {" "}
            {formatCents(schedule.defaultCostCents)}
          </p>
          <p className="text-muted-foreground">
            Children:
            {" "}
            {schedule.children.map(child => getFullName(child)).join(", ")}
          </p>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base">End Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={endSchedule} className="space-y-3">
            <input type="hidden" name="familyId" value={familyId} />
            <input type="hidden" name="scheduleId" value={scheduleId} />
            <div className="space-y-1.5">
              <Label htmlFor="endDate">End date</Label>
              <Input
                id="endDate"
                name="endDate"
                type="date"
                defaultValue={schedule.endDate ?? ""}
                required
              />
            </div>
            <Button type="submit" variant="outline">
              Save End Date
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base">Add Exception</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={addScheduleException} className="space-y-3">
            <input type="hidden" name="familyId" value={familyId} />
            <input type="hidden" name="scheduleId" value={scheduleId} />
            <div className="space-y-1.5">
              <Label htmlFor="type">Exception type</Label>
              <select
                id="type"
                name="type"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                defaultValue="remove"
              >
                <option value="remove">Cancel scheduled day</option>
                <option value="add">Add extra day</option>
                <option value="move">Move day</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="effectiveDate">Effective date</Label>
              <Input id="effectiveDate" name="effectiveDate" type="date" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="originalDate">Original date (for moved day)</Label>
              <Input id="originalDate" name="originalDate" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Input id="notes" name="notes" />
            </div>
            <Button type="submit">Add Exception</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Exceptions</CardTitle>
        </CardHeader>
        <CardContent>
          {schedule.exceptions.length === 0
            ? (
                <p className="text-sm text-muted-foreground">No exceptions yet.</p>
              )
            : (
                <div className="overflow-hidden rounded-lg border">
                  {schedule.exceptions.map((exception, index) => (
                    <div
                      key={exception.id}
                      className={`px-4 py-3 text-sm ${index < schedule.exceptions.length - 1 ? "border-b" : ""}`}
                    >
                      <p className="font-medium">
                        {exception.type}
                        {" "}
                        •
                        {exception.effectiveDate}
                      </p>
                      {exception.originalDate && (
                        <p className="text-xs text-muted-foreground">
                          From
                          {" "}
                          {exception.originalDate}
                        </p>
                      )}
                      {exception.notes && (
                        <p className="text-xs text-muted-foreground">{exception.notes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
        </CardContent>
      </Card>
    </>
  );
}

"use client";

import { useActionState } from "react";
import { useParams } from "next/navigation";
import { addAttendance } from "@/actions/family";
import { getFamilyChildren } from "@/actions/family";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayISO } from "@/lib/money";
import { getFullName } from "@/lib/utils";
import { useEffect, useState } from "react";

type Child = { id: string; firstName: string; lastName: string | null };

export default function NewAttendancePage() {
  const params = useParams<{ familyId: string }>();
  const familyId = params.familyId;
  const today = todayISO();
  const [state, action] = useActionState(addAttendance, undefined);
  const [childList, setChildList] = useState<Child[]>([]);

  useEffect(() => {
    getFamilyChildren(familyId).then(setChildList);
  }, [familyId]);

  return (
    <>
      <PageHeader
        title="Log Attendance"
        backHref={`/family/${familyId}/attendance`}
        backLabel="Attendance"
      />
      <Card>
        <CardContent className="pt-6">
          {childList.length === 0
            ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  You need to
                  {" "}
                  <a
                    href={`/family/${familyId}/children/new`}
                    className="underline"
                  >
                    add a child
                  </a>
                  {" "}
                  before logging attendance.
                </p>
              )
            : (
                <form action={action} className="space-y-4">
                  <input type="hidden" name="familyId" value={familyId} />
                  {state?.error && (
                    <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      {state.error}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="childId">Child</Label>
                    <Select name="childId" required>
                      <SelectTrigger id="childId">
                        <SelectValue placeholder="Select a child" />
                      </SelectTrigger>
                      <SelectContent>
                        {childList.map(child => (
                          <SelectItem key={child.id} value={child.id}>
                            {getFullName(child)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="attendanceDate">Date</Label>
                    <Input
                      id="attendanceDate"
                      name="attendanceDate"
                      type="date"
                      defaultValue={today}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="costDollars">Cost ($)</Label>
                    <Input
                      id="costDollars"
                      name="costDollars"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Textarea id="notes" name="notes" rows={2} />
                  </div>

                  <SubmitButton label="Log Attendance" className="w-full" />
                </form>
              )}
        </CardContent>
      </Card>
    </>
  );
}

import Link from "next/link";
import { getFamilyAttendances } from "@/actions/family";
import { deleteAttendance } from "@/actions/family";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { formatCents, formatDate } from "@/lib/money";
import { getFullName } from "@/lib/utils";
import { Plus, Trash2, CalendarX } from "lucide-react";
import Image from "next/image";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default async function AttendancePage({ params }: Props) {
  const { familyId } = await params;
  const attendanceList = await getFamilyAttendances(familyId);

  return (
    <>
      <PageHeader
        title="Attendance"
        backHref={`/family/${familyId}`}
        backLabel="Family"
        action={(
          <Button asChild size="sm">
            <Link href={`/family/${familyId}/attendance/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Log Attendance
            </Link>
          </Button>
        )}
      />

      {attendanceList.length === 0
        ? (
            <Card className="text-center">
              <CardHeader>
                <CalendarX className="mx-auto h-10 w-10 text-muted-foreground" />
                <CardTitle className="text-lg">No attendance records yet</CardTitle>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href={`/family/${familyId}/attendance/new`}>
                    <Plus className="mr-1 h-4 w-4" />
                    Log first attendance
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        : (
            <div className="space-y-3">
              {attendanceList.map(({ attendance, child }) => (
                <Card key={attendance.id}>
                  <CardHeader className="pb-1">
                    <div className="flex items-start justify-between">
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
                          <CardTitle className="text-sm font-medium">
                            {getFullName(child)}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(attendance.attendanceDate)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-destructive font-semibold">
                          -
                          {formatCents(attendance.costCents)}
                        </span>
                        <form
                          action={deleteAttendance.bind(
                            null,
                            attendance.id,
                            familyId,
                          )}
                        >
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </form>
                      </div>
                    </div>
                  </CardHeader>
                  {attendance.notes && (
                    <CardContent className="pt-0 text-xs text-muted-foreground">
                      {attendance.notes}
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
    </>
  );
}

import Link from "next/link";
import { getFamilyChildren } from "@/actions/family";
import { deleteChild } from "@/actions/family";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Plus, Trash2, Baby } from "lucide-react";
import { formatDate } from "@/lib/money";
import { getFullName } from "@/lib/utils";
import Image from "next/image";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default async function ChildrenPage({ params }: Props) {
  const { familyId } = await params;
  const childList = await getFamilyChildren(familyId);

  return (
    <>
      <PageHeader
        title="Children"
        backHref={`/family/${familyId}`}
        backLabel="Family"
        action={(
          <Button asChild size="sm">
            <Link href={`/family/${familyId}/children/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Add Child
            </Link>
          </Button>
        )}
      />

      {childList.length === 0
        ? (
            <Card className="text-center">
              <CardHeader>
                <Baby className="mx-auto h-10 w-10 text-muted-foreground" />
                <CardTitle className="text-lg">No children added yet</CardTitle>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href={`/family/${familyId}/children/new`}>
                    <Plus className="mr-1 h-4 w-4" />
                    Add a child
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        : (
            <div className="overflow-hidden rounded-lg border">
              {childList.map((child, index) => (
                <div
                  key={child.id}
                  className={`flex items-center justify-between px-4 py-3 ${index < childList.length - 1 ? "border-b" : ""}`}
                >
                  <Link
                    href={`/family/${familyId}/children/${child.id}`}
                    className={`min-w-0 flex-1 ${child.imageUrl ? "flex items-center gap-3" : ""}`}
                  >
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
                  </Link>
                  <form action={deleteChild.bind(null, child.id, familyId)}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          )}
    </>
  );
}

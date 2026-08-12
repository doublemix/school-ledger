import { deleteChild, getFamilyChild, updateChild } from "@/actions/family";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { notFound } from "next/navigation";

interface Props {
  params: Promise<{ familyId: string; childId: string }>;
}

export default async function ChildPage({ params }: Props) {
  const { familyId, childId } = await params;
  const child = await getFamilyChild(familyId, childId);

  if (!child) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={`${child.firstName} ${child.lastName}`}
        backHref={`/family/${familyId}/children`}
        backLabel="Children"
      />

      <Card className="mb-4">
        <CardContent className="pt-6">
          <form action={updateChild} className="space-y-4">
            <input type="hidden" name="familyId" value={familyId} />
            <input type="hidden" name="childId" value={childId} />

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
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                name="lastName"
                required
                defaultValue={child.lastName}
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

      <form action={deleteChild.bind(null, childId, familyId)}>
        <Button type="submit" variant="destructive" className="w-full">
          Delete Child
        </Button>
      </form>
    </>
  );
}

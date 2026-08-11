import Link from "next/link";
import {
  requireAuth,
  getUserFamilies,
  getUserDefaultFamilyId,
} from "@/actions/auth";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Plus, Users } from "lucide-react";

export default async function DashboardPage() {
  const user = await requireAuth();
  const families = await getUserFamilies(user.id);

  if (families.length > 0) {
    const defaultFamilyId = await getUserDefaultFamilyId(user.id);
    const fallbackFamilyId = families[0].family.id;
    redirect(`/family/${defaultFamilyId ?? fallbackFamilyId}`);
  }

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name?.split(" ")[0] ?? "there"}!`}
      />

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

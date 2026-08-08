import Link from "next/link";
import { requireAuth, getUserFamilies } from "@/actions/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { Plus, Users } from "lucide-react";

export default async function DashboardPage() {
  const user = await requireAuth();
  const families = await getUserFamilies(user.id);

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name?.split(" ")[0] ?? "there"}!`}
        action={
          <Button asChild size="sm">
            <Link href="/family/new">
              <Plus className="mr-1 h-4 w-4" />
              New Family
            </Link>
          </Button>
        }
      />

      {families.length === 0 ? (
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
      ) : (
        <div className="space-y-3">
          {families.map(({ family, role }) => (
            <Link key={family.id} href={`/family/${family.id}`}>
              <Card className="transition-colors hover:bg-accent">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{family.name}</CardTitle>
                    {role === "owner" && (
                      <Badge variant="secondary" className="text-xs">
                        Owner
                      </Badge>
                    )}
                  </div>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

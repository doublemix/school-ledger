import Link from "next/link";
import {
  deleteFamily,
  getUserDefaultFamilyId,
  getUserFamilies,
  requireAuth,
  setDefaultFamily,
  updateProfileImage,
} from "@/actions/auth";
import { PageHeader } from "@/components/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Plus } from "lucide-react";

export default async function AccountPage() {
  const user = await requireAuth();
  const [families, defaultFamilyId] = await Promise.all([
    getUserFamilies(user.id),
    getUserDefaultFamilyId(user.id),
  ]);

  const initials = user.name
    ? user.name
        .split(" ")
        .map((value) => value[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  return (
    <>
      <PageHeader title="Account" backHref="/dashboard" backLabel="Dashboard" />

      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateProfileImage} className="space-y-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-12 w-12">
                {user.image && <AvatarImage src={user.image} />}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <p className="text-sm text-muted-foreground">
                Profile picture shown in the top-right menu.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="imageUrl">Profile photo URL (optional)</Label>
              <Input
                id="imageUrl"
                name="imageUrl"
                type="url"
                placeholder="https://..."
                defaultValue={user.image ?? ""}
              />
              <p className="text-xs text-muted-foreground">
                Use any hosted image URL. You can leave this blank to remove it.
              </p>
            </div>
            <Button type="submit" size="sm" variant="outline">
              Save Profile Image
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Family Management</CardTitle>
              <CardDescription>
                Manage families, choose default, and remove families.
              </CardDescription>
            </div>
            <Button asChild size="sm">
              <Link href="/family/new">
                <Plus className="mr-1 h-4 w-4" />
                New Family
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {families.length === 0 ? (
            <p className="text-sm text-muted-foreground">No families yet.</p>
          ) : (
            families.map(({ family, role }) => {
              const isDefault = defaultFamilyId === family.id;
              const canDelete = role === "owner";

              return (
                <div
                  key={family.id}
                  className="rounded-md border p-3 text-sm"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Link
                      href={`/family/${family.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {family.name}
                    </Link>
                    <div className="flex items-center gap-1">
                      {isDefault && <Badge>Default</Badge>}
                      <Badge variant="secondary">{role}</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isDefault && (
                      <form action={setDefaultFamily}>
                        <input type="hidden" name="familyId" value={family.id} />
                        <input type="hidden" name="redirectTo" value="/account" />
                        <Button type="submit" size="sm" variant="outline">
                          Set as Default
                        </Button>
                      </form>
                    )}
                    {canDelete && (
                      <form action={deleteFamily}>
                        <input type="hidden" name="familyId" value={family.id} />
                        <Button type="submit" size="sm" variant="destructive">
                          Delete Family
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </>
  );
}

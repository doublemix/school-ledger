import { acceptInvitation } from "@/actions/invitations";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { BookOpen } from "lucide-react";

interface Props {
  params: Promise<{ token: string }>;
}

export default async function AcceptInvitePage({ params }: Props) {
  const { token } = await params;
  const session = await auth();

  if (!session?.user) {
    redirect(`/login?callbackUrl=/invite/${token}`);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Link href="/dashboard" className="mb-8 flex items-center gap-2 text-xl font-bold">
        <BookOpen className="h-6 w-6 text-primary" />
        School Ledger
      </Link>
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle>Family Invitation</CardTitle>
            <CardDescription>
              You&apos;ve been invited to join a family on School Ledger.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              action={async () => {
                "use server";
                await acceptInvitation(token);
              }}
            >
              <Button type="submit" className="w-full">
                Accept Invitation
              </Button>
            </form>
            <Button variant="ghost" className="w-full" asChild>
              <Link href="/dashboard">Decline</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

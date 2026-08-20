"use client";

import { useState } from "react";
import { createInvitation } from "@/actions/invitations";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default function InvitePage({ params }: Props) {
  // Note: this is a client component, so we use useEffect/state for params
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Resolve params on mount
  if (!familyId) {
    params.then(p => setFamilyId(p.familyId));
    return null;
  }

  async function handleSubmit(formData: FormData) {
    setError(null);
    const result = await createInvitation(formData);
    if (result?.error) {
      setError(result.error);
    } else if (result?.token) {
      const url = `${window.location.origin}/invite/${result.token}`;
      setInviteLink(url);
    }
  }

  async function copyLink() {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <PageHeader
        title="Invite a Partner"
        backHref={`/family/${familyId}`}
        backLabel="Family"
      />

      <Card>
        <CardContent className="pt-6">
          {inviteLink
            ? (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Share this link with your partner. It expires in 7 days.
                  </p>
                  <div className="flex gap-2">
                    <Input value={inviteLink} readOnly className="text-xs" />
                    <Button variant="outline" size="icon" onClick={copyLink}>
                      {copied
                        ? (
                            <Check className="h-4 w-4 text-green-600" />
                          )
                        : (
                            <Copy className="h-4 w-4" />
                          )}
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setInviteLink(null)}
                  >
                    Send another invitation
                  </Button>
                </div>
              )
            : (
                <form action={handleSubmit} className="space-y-4">
                  <input type="hidden" name="familyId" value={familyId} />
                  {error && (
                    <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      {error}
                    </p>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Partner&apos;s email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="partner@example.com"
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      They will need an account (or can create one) to accept the
                      invitation.
                    </p>
                  </div>
                  <SubmitButton label="Generate Invite Link" className="w-full" />
                </form>
              )}
        </CardContent>
      </Card>
    </>
  );
}

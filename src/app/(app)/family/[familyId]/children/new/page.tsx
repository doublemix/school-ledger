"use client";

import { useActionState } from "react";
import { useParams } from "next/navigation";
import { addChild } from "@/actions/family";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ImagePickerPopover } from "@/components/image-picker-popover";

export default function NewChildPage() {
  const params = useParams<{ familyId: string }>();
  const familyId = params.familyId;
  const [state, action] = useActionState(addChild, undefined);

  return (
    <>
      <PageHeader
        title="Add a Child"
        backHref={`/family/${familyId}/children`}
        backLabel="Children"
      />
      <Card>
        <CardContent className="pt-6">
          <form action={action} className="space-y-4">
            <input type="hidden" name="familyId" value={familyId} />
            {state?.error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {state.error}
              </p>
            )}

            <ImagePickerPopover
              currentImageUrl={null}
              fallbackLabel="Child"
              entityLabel="Child image"
            />

            <div className="space-y-1.5">
              <Label htmlFor="firstName">First name</Label>
              <Input id="firstName" name="firstName" required />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input id="lastName" name="lastName" required />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dateOfBirth">Date of birth (optional)</Label>
              <Input id="dateOfBirth" name="dateOfBirth" type="date" />
            </div>

            <SubmitButton label="Add Child" className="w-full" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}

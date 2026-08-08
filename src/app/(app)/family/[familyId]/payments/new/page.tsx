"use client";

import { useActionState } from "react";
import { useParams } from "next/navigation";
import { addPayment } from "@/actions/family";
import { PageHeader } from "@/components/page-header";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { todayISO } from "@/lib/money";

export default function NewPaymentPage() {
  const params = useParams<{ familyId: string }>();
  const familyId = params.familyId;
  const today = todayISO();
  const [state, action] = useActionState(addPayment, undefined);

  return (
    <>
      <PageHeader
        title="Record Payment"
        backHref={`/family/${familyId}/payments`}
        backLabel="Payments"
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

            <div className="space-y-1.5">
              <Label htmlFor="amountDollars">Amount ($)</Label>
              <Input
                id="amountDollars"
                name="amountDollars"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="paidAt">Date paid</Label>
              <Input
                id="paidAt"
                name="paidAt"
                type="date"
                defaultValue={today}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea id="notes" name="notes" rows={2} />
            </div>

            <SubmitButton label="Record Payment" className="w-full" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}

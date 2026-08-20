import Link from "next/link";
import { getFamilyPayments } from "@/actions/family";
import { deletePayment } from "@/actions/family";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { formatCents, formatDate } from "@/lib/money";
import { Plus, Trash2, CreditCard } from "lucide-react";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default async function PaymentsPage({ params }: Props) {
  const { familyId } = await params;
  const paymentList = await getFamilyPayments(familyId);

  return (
    <>
      <PageHeader
        title="Payments"
        backHref={`/family/${familyId}`}
        backLabel="Family"
        action={(
          <Button asChild size="sm">
            <Link href={`/family/${familyId}/payments/new`}>
              <Plus className="mr-1 h-4 w-4" />
              Record Payment
            </Link>
          </Button>
        )}
      />

      {paymentList.length === 0
        ? (
            <Card className="text-center">
              <CardHeader>
                <CreditCard className="mx-auto h-10 w-10 text-muted-foreground" />
                <CardTitle className="text-lg">No payments recorded yet</CardTitle>
              </CardHeader>
              <CardContent>
                <Button asChild>
                  <Link href={`/family/${familyId}/payments/new`}>
                    <Plus className="mr-1 h-4 w-4" />
                    Record a payment
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        : (
            <div className="space-y-3">
              {paymentList.map(payment => (
                <Card key={payment.id}>
                  <CardHeader className="pb-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-sm font-medium">
                          Payment
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(payment.paidAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-green-600 font-semibold">
                          +
                          {formatCents(payment.amountCents)}
                        </span>
                        <form
                          action={deletePayment.bind(null, payment.id, familyId)}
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
                  {payment.notes && (
                    <CardContent className="pt-0 text-xs text-muted-foreground">
                      {payment.notes}
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
    </>
  );
}

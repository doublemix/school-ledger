import { getFamilyTransactions, getFamilyWithBalance } from "@/actions/family";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { formatCents } from "@/lib/money";

interface Props {
  params: Promise<{ familyId: string }>;
}

export default async function LedgerPage({ params }: Props) {
  const { familyId } = await params;
  const [data, txns] = await Promise.all([
    getFamilyWithBalance(familyId),
    getFamilyTransactions(familyId),
  ]);

  if (!data) notFound();

  const { balanceCents } = data;
  const isOwing = balanceCents < 0;
  const isCredit = balanceCents > 0;

  return (
    <>
      <PageHeader
        title="Ledger"
        backHref={`/family/${familyId}`}
        backLabel="Family"
      />

      {/* Running balance */}
      <Card className="mb-6">
        <CardHeader className="pb-1">
          <CardTitle className="text-sm text-muted-foreground font-normal">
            Account Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p
            className={`text-3xl font-bold ${
              isOwing
                ? "text-destructive"
                : isCredit
                  ? "text-green-600"
                  : ""
            }`}
          >
            {isOwing
              ? `-${formatCents(Math.abs(balanceCents))}`
              : formatCents(balanceCents)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {txns.length}
            {" "}
            transaction
            {txns.length !== 1 ? "s" : ""}
          </p>
        </CardContent>
      </Card>

      {/* Transaction list */}
      {txns.length === 0
        ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              No transactions yet.
            </p>
          )
        : (
            <div className="space-y-2">
              {txns.map(txn => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between rounded-lg border bg-card px-4 py-3"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {txn.description ?? (txn.type === "credit" ? "Payment" : "Charge")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {txn.transactedAt.toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-3">
                    <Badge
                      variant={txn.type === "credit" ? "default" : "destructive"}
                      className="text-xs"
                    >
                      {txn.type}
                    </Badge>
                    <span
                      className={`font-semibold tabular-nums ${
                        txn.type === "credit"
                          ? "text-green-600"
                          : "text-destructive"
                      }`}
                    >
                      {txn.type === "credit" ? "+" : ""}
                      {formatCents(txn.amountCents)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
    </>
  );
}

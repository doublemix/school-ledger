"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createFamily } from "@/actions/auth";

export default function NewFamilyPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const result = await createFamily(formData);
    setLoading(false);
    if (result?.error) setError(result.error);
    // On success, createFamily redirects server-side
  }

  return (
    <>
      <PageHeader title="Create a Family" backHref="/dashboard" backLabel="Dashboard" />
      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="name">Family name</Label>
              <Input
                id="name"
                name="name"
                placeholder="e.g. The Smith Family"
                required
              />
              <p className="text-xs text-muted-foreground">
                This name will appear throughout the app.
              </p>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating…" : "Create Family"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

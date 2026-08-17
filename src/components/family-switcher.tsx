"use client";

import { useRouter } from "next/navigation";

interface FamilyOption {
  id: string;
  name: string;
}

interface FamilySwitcherProps {
  families: FamilyOption[];
  currentFamilyId: string;
  hrefBase?: string;
}

export function FamilySwitcher({
  families,
  currentFamilyId,
  hrefBase = "/family/",
}: FamilySwitcherProps) {
  const router = useRouter();

  if (families.length <= 1) {
    return null;
  }

  return (
    <div className="mb-4">
      <label
        htmlFor="family-switcher"
        className="mb-1 block text-xs text-muted-foreground"
      >
        Family
      </label>
      <select
        id="family-switcher"
        className="w-full rounded-md border bg-background px-3 py-2 text-sm"
        defaultValue={currentFamilyId}
        onChange={(event) => router.push(`${hrefBase}${event.target.value}`)}
      >
        {families.map((family) => (
          <option key={family.id} value={family.id}>
            {family.name}
          </option>
        ))}
      </select>
    </div>
  );
}

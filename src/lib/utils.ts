import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getFullName({
  firstName,
  lastName,
}: {
  firstName: string;
  lastName?: string | null;
}) {
  return lastName ? `${firstName} ${lastName}` : firstName;
}

export function getKebabName({
  firstName,
  lastName,
}: {
  firstName: string;
  lastName?: string | null;
}) {
  return lastName
    ? `${firstName.toLowerCase()}-${lastName.toLowerCase()}`
    : firstName.toLowerCase();
}

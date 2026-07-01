// Role-based access control. Every tool handler receives a ToolContext whose
// `user` is resolved by the dispatcher. We fail closed: if the user is not
// found, the request is denied before the handler runs.
import type { Role, User } from "../types.js";
import type { MemoryStore } from "../store/memoryStore.js";

export class PermissionError extends Error {
  readonly code = "PERMISSION_DENIED";
  constructor(message: string) {
    super(message);
    this.name = "PermissionError";
  }
}

export function lookupUser(store: MemoryStore, userId: string): User | undefined {
  return store.users.get(userId);
}

export function requireUser(store: MemoryStore, userId: string | undefined): User {
  if (!userId || typeof userId !== "string") {
    throw new PermissionError("Tool call missing required `userId`.");
  }
  const user = lookupUser(store, userId);
  if (!user) {
    throw new PermissionError(`Unknown user: ${userId}`);
  }
  return user;
}

export function requireRole(user: User, allowed: Role[]): void {
  if (!allowed.includes(user.role)) {
    throw new PermissionError(
      `Role "${user.role}" is not permitted (need one of: ${allowed.join(", ")}).`
    );
  }
}

// "Any clinical" is the common case for read-only tools.
export const ANY_CLINICAL: Role[] = [
  "clinician",
  "nurse",
  "receptionist",
  "pharmacist",
  "admin"
];

export const WRITE_ACCESS: Role[] = ["clinician", "admin"];
export const PHARMACY_ACCESS: Role[] = ["clinician", "pharmacist", "admin"];

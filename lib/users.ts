import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { sql } from "drizzle-orm";

import { db, users } from "@/db";

export async function syncCurrentUser() {
  const clerkUser = await currentUser();

  if (!clerkUser) {
    return null;
  }

  const email =
    clerkUser.primaryEmailAddress?.emailAddress ??
    clerkUser.emailAddresses.at(0)?.emailAddress;

  if (!email) {
    throw new Error("Cannot sync Clerk user without an email address.");
  }

  const fallbackName = [clerkUser.firstName, clerkUser.lastName]
    .filter(Boolean)
    .join(" ");
  const name = clerkUser.fullName ?? (fallbackName || null);

  const [user] = await db
    .insert(users)
    .values({
      clerkId: clerkUser.id,
      name,
      email,
      imageUrl: clerkUser.imageUrl,
    })
    .onConflictDoUpdate({
      target: users.clerkId,
      set: {
        name,
        email,
        imageUrl: clerkUser.imageUrl,
        updatedAt: sql`now()`,
      },
    })
    .returning();

  return user;
}

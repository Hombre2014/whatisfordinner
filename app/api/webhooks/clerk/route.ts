import { verifyWebhook } from '@clerk/nextjs/webhooks';
import type { NextRequest } from 'next/server';
import {
  parseDeletedUserId,
  parseWebhookUser,
  toUserValues,
} from '@/lib/users/clerk-user';
import { deleteUserByClerkId, upsertUser } from '@/lib/users/user-store';

/**
 * Receives Clerk user events and keeps the `users` table in sync.
 *
 * There is no user session here, so the Svix signature is verified first
 * (`verifyWebhook` reads the raw body and `CLERK_WEBHOOK_SIGNING_SECRET`).
 * Clerk retries any non-2xx response, so every write is idempotent.
 */
export async function POST(req: NextRequest) {
  let event;
  try {
    event = await verifyWebhook(req);
  } catch {
    // Never log the request: it carries personal data.
    return new Response('Invalid signature', { status: 400 });
  }

  switch (event.type) {
    case 'user.created':
    case 'user.updated': {
      const user = parseWebhookUser(event.data);
      if (!user) return new Response('Invalid payload', { status: 400 });
      const saved = await upsertUser(toUserValues(user));
      // A deleted user is not brought back by a late event; acknowledge it so
      // Clerk stops retrying.
      return new Response(saved ? 'User saved' : 'Ignored: user deleted', {
        status: 200,
      });
    }
    case 'user.deleted': {
      const id = parseDeletedUserId(event.data);
      if (!id) return new Response('Invalid payload', { status: 400 });
      await deleteUserByClerkId(id);
      return new Response('User deleted', { status: 200 });
    }
    default:
      // Other event types are not subscribed to; acknowledge so Clerk stops.
      return new Response('Ignored', { status: 200 });
  }
}

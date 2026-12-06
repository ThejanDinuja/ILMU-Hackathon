// Error responses for every route (PROJECT_BRIEF_v3, Section 5.6):
// { error: string } with 400 bad input, 404 not found, 500 server error.
// Owner: Harneil. Uses the standard Response API, so it works in any route handler.

import type { ApiError } from "@/shared/types";

export const ITEM_NOT_ACTIVE = "Item is not active";

export function jsonError(message: string, status: 400 | 404 | 500): Response {
  const body: ApiError = { error: message };
  return Response.json(body, { status });
}

export const badRequest = (message: string) => jsonError(message, 400);
export const notFound = (message = "Item not found") => jsonError(message, 404);
export const serverError = (message = "Something went wrong") => jsonError(message, 500);

/** Reads a JSON body. Returns undefined if the body is missing or isn't valid JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

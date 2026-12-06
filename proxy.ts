import { NextResponse, type NextRequest } from "next/server";
import { auth0 } from "./lib/auth0";

export async function proxy(request: NextRequest) {
  if (!process.env.AUTH0_DOMAIN) {
    return NextResponse.next();
  }
  return await auth0.middleware(request);
}
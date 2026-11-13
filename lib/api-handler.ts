import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { ApiError } from "./utils/ApiError";
import type { AuthUser, RouteContext } from "@/types";

export function withAuth<
  TParams extends Record<string, string> = Record<string, never>,
>(
  handler: (
    req: Request,
    user: AuthUser,
    context: RouteContext<TParams>
  ) => Promise<NextResponse>
) {
  return async (req: Request, context: RouteContext<TParams>) => {
    try {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
      }
      const user: AuthUser = {
        userId: session.user.id,
        id: session.user.id,
        orgId: session.user.orgId ?? undefined,
        orgRole: session.user.orgRole ?? undefined,
      };
      return await handler(req, user, context);
    } catch (error: unknown) {
      console.error(error);
      if (error instanceof ApiError) {
        return NextResponse.json(
          { success: false, message: error.message },
          { status: error.statusCode }
        );
      }
      return NextResponse.json(
        { success: false, message: "Internal Server Error" },
        { status: 500 }
      );
    }
  };
}

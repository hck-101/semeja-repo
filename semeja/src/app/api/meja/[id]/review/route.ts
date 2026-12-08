import { ReviewBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { ambilReviewMeja, simpanReviewMeja } from "@/lib/review-meja";

type Konteks = RouteContext<"/api/meja/[id]/review">;

export const GET = handle(async (req: Request, { params }: Konteks) => {
  const user = await requireUser(req);
  const { id } = await params;
  return ok(await ambilReviewMeja(id, user.id));
});

export const PATCH = handle(async (req: Request, { params }: Konteks) => {
  const user = await requireUser(req);
  const { id } = await params;
  const body = await parseBody(req, ReviewBody);
  return ok(await simpanReviewMeja(id, user.id, body));
});

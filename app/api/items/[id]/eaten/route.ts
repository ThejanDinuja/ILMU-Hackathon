// POST /api/items/:id/eaten. Owner: Harneil.
import { resolveItem } from "@/lib/outcome";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return resolveItem(id, "eaten");
}

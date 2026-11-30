import { storageStatus } from "../../../lib/season-storage";

export async function GET() {
  return Response.json({ storage: await storageStatus() });
}

import { playerCookie } from "../../../lib/auth";
import { playerName } from "../../../lib/store";

export async function GET() {
  const id = await playerCookie();
  return Response.json({ name: id ? await playerName(id) : null });
}

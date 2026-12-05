import { renderIcon } from "@/lib/brand-image";

export const dynamic = "force-static";

export function GET() {
  return renderIcon(192);
}

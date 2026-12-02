import { ASSETS } from "@/lib/sim";
import AssetDetail from "./AssetDetail";

export function generateStaticParams() { return ASSETS.map((a) => ({ id: a.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssetDetail id={id} />;
}

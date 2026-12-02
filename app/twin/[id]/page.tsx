import { ASSETS } from "@/lib/sim";
import TwinView from "./TwinView";

export function generateStaticParams() { return ASSETS.map((a) => ({ id: a.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TwinView id={id} />;
}

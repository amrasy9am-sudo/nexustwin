import { ASSETS } from "@/lib/sim";
import SignalView from "./SignalView";

export function generateStaticParams() { return ASSETS.map((a) => ({ id: a.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SignalView id={id} />;
}

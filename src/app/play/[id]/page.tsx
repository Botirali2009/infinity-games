import { notFound, redirect } from "next/navigation";
import { GAMES, getGame } from "@/lib/games";
import Player from "./Player";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `${getGame(id)?.title ?? "O'yin"} — o'ynash` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = getGame(id);
  if (!g) notFound();
  if (g.route) redirect(g.route);
  return <Player id={id} />;
}

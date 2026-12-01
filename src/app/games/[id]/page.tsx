import { notFound } from "next/navigation";
import { GAMES, getGame } from "@/lib/games";
import GameDetails from "./GameDetails";

export function generateStaticParams() {
  return GAMES.filter((g) => !g.route).map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: getGame(id)?.title ?? "O'yin" };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getGame(id)) notFound();
  return <GameDetails id={id} />;
}

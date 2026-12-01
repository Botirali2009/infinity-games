import PartyStage from "./PartyStage";

export const metadata = { title: "Infinity Party" };

// Statik yo'l: /games/[id] dinamik sahifasidan ustun turadi.
export default function Page() {
  return <PartyStage />;
}

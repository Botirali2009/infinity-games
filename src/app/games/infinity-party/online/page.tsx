import { Suspense } from "react";
import OnlineLobby from "./OnlineLobby";

export const metadata = { title: "Onlayn xona · Infinity Party" };

export default function Page() {
  return (
    <Suspense>
      <OnlineLobby />
    </Suspense>
  );
}

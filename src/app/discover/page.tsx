import { Suspense } from "react";
import Discover from "./Discover";

export const metadata = { title: "Kashf etish" };

export default function Page() {
  return (
    <Suspense>
      <Discover />
    </Suspense>
  );
}

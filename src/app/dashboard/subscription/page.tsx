import { redirect } from "next/navigation";

/** Les forfaits ont été supprimés de Séjoura. */
export default function SubscriptionPage() {
  redirect("/dashboard");
}

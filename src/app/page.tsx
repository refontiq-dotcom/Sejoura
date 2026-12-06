import type { Metadata } from "next";
import DashboardLayout from "@/app/dashboard/layout";
import DashboardPage from "@/app/dashboard/page";

export const metadata: Metadata = {
  title: "Séjoura — Tableau de bord",
  description:
    "La gestion simple de vos résidences et hôtels. Zéro frais d'installation. Suivez vos paiements, vos équipes et votre caisse, jour après jour.",
  openGraph: {
    title: "Séjoura — Tableau de bord",
    description:
      "La gestion simple de vos résidences et hôtels. Zéro frais d'installation.",
    type: "website",
    locale: "fr_FR",
    siteName: "Séjoura",
  },
  twitter: {
    card: "summary_large_image",
    title: "Séjoura — Tableau de bord",
    description:
      "La gestion simple de vos résidences et hôtels. Zéro frais d'installation.",
  },
};

export default function Home() {
  return (
    <DashboardLayout>
      <DashboardPage />
    </DashboardLayout>
  );
}
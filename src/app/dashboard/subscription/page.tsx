"use client";

import { toast } from "sonner";
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { getPlanPrice, getPlanLabel, formatDate, getSubscriptionStatusLabel } from "@/lib/utils";
import { normalizePlan, getWavePayLink } from "@/lib/subscription-plans";
import { useCurrency } from "@/hooks/use-currency";
import {
  Check,
  Zap,
  Crown,
  Loader2,
  CreditCard,
  AlertCircle,
  Clock,
  ShieldCheck,
  Smartphone,
  Gem,
  ArrowRight,
} from "lucide-react";
import type { Subscription, SubscriptionPaymentRequest } from "@/types/database";
import { useCurrentUser } from "@/contexts/current-user-context";

// Icône stylisée de l'application Wave (bloc bleu + W)
function WaveIcon({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[#1C3AA9] text-white ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 17 L8 7 L10.5 14.5 L13 7 L16 17" />
      </svg>
    </span>
  );
}

export default function SubscriptionPage() {
  const { fmt } = useCurrency();
  const [loading, setLoading] = useState(true);
  const { tenantId, requireAuth } = useCurrentUser();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [pendingRequest, setPendingRequest] = useState<{ plan: string } | null>(null);
  const [confirmPlan, setConfirmPlan] = useState<string | null>(null);
  const [paymentStep, setPaymentStep] = useState<1 | 2>(1);
  const [senderPhone, setSenderPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [notifying, setNotifying] = useState(false);
  const [now] = useState(() => Date.now());
  const [paymentHistory, setPaymentHistory] = useState<SubscriptionPaymentRequest[]>([]);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  async function loadData() {
    try {
      const supabase = createClient();
      // tenantId vient désormais du contexte partagé (déjà chargé par le
      // layout) — plus besoin de revérifier la session ici.
      if (!tenantId) return;

      const { data: subData } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("tenant_id", tenantId)
        .single();
      if (subData) setSubscription(subData as unknown as Subscription);

      const { data: reqData } = await supabase
        .from("subscription_payment_requests")
        .select("id, plan, amount, status, created_at, sender_phone, notes")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(20);
      const allReqs = (reqData || []) as SubscriptionPaymentRequest[];
      setPaymentHistory(allReqs);
      const pending = allReqs.find((r) => r.status === "pending");
      setPendingRequest(pending ? { plan: pending.plan } : null);
    } catch (err) {
      toast.error("Les données sont introuvables 🤔 Veuillez réessayer.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  function openPayment(plan: string) {
    if (!requireAuth()) return;
    setSenderPhone("");
    setPhoneError("");
    setPaymentStep(1);
    setConfirmPlan(plan);
  }

  function closePayment() {
    setConfirmPlan(null);
    setPaymentStep(1);
    setSenderPhone("");
    setPhoneError("");
  }

  // Soumission du paiement : le statut passe en 'pending' (activation rapide).
  async function handleSubmitPayment() {
    if (!requireAuth()) return;
    const digitsOnly = senderPhone.replace(/\D/g, "");
    if (!digitsOnly || digitsOnly.length < 8) {
      setPhoneError("Veuillez renseigner le numéro Wave ayant envoyé le paiement.");
      return;
    }

    setNotifying(true);
    try {
      const res = await fetch("/api/subscription/notify-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ plan: confirmPlan, phone: senderPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Impossible de soumettre la demande.");
      }
      if (data.alreadyPending) {
        toast.info("Votre demande est déjà en attente ⏳");
      } else {
        toast.success("Demande envoyée ! Le Centre de Contrôle va vérifier votre paiement Wave.");
      }
      setPaymentStep(2);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur de connexion 🌐.");
      console.error(err);
    } finally {
      setNotifying(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--primary-color,#0C1C33)]" />
      </div>
    );
  }

  const plans = [
    {
      key: "essentiel",
      name: "Essentiel",
      tagline: "Pour bien démarrer",
      price: getPlanPrice("essentiel"),
      icon: Zap,
      iconClasses: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
      features: [
        "1 établissement maximum",
        "10 unités maximum (chambres ou appartements)",
        "2 comptes système max (Admin + Réceptionniste / Ménagère)",
        "Réservations, check-in/out et reçus PDF",
        "Zéro frais d'installation",
      ],
    },
    {
      key: "croissance",
      name: "Croissance",
      tagline: "Pour les résidences en expansion",
      price: getPlanPrice("croissance"),
      icon: Gem,
      iconClasses: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600",
      features: [
        "1 établissement, 35 unités maximum",
        "5 comptes système max",
        "Module ménage complet (pool, timers, appli ménagère)",
        "Comptabilité basique (factures + export mensuel)",
        "Portail client en consultation",
        "Module RH (dossiers employés, contrats)",
        "Boost Express Trouvetou (ponctuel, payant)",
      ],
    },
    {
      key: "entreprise",
      name: "Entreprise",
      tagline: "Pour les groupes multi-résidences",
      price: getPlanPrice("entreprise"),
      icon: Crown,
      iconClasses: "bg-purple-100 dark:bg-purple-900/30 text-purple-600",
      features: [
        "Établissements & unités illimités",
        "Comptabilité complète et bénéfice net réel",
        "Portail client complet (demandes de service)",
        "Profil client intelligent et statistiques avancées",
        "API Séjoura export / webhooks",
        "Rôles sur mesure et support dédié",
      ],
    },
  ];

  const currentPlan = normalizePlan(subscription?.plan ?? "essentiel");
  const isTrial = subscription?.status === "trial";
  const isLocked = subscription?.is_soft_locked;
  const subStatus = subscription?.subscription_status ?? (isLocked ? "expired" : "active");
  const isPending = subStatus === "pending";
  const endDate = subscription?.subscription_end_date ?? subscription?.current_period_end;
  const dateExpired = !!endDate && !isPending && new Date(endDate).getTime() < now;
  const isExpired = subStatus === "expired" || isLocked || dateExpired;

  const planOrder: Record<string, number> = { essentiel: 1, croissance: 2, entreprise: 3 };
  const currentRank = planOrder[currentPlan] ?? 0;
  const pendingTargetPlan = isPending
    ? normalizePlan(pendingRequest?.plan ?? subscription?.plan ?? currentPlan)
    : null;

  const confirmPrice = getPlanPrice(confirmPlan ?? "");
  const confirmLabel = getPlanLabel(confirmPlan ?? "");
  const waveUrl = getWavePayLink(confirmPlan ?? "");

  return (
    <div className="space-y-4 animate-fade-in">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Abonnement</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Choisissez votre formule et payez en toute simplicité via Wave</p>
      </div>

      {/* Statut actuel */}
      <Card className={`p-4 ${isExpired ? "ring-1 ring-red-200 dark:ring-red-900/40" : isPending ? "ring-1 ring-amber-200 dark:ring-amber-900/40" : ""}`}>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
              currentPlan === "entreprise" ? "bg-purple-100 dark:bg-purple-900/30" :
              currentPlan === "croissance" ? "bg-emerald-100 dark:bg-emerald-900/30" :
              "bg-blue-100 dark:bg-blue-900/30"
            }`}>
              {currentPlan === "entreprise" ? <Crown className="w-7 h-7 text-purple-600" /> :
               currentPlan === "croissance" ? <Gem className="w-7 h-7 text-emerald-600" /> :
               <Zap className="w-7 h-7 text-blue-600" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Plan {getPlanLabel(currentPlan)}</h2>
                {isTrial && <Badge variant="info">Essai gratuit de 30 jours</Badge>}
                {isPending && <Badge variant="warning"><Clock className="w-3 h-3" /> {getSubscriptionStatusLabel("pending")}</Badge>}
                {!isPending && isExpired && <Badge variant="error"><AlertCircle className="w-3 h-3" /> {getSubscriptionStatusLabel("expired")}</Badge>}
                {!isPending && !isExpired && <Badge variant="success"><ShieldCheck className="w-3 h-3" /> {getSubscriptionStatusLabel("active")}</Badge>}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {fmt(subscription?.monthly_price || 0)}/mois
                {isTrial && subscription?.trial_ends_at && ` • Essai jusqu'au ${formatDate(subscription.trial_ends_at)}`}
                {endDate && ` • Renouvellement le ${formatDate(endDate)}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCompareOpen(true)}>
              Comparer les plans
            </Button>
            {isExpired && !isPending && (
              <Button variant="primary" onClick={() => {
                const target = document.getElementById("plans-section");
                target?.scrollIntoView({ behavior: "smooth" });
              }}>
                <CreditCard className="w-4 h-4" /> Renouveler maintenant
              </Button>
            )}
            {!isExpired && !isPending && currentPlan !== "essentiel" && (
              <Button variant="outline" size="sm" onClick={() => setCancelOpen(true)}>
                Annuler
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Bannière : paiement en attente de validation */}
      {isPending && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
          <span className="relative flex h-3 w-3 shrink-0 mt-1">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Activation en cours de traitement (Sous 15 minutes)</p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
              {"Votre paiement Wave est en cours de vérification. Le Centre de Contrôle validera votre abonnement sous peu et vos fonctionnalités seront débloquées automatiquement."}
            </p>
          </div>
        </div>
      )}

      {/* Bannière : abonnement expiré */}
      {isExpired && !isPending && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-red-800 dark:text-red-300">Abonnement expiré</p>
            <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">
              {"Votre abonnement a expiré. Réglez votre paiement via Wave ci-dessous puis soumettez-le pour retrouver l'accès complet."}
            </p>
          </div>
        </div>
      )}

      {/* Plans */}
      <div id="plans-section" className="grid grid-cols-1 md:grid-cols-3 gap-6 scroll-mt-4">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.key;
          const Icon = plan.icon;
          const isHighlight = plan.key === "croissance";
          return (
            <div
              key={plan.key}
              className={`relative flex flex-col rounded-2xl bg-white dark:bg-slate-800 p-6 transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl ${
                isHighlight
                  ? "border-2 border-purple-600 dark:border-purple-500 shadow-lg shadow-purple-200 dark:shadow-purple-900/30 hover:shadow-purple-300/60"
                  : "border border-slate-200 dark:border-slate-700 shadow-lg hover:shadow-slate-300/50"
              }`}
            >
              {isHighlight && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-purple-600 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg shadow-purple-300">
                  🔥 Le plus populaire
                </div>
              )}

              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{plan.tagline}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${plan.iconClasses}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{fmt(plan.price)}</span>
                <span className="text-sm font-medium text-slate-400 dark:text-slate-500">/mois</span>
              </div>

              {isPending && plan.key === pendingTargetPlan ? (
                <div className="mt-3">
                  <Badge variant="warning"><Clock className="w-3 h-3" /> En attente de confirmation</Badge>
                </div>
              ) : isCurrent && !isExpired && !isPending ? (
                <div className="mt-3">
                  <Badge variant="success"><Check className="w-3 h-3" /> Plan actuel</Badge>
                </div>
              ) : null}

              <ul className="mt-6 flex-1 space-y-3">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      isHighlight ? "bg-purple-100 dark:bg-purple-900/40" : "bg-emerald-100 dark:bg-emerald-900/40"
                    }`}>
                      <Check className={`h-3 w-3 ${isHighlight ? "text-purple-600" : "text-emerald-600"}`} />
                    </span>
                    <span className="text-sm text-slate-600 dark:text-slate-300">{feature}</span>
                  </li>
                ))}
              </ul>

              {isPending ? (
                <Button variant="outline" size="lg" className="mt-6 w-full" disabled>
                  <Clock className="w-4 h-4" /> Validation en cours...
                </Button>
              ) : (
                <div className="mt-6">
                  <Button
                    variant={isHighlight ? "purple" : "primary"}
                    size="lg"
                    className="w-full"
                    onClick={() => openPayment(plan.key)}
                  >
                    <Smartphone className="w-4 h-4" />
                    {isCurrent
                      ? "Prolonger l'abonnement"
                      : (planOrder[plan.key] ?? 0) > currentRank
                        ? `Passer à ${plan.name}`
                        : "Changer pour ce plan"}
                  </Button>
                  {isCurrent && !isExpired && endDate && (
                    <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                      Renouvellement le {formatDate(endDate)}
                    </p>
                  )}
                  {(planOrder[plan.key] ?? 0) < currentRank && endDate && !isExpired && (
                    <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                      Passage effectif le {formatDate(endDate)}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {paymentHistory.length > 0 && (
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Historique des paiements</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-700">
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 font-medium">Plan</th>
                  <th className="pb-2 font-medium">Montant</th>
                  <th className="pb-2 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {paymentHistory.map((req) => (
                  <tr key={req.id}>
                    <td className="py-2 text-slate-600 dark:text-slate-300">{formatDate(req.created_at)}</td>
                    <td className="py-2">{getPlanLabel(req.plan)}</td>
                    <td className="py-2 font-medium">{fmt(req.amount)}</td>
                    <td className="py-2">
                      <Badge variant={req.status === "validated" ? "success" : req.status === "rejected" ? "error" : "warning"}>
                        {req.status === "validated" ? "Validé" : req.status === "rejected" ? "Rejeté" : "En attente"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Paiement Wave — Confirmation en 2 étapes */}
      <Modal
        open={!!confirmPlan}
        onClose={closePayment}
        title="Paiement Wave sécurisé"
        description={paymentStep === 1 ? "Réglez votre abonnement en 3 étapes rapides" : undefined}
      >
        {paymentStep === 1 ? (
          <div className="space-y-4">
            {/* Étape 1 — Vérification du transfert */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Vérification du transfert</p>
              </div>
              <Input
                label="Numéro de téléphone Wave expéditeur"
                placeholder="+225 07 00 00 00 00"
                value={senderPhone}
                error={phoneError}
                icon={<Smartphone className="h-4 w-4" />}
                onChange={(e) => {
                  setSenderPhone(e.target.value);
                  if (phoneError) setPhoneError("");
                }}
                inputMode="tel"
                autoComplete="tel"
              />
              <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                Le numéro qui a envoyé l&apos;argent est transmis à l&apos;administrateur pour accélérer la validation de votre abonnement.
              </p>
            </div>

            {/* Action principale — étape 1 */}
            <Button
              variant="purple"
              size="lg"
              className="w-full"
              loading={notifying}
              disabled={!confirmPlan}
              onClick={handleSubmitPayment}
            >
              <Zap className="w-4 h-4" />
              Soumettre pour activation rapide
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Étape 2 — Récapitulatif plan / montant */}
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/30 p-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Plan {confirmLabel}</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {fmt(confirmPrice)}
                  <span className="text-sm font-normal text-slate-400 dark:text-slate-500">/mois</span>
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-600/10">
                <WaveIcon className="h-6 w-6 rounded-lg" />
              </div>
            </div>

            {/* Accès au lien Wave */}
            <div>
              <a
                href={waveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1C3AA9] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-900/20 transition-all hover:bg-[#162C85] hover:shadow-blue-900/30"
              >
                <WaveIcon className="bg-white/15" />
                Payer avec l&apos;application Wave
              </a>
              <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                Le lien s&apos;ouvre dans un nouvel onglet. Réglez exactement {fmt(confirmPrice)} sur Wave, puis revenez ici.
              </p>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="Comparateur de plans">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="text-left p-2 font-medium text-slate-500">Fonctionnalité</th>
                {plans.map((p) => (
                  <th key={p.key} className="p-2 text-center font-semibold">{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {["Établissements", "Unités", "Comptes", "Ménage", "Comptabilité", "Portail client", "API"].map((feat, i) => {
                const values = [
                  ["1", "1", "Illimités"],
                  ["10", "35", "Illimitées"],
                  ["2", "5", "Illimités"],
                  ["—", "Complet", "Complet"],
                  ["Reçus PDF", "Basique", "Complète"],
                  ["Vitrine", "Consultation", "Complet"],
                  ["—", "—", "Oui"],
                ][i];
                return (
                  <tr key={feat}>
                    <td className="p-2 text-slate-600 dark:text-slate-300">{feat}</td>
                    {values.map((v, j) => (
                      <td key={j} className="p-2 text-center">{v}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Annuler l'abonnement"
        description="Votre abonnement restera actif jusqu'à la fin de la période en cours, puis sera suspendu."
        onConfirm={async () => {
          setCancelling(true);
          try {
            const authClient = createClient();
            const { data: { user } } = await authClient.auth.getUser();
            if (!user) throw new Error("Session introuvable");

            const { data: userRow } = await authClient
              .from("users")
              .select("id")
              .eq("auth_user_id", user.id)
              .maybeSingle();

            if (!userRow?.id) throw new Error("Profil introuvable");

            const response = await fetch("/api/subscription/cancel", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId: userRow.id }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result?.error || "L'annulation a échoué.");

            toast.success("L'abonnement sera arrêté à la fin de la période en cours.");
            setCancelOpen(false);
            loadData();
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "L'annulation a échoué.");
          } finally {
            setCancelling(false);
          }
        }}
      >
        <div className="flex gap-3 pt-2">
          <Button variant="outline" className="flex-1" onClick={() => setCancelOpen(false)}>Conserver</Button>
          <Button
            className="flex-1 bg-red-600 hover:bg-red-700"
            loading={cancelling}
            onClick={async () => {
              setCancelling(true);
              try {
                const authClient = createClient();
                const { data: { user } } = await authClient.auth.getUser();
                if (!user) throw new Error("Session introuvable");

                const { data: userRow } = await authClient
                  .from("users")
                  .select("id")
                  .eq("auth_user_id", user.id)
                  .maybeSingle();

                if (!userRow?.id) throw new Error("Profil introuvable");

                const response = await fetch("/api/subscription/cancel", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ userId: userRow.id }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result?.error || "L'annulation a échoué.");

                toast.success("L'abonnement sera arrêté à la fin de la période en cours.");
                setCancelOpen(false);
                loadData();
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "L'annulation a échoué.");
              } finally {
                setCancelling(false);
              }
            }}
          >
            Confirmer
          </Button>
        </div>
      </Modal>    </div>
  );
}

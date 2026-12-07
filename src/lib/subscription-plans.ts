/**
 * Séjoura fonctionne sans forfait : toutes les fonctionnalités sont ouvertes
 * aux administrateurs d'établissement. Les anciennes valeurs restent reconnues
 * uniquement pour lire les données historiques.
 */
export type SubscriptionTier = "essentiel" | "croissance" | "entreprise" | "free";

export const WAVE_PAY_LINKS: Record<string, string> = {};

export function normalizePlan(plan?: string | null): SubscriptionTier {
  const normalized = (plan || "").toLowerCase();
  if (normalized === "essentiel" || normalized === "essential" || normalized === "standard") return "essentiel";
  if (normalized === "croissance" || normalized === "growth" || normalized === "pro") return "croissance";
  if (normalized === "entreprise" || normalized === "enterprise") return "entreprise";
  return "free";
}

export function getPlanPrice(_plan?: string | null): number { return 0; }
export function getPlanAnnualPrice(_plan?: string | null): number { return 0; }
export function getWavePayLink(_plan?: string | null): string { return ""; }

export function canAccessFeature(_feature: string, _plan?: string | null): boolean {
  return true;
}

export function getClientPortalMode(_plan?: string | null): "none" | "readonly" | "full" {
  return "full";
}

export function getPlanLimits(_plan?: string | null) {
  return {
    maxAccommodations: null,
    maxUnits: null,
    maxUsers: null,
    maxSystemAccounts: null,
    hasAdvancedAccounting: true,
    hasTrouvetouBoost: true,
    hasExternalApi: true,
    hasCustomRoles: true,
  };
}

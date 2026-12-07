/**
 * Le renouvellement et l'expiration des forfaits sont désactivés :
 * Séjoura fonctionne désormais sans abonnement ni verrouillage automatique.
 */
export async function runSubscriptionRenewalCron(): Promise<{
  expiringAlerts: number;
  expiredLocked: number;
  timestamp: string;
}> {
  return {
    expiringAlerts: 0,
    expiredLocked: 0,
    timestamp: new Date().toISOString(),
  };
}

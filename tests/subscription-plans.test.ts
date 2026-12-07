import { describe, it, expect } from "vitest";
import {
  normalizePlan, canAccessFeature, getPlanPrice, getPlanAnnualPrice,
  getWavePayLink, getClientPortalMode, getPlanLimits,
} from "../src/lib/subscription-plans";

describe("accès Séjoura sans forfait", () => {
  it("reconnaît les anciennes valeurs uniquement pour compatibilité", () => {
    expect(normalizePlan("ESSENTIEL")).toBe("essentiel");
    expect(normalizePlan("CROISSANCE")).toBe("croissance");
    expect(normalizePlan("GROWTH")).toBe("croissance");
    expect(normalizePlan("ENTREPRISE")).toBe("entreprise");
    expect(normalizePlan("ENTERPRISE")).toBe("entreprise");
    expect(normalizePlan("standard")).toBe("essentiel");
    expect(normalizePlan("free")).toBe("free");
    expect(normalizePlan(null)).toBe("free");
  });

  it("n'applique aucun prix ni lien de paiement de forfait", () => {
    for (const plan of ["free", "essentiel", "croissance", "entreprise", null]) {
      expect(getPlanPrice(plan)).toBe(0);
      expect(getPlanAnnualPrice(plan)).toBe(0);
      expect(getWavePayLink(plan)).toBe("");
    }
  });

  it("ouvre toutes les fonctionnalités quel que soit l'ancien forfait", () => {
    const features = [
      "externalApi", "customRoles", "clientSmartProfile", "advancedStats",
      "multiResidences", "advancedAccounting", "trouvetouBoost",
      "cleaningModule", "basicAccounting", "clientPortal", "hrModule",
      "unknownFeature",
    ];
    for (const plan of ["free", "essentiel", "croissance", "entreprise", null]) {
      for (const feature of features) expect(canAccessFeature(feature, plan)).toBe(true);
    }
  });

  it("fournit toujours le portail client complet", () => {
    for (const plan of ["free", "essentiel", "croissance", "entreprise", null]) {
      expect(getClientPortalMode(plan)).toBe("full");
    }
  });

  it("supprime les limites de résidences, unités et utilisateurs", () => {
    for (const plan of ["free", "essentiel", "croissance", "entreprise", null]) {
      const limits = getPlanLimits(plan);
      expect(limits.maxAccommodations).toBeNull();
      expect(limits.maxUnits).toBeNull();
      expect(limits.maxUsers).toBeNull();
      expect(limits.maxSystemAccounts).toBeNull();
      expect(limits.hasAdvancedAccounting).toBe(true);
      expect(limits.hasTrouvetouBoost).toBe(true);
      expect(limits.hasExternalApi).toBe(true);
      expect(limits.hasCustomRoles).toBe(true);
    }
  });
});

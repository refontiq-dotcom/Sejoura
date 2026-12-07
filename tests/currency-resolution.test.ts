import { describe, expect, it } from "vitest";
import { resolveCurrency } from "../src/hooks/use-currency";

describe("resolveCurrency — devise de résidence", () => {
  it.each([undefined, null, {}, { code: undefined }, { code: "" }, { code: "   " }])(
    "retourne XOF/FCFA quand la devise est absente (%j)",
    (value) => {
      expect(resolveCurrency(value)).toEqual({ code: "XOF", symbol: "FCFA" });
    }
  );

  it.each(["XXX", "undefined", "null", "xof-invalid"])(
    "retourne XOF/FCFA quand le code %j n'est pas supporté",
    (code) => {
      expect(resolveCurrency({ code, symbol: "?" })).toEqual({
        code: "XOF",
        symbol: "FCFA",
      });
    }
  );

  it("normalise un code valide en minuscules et espaces", () => {
    expect(resolveCurrency({ code: "  eur  " })).toEqual({
      code: "EUR",
      symbol: "€",
    });
  });

  it("récupère le symbole officiel si le code est valide mais le symbole absent", () => {
    expect(resolveCurrency({ code: "XOF" })).toEqual({
      code: "XOF",
      symbol: "FCFA",
    });
  });

  it("conserve un symbole personnalisé pour une devise valide", () => {
    expect(resolveCurrency({ code: "USD", symbol: " US$ " })).toEqual({
      code: "USD",
      symbol: "US$",
    });
  });
});

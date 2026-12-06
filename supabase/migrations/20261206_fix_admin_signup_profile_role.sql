-- ============================================================================
-- SÉJOURA — Rôle par défaut des inscriptions publiques
--
-- Séjoura est un SaaS de gestion de résidences : il n'existe pas d'inscription
-- publique pour les voyageurs/clients. Toute création publique de compte Auth
-- correspond donc à un administrateur de résidence.
--
-- Les employés sont créés par l'administrateur avec un profil métier préalable.
-- Le trigger doit rattacher leur compte Auth à ce profil et conserver son rôle.
-- Les métadonnées envoyées par un navigateur ne sont jamais une autorité pour
-- attribuer un rôle privilégié.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta_phone TEXT := NULLIF(NEW.raw_user_meta_data->>'phone', '');
BEGIN
  -- 1. Rattacher d'abord le compte au profil précréé par l'administrateur.
  --    Les rôles employés existants sont conservés. Un ancien profil client
  --    sans tenant devient un admin lors d'une inscription publique.
  UPDATE public.users
  SET auth_user_id = NEW.id,
      email        = COALESCE(public.users.email, NEW.email),
      role         = CASE
        WHEN public.users.role = 'client'::public.user_role
          AND public.users.tenant_id IS NULL
        THEN 'admin_residence'::public.user_role
        ELSE public.users.role
      END,
      is_active    = TRUE,
      updated_at   = NOW()
  WHERE auth_user_id IS NULL
    AND (
      (meta_phone IS NOT NULL AND phone = meta_phone)
      OR (
        NEW.email IS NOT NULL
        AND public.users.email IS NOT NULL
        AND lower(public.users.email) = lower(NEW.email)
      )
    );

  IF FOUND THEN
    RETURN NEW;
  END IF;

  -- 2. Aucun profil préexistant : une inscription publique crée toujours
  --    un administrateur de résidence. Le rôle fourni par le client est ignoré.
  INSERT INTO public.users (auth_user_id, email, role, full_name, phone, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    'admin_residence'::public.user_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email, ''),
    COALESCE(meta_phone, ''),
    TRUE
  )
  ON CONFLICT (auth_user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

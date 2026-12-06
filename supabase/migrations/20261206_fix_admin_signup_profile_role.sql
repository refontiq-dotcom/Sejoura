-- ============================================================================
-- SÉJOURA — Corriger le rôle lors de l'association d'un profil existant
--
-- Lors d'une inscription admin_residence, handle_new_user peut retrouver un
-- profil public.users préexistant (créé sans auth_user_id) et lui associer le
-- compte Auth. Avant ce correctif, cette association conservait toujours le
-- rôle existant : un profil client restait donc client et la barre latérale
-- n'affichait que Tableau de bord et Paramètres.
--
-- Le correctif promeut uniquement un profil client sans tenant vers
-- admin_residence lorsque les métadonnées du signup le demandent explicitement.
-- Les rôles receptionniste / menagere et les profils déjà rattachés à un tenant
-- sont préservés (notamment le parcours d'activation par PIN des employés).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta_phone TEXT := NULLIF(NEW.raw_user_meta_data->>'phone', '');
  meta_role  TEXT := NEW.raw_user_meta_data->>'role';
BEGIN
  -- 1. Associer le compte Auth au profil précréé, sans écraser les rôles
  --    des employés. Un signup admin explicite peut promouvoir un profil
  --    client non rattaché à un tenant.
  UPDATE public.users
  SET auth_user_id = NEW.id,
      email        = COALESCE(public.users.email, NEW.email),
      role         = CASE
        WHEN meta_role = 'admin_residence'
          AND public.users.role = 'client'::public.user_role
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

  -- 2. Aucun profil préexistant correspondant : créer le profil normalement.
  INSERT INTO public.users (auth_user_id, email, role, full_name, phone, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    CASE
      WHEN meta_role IN ('super_admin', 'admin_residence', 'receptionniste', 'menagere', 'client')
      THEN meta_role::public.user_role
      ELSE 'client'::public.user_role
    END,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email, ''),
    COALESCE(meta_phone, ''),
    TRUE
  )
  ON CONFLICT (auth_user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

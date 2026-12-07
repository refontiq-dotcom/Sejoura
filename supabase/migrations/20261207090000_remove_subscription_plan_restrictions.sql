-- Séjoura : suppression globale des forfaits et de leurs restrictions.
-- Toutes les fonctionnalités sont accessibles aux administrateurs de tenant.
-- Les contrôles d'identité, de rôle et de périmètre du tenant restent actifs.
-- Les anciennes lignes subscriptions sont conservées à titre historique.

-- 1. Supprimer les triggers de plafonds et de fonctionnalités par forfait.
DROP TRIGGER IF EXISTS trigger_check_accommodations_limit ON public.accommodations;
DROP TRIGGER IF EXISTS trigger_check_rooms_limit ON public.rooms;
DROP TRIGGER IF EXISTS trigger_check_system_accounts_limit ON public.users;
DROP TRIGGER IF EXISTS trigger_check_expenses_plan ON public.expenses;
DROP TRIGGER IF EXISTS trigger_check_hr_employees_plan ON public.hr_employees;
DROP TRIGGER IF EXISTS trigger_check_permanent_boost ON public.accommodations;
DROP TRIGGER IF EXISTS trigger_check_express_boost ON public.accommodations;
DROP TRIGGER IF EXISTS trigger_trouvetou_cut_on_expiry ON public.subscriptions;

-- 2. Toute limite SQL historique renvoie désormais NULL (= illimité).
CREATE OR REPLACE FUNCTION public.get_plan_limits(p_tenant_id uuid)
RETURNS TABLE (
  max_accommodations integer,
  max_units integer,
  max_system_accounts integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT NULL::integer, NULL::integer, NULL::integer;
$function$;

-- 3. Les anciens triggers de sécurité métier restent inoffensifs s'ils sont
-- réactivés par erreur dans un environnement : ils ne vérifient plus le plan.
CREATE OR REPLACE FUNCTION public.check_advanced_accounting_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_hr_module_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_permanent_boost_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_express_boost_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_accommodations_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_rooms_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_system_accounts_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

-- 4. Un compte ne peut plus être verrouillé pour une expiration d'abonnement.
-- On conserve les vérifications d'authentification et d'appartenance au tenant.
CREATE OR REPLACE FUNCTION public.is_tenant_locked(p_tenant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_current_tenant uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED: Connexion requise';
  END IF;

  v_current_tenant := public.get_current_user_tenant_id();
  IF v_current_tenant IS NULL OR p_tenant_id IS DISTINCT FROM v_current_tenant THEN
    RAISE EXCEPTION 'FORBIDDEN: Tenant hors périmètre';
  END IF;

  RETURN false;
END;
$function$;

-- 5. Les tâches de synchronisation et de fin de période ne suspendent plus
-- aucun tenant et ne modifient plus les anciennes données d'abonnement.
CREATE OR REPLACE FUNCTION public.sync_subscription_statuses()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT 0;
$function$;

CREATE OR REPLACE FUNCTION public.apply_subscription_period_end_transitions()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT 0;
$function$;

-- 6. L'expiration d'un ancien abonnement ne dépublie plus les fiches Trouvetou.
CREATE OR REPLACE FUNCTION public.trouvetou_cut_on_subscription_expiry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  RETURN NEW;
END;
$function$;

-- 7. Le Boost Express reste disponible à tout administrateur. Les vérifications
-- de tenant, de rôle, de durée et de montant sont conservées.
CREATE OR REPLACE FUNCTION public.activate_express_boost(
  p_accommodation_id uuid,
  p_duration_days integer,
  p_price_paid integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_tenant_id uuid;
  v_current_expiry timestamptz;
  v_base_time timestamptz;
  v_new_expiry timestamptz;
BEGIN
  SELECT tenant_id, boost_express_expires_at
  INTO v_tenant_id, v_current_expiry
  FROM public.accommodations
  WHERE id = p_accommodation_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Établissement introuvable : %', p_accommodation_id;
  END IF;

  IF public.get_current_user_tenant_id() IS DISTINCT FROM v_tenant_id THEN
    RAISE EXCEPTION 'FORBIDDEN: Cet établissement ne vous appartient pas';
  END IF;

  IF public.get_current_user_role() NOT IN ('admin_residence', 'super_admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Seul un administrateur peut activer le Boost Express';
  END IF;

  IF p_duration_days IS NULL OR p_duration_days <= 0 THEN
    RAISE EXCEPTION 'INVALID_DURATION: La durée du boost doit être supérieure à 0';
  END IF;

  IF p_price_paid IS NULL OR p_price_paid < 0 THEN
    RAISE EXCEPTION 'INVALID_PRICE: Le montant du boost est invalide';
  END IF;

  v_base_time := GREATEST(NOW(), COALESCE(v_current_expiry, NOW()));
  v_new_expiry := v_base_time + (p_duration_days || ' days')::interval;

  UPDATE public.accommodations
  SET boost_express_expires_at = v_new_expiry,
      boost_express_price_paid = p_price_paid
  WHERE id = p_accommodation_id;

  RETURN jsonb_build_object(
    'success', true,
    'expires_at', v_new_expiry,
    'duration_days', p_duration_days,
    'price_fcfa', p_price_paid
  );
END;
$function$;

-- 8. Le portail client est complet pour tous les séjours, sans lecture
-- d'abonnement. Les contrôles de validité du token et du séjour restent actifs.
CREATE OR REPLACE FUNCTION public.get_client_stay(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_session client_sessions;
  v_booking bookings;
  v_tenant tenants;
  v_accommodation accommodations;
  v_room rooms;
  v_room_type room_types;
  v_client clients;
  v_portal_mode text := 'full';
  v_expires_at timestamptz;
  v_state text;
  v_guest_info jsonb;
  v_phase text;
  v_available jsonb;
  v_invoice invoices;
BEGIN
  IF NULLIF(btrim(p_token), '') IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'state', 'invalid', 'reason', 'Ce lien est invalide ou a expiré.');
  END IF;

  SELECT * INTO v_session FROM client_sessions WHERE access_token = p_token;
  IF NOT FOUND OR v_session.is_active = false OR v_session.expires_at IS NULL OR v_session.expires_at <= now() THEN
    RETURN jsonb_build_object('valid', false, 'state', 'invalid', 'reason', 'Ce lien est invalide ou a expiré.');
  END IF;

  SELECT * INTO v_booking FROM bookings WHERE id = v_session.booking_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'state', 'invalid', 'reason', 'Réservation introuvable.');
  END IF;

  SELECT * INTO v_tenant FROM tenants WHERE id = v_booking.tenant_id;
  SELECT * INTO v_accommodation FROM accommodations WHERE id = v_booking.accommodation_id;
  SELECT * INTO v_room FROM rooms WHERE id = v_booking.room_id;
  SELECT * INTO v_room_type FROM room_types WHERE id = v_room.room_type_id;
  SELECT * INTO v_client FROM clients WHERE id = v_booking.client_id;
  v_expires_at := v_session.expires_at;

  IF v_accommodation.guest_info IS NOT NULL
     AND jsonb_typeof(v_accommodation.guest_info) = 'object'
     AND (
       coalesce(jsonb_array_length(v_accommodation.guest_info->'practical_info'),0) > 0
       OR coalesce(jsonb_array_length(v_accommodation.guest_info->'house_rules'),0) > 0
       OR v_accommodation.guest_info->>'checkin_note' IS NOT NULL
       OR v_accommodation.guest_info->>'emergency_phone' IS NOT NULL
       OR v_accommodation.guest_info->>'directions' IS NOT NULL
     ) THEN
    v_guest_info := v_accommodation.guest_info;
  ELSE
    v_guest_info := coalesce(v_tenant.guest_info, '{}'::jsonb);
  END IF;

  v_phase := client_stay_phase(v_booking.status::text, v_booking.check_in_date);

  IF v_phase = 'pre_arrival' THEN
    v_available := '["assistance","arrival"]'::jsonb;
  ELSIF v_phase = 'in_stay' THEN
    v_available := '["cleaning","linen","assistance"]'::jsonb;
  ELSE
    v_available := '[]'::jsonb;
  END IF;

  SELECT * INTO v_invoice
  FROM invoices
  WHERE tenant_id = v_booking.tenant_id AND booking_id = v_booking.id
  LIMIT 1;

  IF v_booking.status IN ('cancelled','no_show') THEN v_state := 'cancelled';
  ELSIF v_booking.status = 'checked_out' THEN v_state := 'ended';
  ELSIF v_booking.status = 'checked_in' THEN v_state := 'active';
  ELSE v_state := 'active';
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'state', v_state,
    'session', jsonb_build_object('id',v_session.id,'expires_at',v_expires_at,'is_overstay',v_booking.is_overstay),
    'tenant', jsonb_build_object('company_name',v_tenant.company_name,'logo_url',v_tenant.logo_url,'primary_color',v_tenant.primary_color,'contact_phone',v_tenant.contact_phone,'guest_info',v_guest_info,'portal_mode',v_portal_mode),
    'accommodation', jsonb_build_object('name',v_accommodation.name,'address',v_accommodation.address,'city',v_accommodation.city,'contact_phone',v_accommodation.contact_phone),
    'room', jsonb_build_object('room_number',v_room.room_number,'floor',v_room.floor,'room_type_name',v_room_type.name,'capacity',v_room_type.capacity,'amenities',coalesce(v_room_type.amenities,'[]'::jsonb)),
    'booking', jsonb_build_object('id',v_booking.id,'booking_code',v_booking.booking_code,'check_in_date',v_booking.check_in_date,'check_out_date',v_booking.check_out_date,'check_in_time',v_booking.check_in_time,'check_out_time',v_booking.check_out_time,'nights_count',v_booking.nights_count,'status',v_booking.status,'payment_status',v_booking.payment_status,'total_amount',v_booking.total_amount,'amount_paid',v_booking.amount_paid,'special_requests',v_booking.special_requests),
    'client', jsonb_build_object('full_name',v_client.full_name),
    'services', jsonb_build_object('phase',v_phase,'available',v_available),
    'itinerary', jsonb_build_object('address',v_accommodation.address,'city',v_accommodation.city,'directions',v_guest_info->>'directions'),
    'invoice', CASE WHEN v_invoice.id IS NULL THEN NULL ELSE jsonb_build_object('invoice_number',v_invoice.invoice_number,'amount',v_invoice.amount,'total_amount',v_invoice.total_amount,'status',v_invoice.status,'has_pdf',v_invoice.pdf_url IS NOT NULL) END
  );
END;
$function$;

-- 9. Les demandes de service client et de prolongation sont ouvertes à tous.
-- La validité du lien, le statut du séjour et les contrôles de disponibilité
-- restent inchangés.
CREATE OR REPLACE FUNCTION public.create_service_request(
  p_token text,
  p_request_type text,
  p_message text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_session client_sessions;
  v_booking bookings;
  v_phase text;
  v_request client_service_requests;
  v_client_name text;
  v_room_number text;
  v_label text;
BEGIN
  IF NULLIF(btrim(p_token),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ce lien est invalide ou a expiré.'); END IF;
  SELECT * INTO v_session FROM client_sessions WHERE access_token=p_token AND is_active=true AND expires_at > now();
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Ce lien est invalide ou a expiré.'); END IF;
  SELECT * INTO v_booking FROM bookings WHERE id=v_session.booking_id AND status IN ('confirmed','pending_payment','checked_in');
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Votre séjour est terminé.'); END IF;
  IF p_request_type NOT IN ('cleaning','linen','assistance','arrival') THEN RETURN jsonb_build_object('ok',false,'error','Type de demande invalide.'); END IF;
  IF length(coalesce(p_message,'')) > 1000 THEN RETURN jsonb_build_object('ok',false,'error','Le message est trop long.'); END IF;
  v_phase := client_stay_phase(v_booking.status::text,v_booking.check_in_date);
  IF v_phase='pre_arrival' AND p_request_type IN ('cleaning','linen') THEN RETURN jsonb_build_object('ok',false,'error','Ce service sera disponible dès votre arrivée.'); END IF;
  IF v_phase='in_stay' AND p_request_type='arrival' THEN RETURN jsonb_build_object('ok',false,'error','Vous êtes déjà arrivé(e). Votre demande de préparation d''arrivée n''est plus nécessaire.'); END IF;
  IF v_phase='ended' THEN RETURN jsonb_build_object('ok',false,'error','Votre séjour est terminé.'); END IF;
  INSERT INTO client_service_requests(tenant_id,booking_id,client_id,request_type,message,status)
  VALUES(v_booking.tenant_id,v_booking.id,v_session.client_id,p_request_type,NULLIF(p_message,''),'pending')
  RETURNING * INTO v_request;
  SELECT full_name INTO v_client_name FROM clients WHERE id=v_session.client_id;
  SELECT room_number INTO v_room_number FROM rooms WHERE id=v_booking.room_id;
  v_label := CASE p_request_type WHEN 'cleaning' THEN 'ménage' WHEN 'linen' THEN 'literie / linge' WHEN 'arrival' THEN 'préparation d''arrivée' ELSE 'assistance' END;
  PERFORM create_system_notification(v_booking.tenant_id,NULL,'Nouvelle demande client',coalesce(v_client_name,'Client')||' · Chambre '||coalesce(v_room_number,'à l''arrivée')||' · '||v_label||CASE WHEN v_request.message IS NOT NULL THEN ' · « '||v_request.message||' »' ELSE '' END,'info','/dashboard/bookings');
  RETURN jsonb_build_object('ok',true,'id',v_request.id,'request_type',v_request.request_type,'status',v_request.status);
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_stay_extension(
  p_token text,
  p_new_check_out_date date,
  p_message text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_session client_sessions;
  v_booking bookings;
  v_available boolean;
  v_request client_stay_extension_requests;
  v_client_name text;
  v_room_number text;
BEGIN
  IF NULLIF(btrim(p_token),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Ce lien est invalide ou a expiré.'); END IF;
  SELECT * INTO v_session FROM client_sessions WHERE access_token=p_token AND is_active=true AND expires_at > now();
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Ce lien est invalide ou a expiré.'); END IF;
  SELECT * INTO v_booking FROM bookings WHERE id=v_session.booking_id AND status IN ('confirmed','checked_in');
  IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'error','Votre séjour est terminé.'); END IF;
  IF p_new_check_out_date IS NULL OR p_new_check_out_date <= v_booking.check_out_date THEN RETURN jsonb_build_object('ok',false,'error','La nouvelle date de départ doit être postérieure au départ actuel.'); END IF;
  IF p_new_check_out_date > v_booking.check_out_date + 365 THEN RETURN jsonb_build_object('ok',false,'error','La prolongation demandée est trop éloignée.'); END IF;
  IF length(coalesce(p_message,'')) > 1000 THEN RETURN jsonb_build_object('ok',false,'error','Le message est trop long.'); END IF;
  SELECT check_double_booking(v_booking.room_id,v_booking.check_in_date,p_new_check_out_date,v_booking.id) INTO v_available;
  IF NOT v_available THEN RETURN jsonb_build_object('ok',false,'error','La chambre n''est pas disponible sur la période demandée.'); END IF;
  INSERT INTO client_stay_extension_requests(tenant_id,booking_id,client_id,requested_check_out_date,message,status)
  VALUES(v_booking.tenant_id,v_booking.id,v_session.client_id,p_new_check_out_date,NULLIF(p_message,''),'pending')
  RETURNING * INTO v_request;
  SELECT full_name INTO v_client_name FROM clients WHERE id=v_session.client_id;
  SELECT room_number INTO v_room_number FROM rooms WHERE id=v_booking.room_id;
  PERFORM create_system_notification(v_booking.tenant_id,NULL,'Demande de prolongation de séjour',coalesce(v_client_name,'Client')||' · Chambre '||coalesce(v_room_number,'')||' · départ souhaité le '||to_char(v_request.requested_check_out_date,'DD/MM/YYYY')||' ('||(v_request.requested_check_out_date-v_booking.check_out_date)||' nuit(s) de plus)'||CASE WHEN v_request.message IS NOT NULL THEN ' · « '||v_request.message||' »' ELSE '' END,'info','/dashboard/bookings');
  RETURN jsonb_build_object('ok',true,'id',v_request.id,'requested_check_out_date',v_request.requested_check_out_date,'status',v_request.status);
END;
$function$;

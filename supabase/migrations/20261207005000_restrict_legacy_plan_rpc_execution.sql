-- Keep legacy plan checks private. Trigger execution does not require client RPC grants.
REVOKE ALL ON FUNCTION public.check_advanced_accounting_access() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_hr_module_access() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_permanent_boost_plan() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_express_boost_plan() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_accommodations_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_rooms_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_system_accounts_limit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_plan_limits(uuid) FROM PUBLIC, anon, authenticated;

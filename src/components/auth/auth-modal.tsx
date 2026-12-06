"use client";

import { useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { X, Lock, UserPlus, Loader2, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { PasswordStrength } from "./password-strength";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** URL de redirection après authentification réussie (pour reprendre le parcours demandé) */
  next?: string;
}

export function AuthModal({ open, onClose, next = "/" }: AuthModalProps) {
  const { lang } = useLanguage();
  const router = useRouter();
  const t = lang === "fr" ? {
    emailRequired: "L’email est requis", emailInvalid: "Adresse email invalide",
    passwordRequired: "Le mot de passe est requis", passwordMinLength: "6 caractères minimum",
    confirmRequired: "Veuillez confirmer le mot de passe", passwordsMismatch: "Les mots de passe ne correspondent pas",
    acceptTermsRequired: "Vous devez accepter les conditions générales",
    loginError: "Impossible de vous connecter. Réessayez.", signUpError: "L’inscription a échoué. Réessayez.",
    googleAuthError: "La connexion Google a échoué.", signIn: "Connexion", signUp: "Inscription",
    managerSpace: "Espace Gestion", email: "Email", password: "Mot de passe", rememberMe: "Se souvenir de moi",
    forgotPassword: "Mot de passe oublié ?", signing: "Connexion...", loginBtn: "Se connecter", or: "ou",
    signInWith: "Continuer avec Google", createAccount: "Créer votre compte",
    confirmPassword: "Confirmer le mot de passe", acceptTerms: "J’accepte les", terms: "CGU",
    creating: "Création...", signUpBtn: "Créer mon compte", noCardRequired: "Aucune carte bancaire demandée",
    signUpWith: "S’inscrire avec Google", privateInfo: "Vos informations restent confidentielles et sécurisées."
  } : {
    emailRequired: "Email is required", emailInvalid: "Invalid email address",
    passwordRequired: "Password is required", passwordMinLength: "At least 6 characters",
    confirmRequired: "Please confirm the password", passwordsMismatch: "Passwords do not match",
    acceptTermsRequired: "You must accept the terms and conditions",
    loginError: "Unable to sign in. Please try again.", signUpError: "Sign up failed. Please try again.",
    googleAuthError: "Google sign in failed.", signIn: "Sign in", signUp: "Sign up",
    managerSpace: "Management Space", email: "Email", password: "Password", rememberMe: "Remember me",
    forgotPassword: "Forgot password?", signing: "Signing in...", loginBtn: "Sign in", or: "or",
    signInWith: "Continue with Google", createAccount: "Create your account",
    confirmPassword: "Confirm password", acceptTerms: "I accept the", terms: "Terms",
    creating: "Creating...", signUpBtn: "Create my account", noCardRequired: "No credit card required",
    signUpWith: "Sign up with Google", privateInfo: "Your information stays private and secure."
  };
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [humanCheck, setHumanCheck] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  const validateEmailLive = useCallback((value: string) => {
    if (!value) {
      setErrors((e) => ({ ...e, email: t.emailRequired }));
    } else if (!isValidEmail(value)) {
      setErrors((e) => ({ ...e, email: t.emailInvalid }));
    } else {
      setErrors((e) => {
        const nextErrors = { ...e };
        delete nextErrors.email;
        return nextErrors;
      });
    }
  }, [t]);

  const validatePasswordLive = useCallback((value: string) => {
    if (!value) {
      setErrors((e) => ({ ...e, password: t.passwordRequired }));
    } else if (value.length < 6) {
      setErrors((e) => ({ ...e, password: t.passwordMinLength }));
    } else {
      setErrors((e) => {
        const nextErrors = { ...e };
        delete nextErrors.password;
        return nextErrors;
      });
    }
  }, [t]);

  const validateConfirmLive = useCallback((value: string) => {
    if (!value) {
      setErrors((e) => ({ ...e, confirmPassword: t.confirmRequired }));
    } else if (value !== password) {
      setErrors((e) => ({ ...e, confirmPassword: t.passwordsMismatch }));
    } else {
      setErrors((e) => {
        const nextErrors = { ...e };
        delete nextErrors.confirmPassword;
        return nextErrors;
      });
    }
  }, [password, t]);

  if (!open) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    // Validation synchrone (state setErrors est asynchrone : on calcule ici)
    const fieldErrors: Record<string, string> = {};
    if (!email) fieldErrors.email = t.emailRequired;
    else if (!isValidEmail(email)) fieldErrors.email = t.emailInvalid;
    if (!password) fieldErrors.password = t.passwordRequired;
    else if (password.length < 6) fieldErrors.password = t.passwordMinLength;
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrors({ form: error.message });
        setLoading(false);
        return;
      }
      // Success - redirect to next
      router.push(next);
      router.refresh();
    } catch (err) {
      console.error("Login error:", err);
      setErrors({ form: t.loginError });
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    const fieldErrors: Record<string, string> = {};
    if (!email) fieldErrors.email = t.emailRequired;
    else if (!isValidEmail(email)) fieldErrors.email = t.emailInvalid;
    if (!password) fieldErrors.password = t.passwordRequired;
    else if (password.length < 6) fieldErrors.password = t.passwordMinLength;
    if (!confirmPassword) fieldErrors.confirmPassword = t.confirmRequired;
    else if (confirmPassword !== password) fieldErrors.confirmPassword = t.passwordsMismatch;
    if (!agreeTerms) fieldErrors.form = t.acceptTermsRequired;
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        },
      });
      if (error) {
        setErrors({ form: error.message });
        setLoading(false);
        return;
      }
      // Success - redirect to next (Supabase handles email verification flow)
      router.push(next);
      router.refresh();
    } catch (err) {
      console.error("Sign up error:", err);
      setErrors({ form: t.signUpError });
      setLoading(false);
    }
  }

  async function handleGoogleAuth(isSignup = false) {
    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}&google_signup=${isSignup}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        console.error("Google auth error:", error);
        setErrors({ form: t.googleAuthError });
        setLoading(false);
      }
    } catch (err) {
      console.error("Google auth error:", err);
      setErrors({ form: t.googleAuthError });
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="bg-white dark:bg-[#1a1a1a] w-full sm:max-w-[400px] sm:rounded-3xl rounded-t-3xl shadow-2xl border border-slate-200 dark:border-[#333333] max-h-[85vh] sm:max-h-[92vh] overflow-y-auto animate-slide-up"
        style={{ WebkitOverflowScrolling: "touch" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div />
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2e2e2e] transition-colors"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex bg-slate-100 dark:bg-[#262626] p-1.5 rounded-2xl mb-5 border border-slate-200 dark:border-[#333333]" role="tablist">
            <button
              onClick={() => setMode("login")}
              className={`flex-1 py-3 px-3 text-sm font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 ${
                mode === "login"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/25 ring-1 ring-blue-400/30"
                  : "text-slate-500 dark:text-[#a0a0a0]"
              }`}
              role="tab"
              aria-selected={mode === "login"}
            >
              <Lock className="w-3.5 h-3.5" />{t.signIn}
            </button>
            <button
              onClick={() => setMode("signup")}
              className={`flex-1 py-3 px-3 text-sm font-bold rounded-xl transition-all duration-300 flex items-center justify-center gap-2 ${
                mode === "signup"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/25 ring-1 ring-blue-400/30"
                  : "text-slate-500 dark:text-[#a0a0a0]"
              }`}
              role="tab"
              aria-selected={mode === "signup"}
            >
              <UserPlus className="w-3.5 h-3.5" />{t.signUp}
            </button>
          </div>
          {mode === "login" && (
            <div className="space-y-3">
              <h2 id="auth-modal-title" className="text-lg font-black text-slate-900 dark:text-[#e8e8e8] tracking-tight">
                {t.managerSpace}
              </h2>
              <form onSubmit={handleLogin} className="space-y-2.5 mt-2" noValidate>
                <div>
                  <label htmlFor="m-login-email" className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#a0a0a0] mb-1">
                    {t.email}
                  </label>
                  <input
                    id="m-login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); validateEmailLive(e.target.value); }}
                    placeholder="contact@sejoura.com"
                    className={`w-full px-3.5 py-3 rounded-xl border bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#e8e8e8] text-xs outline-none focus:border-blue-600 transition-all ${
                      errors.email ? "border-red-400 dark:border-red-500" : "border-slate-200 dark:border-[#404040]"
                    }`}
                  />
                  {errors.email && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="m-login-password" className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#a0a0a0] mb-1">
                    {t.password}
                  </label>
                  <div className="relative">
                    <input
                      id="m-login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); validatePasswordLive(e.target.value); }}
                      placeholder="••••••••"
                      className={`w-full px-3.5 py-3 pr-10 rounded-xl border bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#e8e8e8] text-xs outline-none focus:border-blue-600 transition-all ${
                        errors.password ? "border-red-400 dark:border-red-500" : "border-slate-200 dark:border-[#404040]"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-[#e8e8e8]"
                      aria-label="Afficher"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{errors.password}</p>}
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 pb-1">
                  <label className="flex items-center text-slate-500 dark:text-[#a0a0a0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 mr-1.5 w-3.5 h-3.5 cursor-pointer"
                    />
                    {t.rememberMe}
                  </label>
                  <a href="/auth/forgot-password" className="text-blue-500 font-bold hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
                    {t.forgotPassword}
                  </a>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all text-xs tracking-wide disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (<><Loader2 className="w-4 h-4 animate-spin" />{t.signing}</>) : t.loginBtn}
                </button>
              </form>
              <div className="relative my-3">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 dark:border-[#404040]" /></div>
                <div className="relative flex justify-center"><span className="px-3 bg-white dark:bg-[#1a1a1a] text-slate-400 dark:text-[#8a8a8a] text-[10px] font-medium">{t.or}</span></div>
              </div>
              <button
                type="button"
                onClick={() => handleGoogleAuth(false)}
                disabled={loading}
                className="w-full py-3.5 rounded-xl border border-slate-200 dark:border-[#404040] bg-white dark:bg-[#262626] text-slate-700 dark:text-[#c0c0c0] font-medium shadow-sm hover:shadow-md hover:bg-slate-50 dark:hover:bg-[#333333] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 text-xs"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                )}
                {t.signInWith}
              </button>
            </div>
          )}
          {mode === "signup" && (
            <div className="space-y-3">
              <h2 id="auth-modal-title" className="text-lg font-black text-slate-900 dark:text-[#e8e8e8] tracking-tight">
                {t.createAccount}
              </h2>
              <form onSubmit={handleSignUp} className="space-y-2 mt-2" noValidate>
                <p className="text-[11px] text-slate-500 dark:text-[#a0a0a0]">
                  {lang === "fr" ? "Étape 1 sur 2 — créez votre compte, puis configurez votre établissement." : "Step 1 of 2 — create your account, then set up your establishment."}
                </p>
                <div>
                  <label htmlFor="m-signup-email" className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#a0a0a0] mb-1">
                    {t.email}
                  </label>
                  <input
                    id="m-signup-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); validateEmailLive(e.target.value); }}
                    placeholder="contact@sejoura.com"
                    className={`w-full px-3.5 py-3 rounded-xl border bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#e8e8e8] text-xs outline-none focus:border-blue-600 transition-all ${
                      errors.email ? "border-red-400 dark:border-red-500" : "border-slate-200 dark:border-[#404040]"
                    }`}
                  />
                  {errors.email && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="m-signup-password" className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#a0a0a0] mb-1">
                    {t.password}
                  </label>
                  <div className="relative">
                    <input
                      id="m-signup-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); validatePasswordLive(e.target.value); }}
                      placeholder="••••••••"
                      className={`w-full px-3.5 py-3 pr-10 rounded-xl border bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#e8e8e8] text-xs outline-none focus:border-blue-600 transition-all ${
                        errors.password ? "border-red-400 dark:border-red-500" : "border-slate-200 dark:border-[#404040]"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-[#e8e8e8]"
                      aria-label="Afficher"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{errors.password}</p>}
                  <PasswordStrength password={password} />
                </div>
                <div>
                  <label htmlFor="m-signup-confirm" className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-[#a0a0a0] mb-1">
                    {t.confirmPassword}
                  </label>
                  <input
                    id="m-signup-confirm"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); validateConfirmLive(e.target.value); }}
                    placeholder="••••••••"
                    className={`w-full px-3.5 py-3 rounded-xl border bg-slate-50 dark:bg-[#262626] text-slate-800 dark:text-[#e8e8e8] text-xs outline-none focus:border-blue-600 transition-all ${
                      errors.confirmPassword ? "border-red-400 dark:border-red-500" : "border-slate-200 dark:border-[#404040]"
                    }`}
                  />
                  {errors.confirmPassword && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{errors.confirmPassword}</p>}
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer group pt-1">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 dark:border-[#505050] text-blue-600 focus:ring-blue-500 bg-white dark:bg-[#262626]"
                  />
                  <span className="text-[11px] text-slate-600 dark:text-[#a0a0a0]">
                    {t.acceptTerms}{" "}
                    <a href="/cgu" className="text-blue-600 dark:text-blue-400 underline underline-offset-2">{t.terms}</a>
                    <span className="text-slate-400"> · </span>
                    <a href="/politique-confidentialite" className="text-blue-600 dark:text-blue-400 underline underline-offset-2">
                      {lang === "fr" ? "Confidentialité" : "Privacy"}
                    </a>
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={humanCheck}
                    onChange={(e) => setHumanCheck(e.target.checked)}
                    className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 dark:border-[#505050] text-blue-600 focus:ring-blue-500 bg-white dark:bg-[#262626]"
                  />
                  <span className="text-[11px] text-slate-600 dark:text-[#a0a0a0]">
                    {lang === "fr" ? "Je confirme que je ne suis pas un robot." : "I confirm I am not a robot."}
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-1 py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all text-xs tracking-wide disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (<><Loader2 className="w-4 h-4 animate-spin" />{t.creating}</>) : t.signUpBtn}
                </button>
                <p className="text-center text-[10px] text-slate-500 dark:text-[#a0a0a0] font-medium">{t.noCardRequired}</p>
              </form>
              <div className="relative my-3">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 dark:border-[#404040]" /></div>
                <div className="relative flex justify-center"><span className="px-3 bg-white dark:bg-[#1a1a1a] text-slate-400 dark:text-[#8a8a8a] text-[10px] font-medium">{t.or}</span></div>
              </div>
              <button
                type="button"
                onClick={() => handleGoogleAuth(true)}
                disabled={loading}
                className="w-full py-3.5 rounded-xl border border-slate-200 dark:border-[#404040] bg-white dark:bg-[#262626] text-slate-700 dark:text-[#c0c0c0] font-medium shadow-sm hover:shadow-md hover:bg-slate-50 dark:hover:bg-[#333333] disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 text-xs"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                  </svg>
                )}
                {t.signUpWith}
              </button>
            </div>
          )}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#333333] text-center">
            <p className="text-[10px] text-slate-500 dark:text-[#a0a0a0] font-bold">
              <Lock className="w-3 h-3 text-slate-300 dark:text-[#666666] inline mr-1" />{t.privateInfo}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
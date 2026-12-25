import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  Sun,
  Moon,
  CheckSquare,
  Flag,
  Trophy,
  Bell,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { authApi } from '../services/apiClient';

export default function AuthScreen({ ui, isDark, theme, setTheme, initialError, onAuthenticated }) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [registerStep, setRegisterStep] = useState(1); // 1 = request OTP, 2 = verify OTP
  const [forgotStep, setForgotStep] = useState(1); // 1 = request OTP, 2 = verify & reset

  const [authForm, setAuthForm] = useState({ fullName: '', email: '', password: '' });
  const [registerOtpCode, setRegisterOtpCode] = useState('');
  const [seedDemoData, setSeedDemoData] = useState(true);
  const [devOtpBanner, setDevOtpBanner] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [resetForm, setResetForm] = useState({ code: '', newPassword: '', confirmPassword: '' });
  const [authError, setAuthError] = useState(initialError || '');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showResetNewPwd, setShowResetNewPwd] = useState(false);
  const [showResetConfirmPwd, setShowResetConfirmPwd] = useState(false);

  useEffect(() => {
    if (initialError) setAuthError(initialError);
  }, [initialError]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const switchMode = (mode) => {
    setAuthMode(mode);
    setRegisterStep(1);
    setForgotStep(1);
    setAuthError('');
    setAuthNotice('');
    setDevOtpBanner('');
    setRegisterOtpCode('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const email = authForm.email.trim().toLowerCase();
    const password = authForm.password;
    if (!email || !password) {
      setAuthError('Please enter your email and password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await authApi.login({ email, password });
      setAuthForm({ fullName: '', email: '', password: '' });
      onAuthenticated(res);
    } catch (err) {
      setAuthError(err?.message || 'Could not sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestRegisterOtp = async (e) => {
    e?.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const fullName = authForm.fullName.trim();
    const email = authForm.email.trim().toLowerCase();
    const password = authForm.password;

    if (!fullName || !email || !password) {
      setAuthError('Please enter your full name, email, and password.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    try {
      const res = await authApi.requestRegisterOtp({ fullName, email, password });
      setRegisterStep(2);
      setRegisterOtpCode('');
      setResendCooldown(res.cooldownSeconds || 60);
      setDevOtpBanner(res.devOtp || '');
      setAuthNotice(res.message || 'Verification OTP sent! Valid for 10 minutes.');
    } catch (err) {
      if (err?.data?.retryAfterSeconds) {
        setResendCooldown(Number(err.data.retryAfterSeconds));
      }
      setAuthError(err?.message || 'Could not send verification OTP.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyRegisterOtp = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const email = authForm.email.trim().toLowerCase();
    const code = registerOtpCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setAuthError('Please enter the 6-digit numeric OTP code.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await authApi.verifyRegisterOtp({ email, code, seedDemoData });
      setAuthForm({ fullName: '', email: '', password: '' });
      setRegisterOtpCode('');
      setDevOtpBanner('');
      onAuthenticated(res);
    } catch (err) {
      setAuthError(err?.message || 'OTP verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRequestForgotOtp = async (e) => {
    e?.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const email = authForm.email.trim().toLowerCase();
    if (!email) {
      setAuthError('Please enter your registered email address.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await authApi.requestForgotOtp({ email });
      setForgotStep(2);
      setResetForm({ code: '', newPassword: '', confirmPassword: '' });
      setResendCooldown(res.cooldownSeconds || 60);
      setDevOtpBanner(res.devOtp || '');
      setAuthNotice(res.message || 'Reset OTP generated (valid for 10 minutes).');
    } catch (err) {
      if (err?.data?.retryAfterSeconds) {
        setResendCooldown(Number(err.data.retryAfterSeconds));
      }
      setAuthError(err?.message || 'Could not send reset OTP.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const email = authForm.email.trim().toLowerCase();
    const { code, newPassword, confirmPassword } = resetForm;
    if (!/^\d{6}$/.test(code.trim())) {
      setAuthError('Please enter the 6-digit reset OTP code.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await authApi.resetPassword({
        email,
        code: code.trim(),
        newPassword,
      });
      setForgotStep(1);
      setAuthMode('login');
      setDevOtpBanner('');
      setResetForm({ code: '', newPassword: '', confirmPassword: '' });
      setAuthForm((f) => ({ ...f, password: '' }));
      setAuthNotice(res.message || 'Password reset! Please sign in with your new password.');
    } catch (err) {
      setAuthError(err?.message || 'Could not reset password.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className={`min-h-dvh relative flex items-center justify-center p-4 sm:p-6 overflow-x-hidden transition-colors duration-300 ${ui.shell}`}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className={`absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full blur-[120px] animate-float-slow ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-300/35'}`} />
        <div className={`absolute bottom-0 -right-32 w-[480px] h-[480px] rounded-full blur-[120px] animate-float-slow ${isDark ? 'bg-fuchsia-600/15' : 'bg-violet-300/30'}`} />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Product Positioning Panel */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="lg:col-span-6 space-y-5 text-center lg:text-left px-2"
        >
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border bg-indigo-500/10 border-indigo-400/25 text-indigo-500 dark:text-indigo-400 text-xs font-bold">
            <Lock className="w-3.5 h-3.5" />
            <span>LockIn · Daily Personal Progress Tracker</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.12]">
            Pin daily{' '}
            <span className="bg-gradient-to-r from-emerald-500 via-indigo-500 to-violet-500 bg-clip-text text-transparent">
              Habits
            </span>
            , timed{' '}
            <span className="bg-gradient-to-r from-violet-500 to-fuchsia-500 bg-clip-text text-transparent">
              Challenges
            </span>{' '}
            &amp; Tasks.
          </h1>
          <p className={`text-sm leading-relaxed max-w-lg mx-auto lg:mx-0 ${ui.textMuted}`}>
            Your tactile whiteboard Daily Personal Progress Tracker across mobile and desktop — organize sticky notes for
            routines, sprints, and checklists.
          </p>

          <div className="grid grid-cols-2 gap-3.5 max-w-lg mx-auto lg:mx-0 pt-1">
            {[
              { icon: CheckSquare, label: 'Pinned Habits & Tasks', sub: 'Sticky board, streaks & heatmaps', tint: isDark ? 'bg-emerald-500/15 border-emerald-400/30' : 'bg-[#bbf7d0] border-emerald-300', iconColor: 'text-emerald-600 dark:text-emerald-300', tilt: -1.5 },
              { icon: Flag, label: 'Timed Challenges', sub: 'Day, week & month sprints', tint: isDark ? 'bg-violet-500/15 border-violet-400/30' : 'bg-[#e9d5ff] border-purple-300', iconColor: 'text-violet-600 dark:text-violet-300', tilt: 1.4 },
              { icon: Trophy, label: 'Trophy Achievements', sub: 'Auto-collected milestones', tint: isDark ? 'bg-amber-500/15 border-amber-400/30' : 'bg-[#fef08a] border-amber-300', iconColor: 'text-amber-600 dark:text-amber-300', tilt: 1.1 },
              { icon: Bell, label: 'In-App Reminders', sub: 'Live alerts + LockIn AI', tint: isDark ? 'bg-sky-500/15 border-sky-400/30' : 'bg-[#bae6fd] border-sky-300', iconColor: 'text-sky-600 dark:text-sky-300', tilt: -1.2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.label}
                  initial={{ rotate: item.tilt }}
                  whileHover={{ rotate: 0, y: -3 }}
                  className={`rounded-2xl border p-3.5 text-left transition-shadow ${item.tint} ${isDark ? 'sticky-paper-shadow-dark' : 'sticky-paper-shadow-light'}`}
                >
                  <div className={`w-8 h-8 rounded-xl bg-black/5 dark:bg-white/10 flex items-center justify-center mb-2 ${item.iconColor}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-extrabold">{item.label}</p>
                  <p className={`font-hand text-sm mt-0.5 leading-snug ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{item.sub}</p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Auth Card */}
        <div className={`lg:col-span-6 w-full max-w-md mx-auto rounded-[32px] border p-7 sm:p-8 shadow-2xl space-y-5 ${ui.card}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/35">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
                  LockIn
                </h2>
                <p className={`text-[11px] font-medium ${ui.textMuted}`}>Daily Personal Progress Tracker</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              className={`w-9 h-9 rounded-full border flex items-center justify-center ${ui.cardSoft}`}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>
          </div>

          <div>
            <h3 className="text-2xl font-extrabold tracking-tight">
              {authMode === 'register'
                ? registerStep === 1
                  ? 'Create your account'
                  : 'Verify your email OTP'
                : authMode === 'forgot'
                  ? forgotStep === 1
                    ? 'Reset your password'
                    : 'Verify OTP & new password'
                  : 'Welcome back'}
            </h3>
            <p className={`text-xs mt-1 leading-relaxed ${ui.textMuted}`}>
              {authMode === 'register'
                ? registerStep === 1
                  ? 'Step 1 of 2: Enter your details to receive a 6-digit verification OTP.'
                  : `Step 2 of 2: Enter the 6-digit OTP sent to ${authForm.email.trim().toLowerCase()}.`
                : authMode === 'forgot'
                  ? 'Recover your account securely with a 6-digit OTP (expires in 10 minutes).'
                  : ''}
            </p>
          </div>

          {authMode !== 'forgot' && (
            <div className={`grid grid-cols-2 p-1 rounded-2xl border ${ui.cardSoft}`}>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${authMode === 'login' ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md' : ui.textMuted
                  }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-xl text-xs font-bold transition-all ${authMode === 'register' ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md' : ui.textMuted
                  }`}
              >
                Register (OTP)
              </button>
            </div>
          )}

          {/* SIGN IN FORM */}
          {authMode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Email Address</label>
                <div className="relative">
                  <Mail className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type="email"
                    required
                    value={authForm.email}
                    onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="you@example.com"
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`text-[11px] font-bold ${ui.textMuted}`}>Password</label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-[11px] font-bold text-indigo-400 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type={showAuthPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={authForm.password}
                    onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Enter your password"
                    className={`w-full h-11 pl-10 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((v) => !v)}
                    aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg ${ui.textMuted} hover:text-indigo-400`}
                  >
                    {showAuthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authNotice && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-400">
                  {authNotice}
                </div>
              )}
              {authError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white text-sm font-bold shadow-lg shadow-indigo-500/30 active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {authBusy ? 'Signing in...' : 'Sign In to LockIn'}
              </button>
            </form>
          )}

          {/* REGISTER STEP 1 */}
          {authMode === 'register' && registerStep === 1 && (
            <form onSubmit={handleRequestRegisterOtp} className="space-y-3.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Full Name</label>
                <div className="relative">
                  <User className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type="text"
                    required
                    value={authForm.fullName}
                    onChange={(e) => setAuthForm((f) => ({ ...f, fullName: e.target.value }))}
                    placeholder="e.g., Aarav Patel"
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Email Address (Unique ID)</label>
                <div className="relative">
                  <Mail className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type="email"
                    required
                    value={authForm.email}
                    onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="you@example.com"
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Password</label>
                <div className="relative">
                  <Lock className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type={showAuthPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={authForm.password}
                    onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className={`w-full h-11 pl-10 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((v) => !v)}
                    aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg ${ui.textMuted} hover:text-indigo-400`}
                  >
                    {showAuthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white text-sm font-bold shadow-lg shadow-indigo-500/30 active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {authBusy ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {/* REGISTER STEP 2 */}
          {authMode === 'register' && registerStep === 2 && (
            <form onSubmit={handleVerifyRegisterOtp} className="space-y-3.5">
              {devOtpBanner && (
                <div className="rounded-2xl bg-indigo-500/15 border border-indigo-400/40 px-4 py-3 text-center space-y-1.5">
                  <p className="text-[11px] font-semibold text-indigo-300">Instant Verification OTP (valid 10 min)</p>
                  <p className="text-2xl font-extrabold tracking-[0.28em] text-indigo-400">{devOtpBanner}</p>
                  <p className={`text-[10px] ${ui.textMuted}`}>
                    No email server configured — OTP is shown directly here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setRegisterOtpCode(devOtpBanner)}
                    className="mt-1 px-3 py-1 rounded-full bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-[11px] font-bold transition-colors"
                  >
                    Use this OTP
                  </button>
                </div>
              )}

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>6-Digit Verification OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={registerOtpCode}
                  onChange={(e) => setRegisterOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  className={`w-full h-11 px-4 rounded-xl border text-center text-base font-mono font-bold tracking-[0.35em] focus:outline-none ${ui.input}`}
                />
              </div>

              <label className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer ${ui.cardSoft}`}>
                <input
                  type="checkbox"
                  checked={seedDemoData}
                  onChange={(e) => setSeedDemoData(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                <span className="text-xs font-semibold">
                  Include starter sample habits &amp; challenges (you can clear or edit anytime)
                </span>
              </label>

              {authNotice && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-400">
                  {authNotice}
                </div>
              )}
              {authError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold shadow-lg disabled:opacity-60"
              >
                {authBusy ? 'Verifying OTP...' : 'Verify OTP & Start Tracking'}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || authBusy}
                  onClick={handleRequestRegisterOtp}
                  className="text-xs font-bold text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => { setRegisterStep(1); setAuthError(''); setAuthNotice(''); }}
                  className={`text-xs font-bold ${ui.textMuted} hover:underline`}
                >
                  Edit details
                </button>
              </div>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 1 */}
          {authMode === 'forgot' && forgotStep === 1 && (
            <form onSubmit={handleRequestForgotOtp} className="space-y-3.5">
              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Registered Email Address</label>
                <div className="relative">
                  <Mail className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${ui.textMuted}`} />
                  <input
                    type="email"
                    required
                    value={authForm.email}
                    onChange={(e) => setAuthForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="you@example.com"
                    className={`w-full h-11 pl-10 pr-4 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                </div>
              </div>
              {authError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-lg disabled:opacity-60"
              >
                {authBusy ? 'Sending OTP...' : 'Send Password Reset OTP'}
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`w-full text-xs font-bold py-2 ${ui.textMuted} hover:underline`}
              >
                Back to Sign In
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD STEP 2 */}
          {authMode === 'forgot' && forgotStep === 2 && (
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              {devOtpBanner && (
                <div className="rounded-2xl bg-indigo-500/15 border border-indigo-400/40 px-4 py-3 text-center space-y-1.5">
                  <p className="text-[11px] font-semibold text-indigo-300">Instant Reset OTP (valid 10 min)</p>
                  <p className="text-2xl font-extrabold tracking-[0.28em] text-indigo-400">{devOtpBanner}</p>
                  <p className={`text-[10px] ${ui.textMuted}`}>
                    No email server configured — OTP is shown directly here.
                  </p>
                  <button
                    type="button"
                    onClick={() => setResetForm((f) => ({ ...f, code: devOtpBanner }))}
                    className="mt-1 px-3 py-1 rounded-full bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-[11px] font-bold transition-colors"
                  >
                    Use this OTP
                  </button>
                </div>
              )}

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>6-Digit Reset OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={resetForm.code}
                  onChange={(e) => setResetForm((f) => ({ ...f, code: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                  placeholder="Enter 6-digit OTP"
                  className={`w-full h-11 px-4 rounded-xl border text-center text-base font-mono font-bold tracking-[0.35em] focus:outline-none ${ui.input}`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>New Password</label>
                <div className="relative">
                  <input
                    type={showResetNewPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={resetForm.newPassword}
                    onChange={(e) => setResetForm((f) => ({ ...f, newPassword: e.target.value }))}
                    placeholder="Minimum 6 characters"
                    className={`w-full h-11 pl-4 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetNewPwd((v) => !v)}
                    aria-label={showResetNewPwd ? 'Hide password' : 'Show password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg ${ui.textMuted} hover:text-indigo-400`}
                  >
                    {showResetNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className={`block text-[11px] font-bold mb-1.5 ${ui.textMuted}`}>Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showResetConfirmPwd ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={resetForm.confirmPassword}
                    onChange={(e) => setResetForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                    placeholder="Re-enter new password"
                    className={`w-full h-11 pl-4 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetConfirmPwd((v) => !v)}
                    aria-label={showResetConfirmPwd ? 'Hide password' : 'Show password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg ${ui.textMuted} hover:text-indigo-400`}
                  >
                    {showResetConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authNotice && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-400">
                  {authNotice}
                </div>
              )}
              {authError && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold shadow-lg disabled:opacity-60"
              >
                {authBusy ? 'Resetting...' : 'Reset Password & Sign In'}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || authBusy}
                  onClick={handleRequestForgotOtp}
                  className="text-xs font-bold text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`text-xs font-bold ${ui.textMuted} hover:underline`}
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

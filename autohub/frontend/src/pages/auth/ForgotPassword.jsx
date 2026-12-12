import { ArrowLeft, KeyRound, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authApi } from "../../api/endpoints";
import Button from "../../components/ui/Button";
import Field, { Input } from "../../components/ui/Field";
import { homeFor, useAuth } from "../../context/AuthContext";
import { emailError } from "../../utils/validation";
import AuthShell from "./AuthShell";

/**
 * Forgot password in three steps:
 * 1. email -> a 6-digit code is emailed   2. enter the code   3. choose a new password (then logged in).
 */
export default function ForgotPassword() {
  const location = useLocation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState(location.state?.email || "");
  const [code, setCode] = useState("");
  const [info, setInfo] = useState(null); // { expiresInMinutes, resendAfterSeconds }
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const sent = (answer) => {
    setInfo(answer);
    setWait(answer.resendAfterSeconds);
    setCode("");
    setStep("code");
  };

  const titles = {
    email: ["Forgot password?", "Enter your account email and we'll send you a 6-digit code."],
    code: ["Check your email", `Enter the 6-digit code we sent to ${email}.`],
    password: ["Choose a new password", "Use at least 6 characters."],
  };

  return (
    <AuthShell title={titles[step][0]} subtitle={titles[step][1]}>
      <Steps step={step} />
      {step === "email" && <EmailStep email={email} setEmail={setEmail} onSent={sent} />}
      {step === "code" && (
        <CodeStep email={email} code={code} setCode={setCode} info={info} wait={wait}
          onResent={(answer) => { setWait(answer.resendAfterSeconds); toast.success("A new code is on its way"); }}
          onVerified={() => setStep("password")} onChangeEmail={() => setStep("email")} />
      )}
      {step === "password" && <PasswordStep email={email} code={code} onBadCode={() => setStep("code")} />}

      <p className="mt-6 text-center text-sm text-muted">
        <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-accent"><ArrowLeft className="h-4 w-4" /> Back to Login</Link>
      </p>
    </AuthShell>
  );
}

function Steps({ step }) {
  const order = ["email", "code", "password"];
  const current = order.indexOf(step);
  return (
    <ol className="mb-6 flex items-center gap-2 text-xs font-semibold" aria-label="Steps">
      {["Email", "Code", "New password"].map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${i <= current ? "bg-accent text-white" : "bg-surface text-muted ring-1 ring-line"}`}>{i + 1}</span>
          <span className={i <= current ? "text-ink" : "text-muted"}>{label}</span>
          {i < 2 && <span className="h-px flex-1 bg-line" />}
        </li>
      ))}
    </ol>
  );
}

function EmailStep({ email, setEmail, onSent }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const problem = emailError(email);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      onSent(await authApi.forgotPassword(email.trim()));
    } catch (err) {
      setError(err.fieldErrors?.email || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" error={error} required>
        <Input type="email" name="email" autoComplete="email" value={email} error={error} placeholder="you@gmail.com"
          onChange={(e) => { setEmail(e.target.value); setError(""); }} />
      </Field>
      <Button type="submit" size="lg" className="w-full" icon={MailCheck} loading={saving}>Send code</Button>
    </form>
  );
}

function CodeStep({ email, code, setCode, info, wait, onResent, onVerified, onChangeEmail }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError("Enter the 6-digit code from the email");
    setSaving(true);
    try {
      await authApi.verifyOtp(email.trim(), code);
      onVerified();
    } catch (err) {
      setError(err.fieldErrors?.code || err.message);
    } finally {
      setSaving(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      onResent(await authApi.forgotPassword(email.trim()));
      setCode("");
      setError("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="rounded-lg bg-surface p-3 text-xs text-muted">
        If an account exists for <strong className="text-ink">{email}</strong>, the code arrives in a minute or two
        (check the spam folder too). It is valid for {info?.expiresInMinutes || 10} minutes.
      </p>
      <Field label="6-digit code" error={error} required>
        <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} error={error}
          placeholder="••••••" className="text-center font-mono text-2xl tracking-[0.6em]"
          onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} />
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={saving}>Verify code</Button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onChangeEmail} className="font-semibold text-muted hover:text-accent">Use another email</button>
        <button type="button" onClick={resend} disabled={wait > 0 || resending} className="font-semibold text-accent disabled:text-muted">
          {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
        </button>
      </div>
    </form>
  );
}

function PasswordStep({ email, code, onBadCode }) {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    const problems = {};
    if (values.password.length < 6 || values.password.length > 64) problems.password = "Password must be 6-64 characters";
    if (values.confirm !== values.password) problems.confirm = "Passwords do not match";
    if (Object.keys(problems).length) return setErrors(problems);
    setSaving(true);
    try {
      const user = startSession(await authApi.resetPassword({ email: email.trim(), code, newPassword: values.password }));
      toast.success("Password changed - you are logged in");
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      if (err.fieldErrors?.newPassword) setErrors({ password: err.fieldErrors.newPassword });
      else {
        toast.error(err.message);
        if (/code/i.test(err.message)) onBadCode();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="New password" error={errors.password} required>
        <Input type="password" name="newPassword" autoComplete="new-password" value={values.password} onChange={set("password")} error={errors.password} />
      </Field>
      <Field label="Confirm new password" error={errors.confirm} required>
        <Input type="password" name="confirmPassword" autoComplete="new-password" value={values.confirm} onChange={set("confirm")} error={errors.confirm} />
      </Field>
      <Button type="submit" size="lg" className="w-full" icon={KeyRound} loading={saving}>Save new password</Button>
    </form>
  );
}

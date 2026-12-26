import { CircleAlert, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import logoDark from "../assets/logoDark.svg";
import logoLight from "../assets/logoLight.svg";
import { supabase } from "../supabase";

const inputClass = "min-h-11 w-full rounded-md border border-line bg-bg px-3 py-2 text-base text-fg aria-invalid:border-error-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg aria-invalid:focus-visible:outline-error-line read-only:cursor-wait";

export default function SignIn() {
  const [pending, setPending] = useState(false);
  const [signInError, setSignInError] = useState(null);
  const submitting = useRef(false);
  const invalidCredentials = signInError?.invalidCredentials;

  async function signIn(event) {
    event.preventDefault();
    if (submitting.current) return;

    const fields = new FormData(event.currentTarget);
    submitting.current = true;
    setSignInError(null);
    setPending(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: fields.get("email").trim(),
        password: fields.get("password"),
      });
      if (error) {
        if (error.code === "invalid_credentials") {
          setSignInError({ message: "The email or password is incorrect. Try again.", invalidCredentials: true });
        } else if (error.code === "email_not_confirmed") {
          setSignInError({ message: "Confirm your email, then try signing in again." });
        } else if (error.status === 429) {
          setSignInError({ message: "Too many sign-in attempts. Wait a moment and try again." });
        } else {
          setSignInError({ message: "Could not sign in. Please try again." });
        }
      }
    } catch {
      setSignInError({ message: "Could not connect. Check your connection and try again." });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <main className="min-h-0 min-w-0 overflow-y-auto">
      <div className="flex min-h-full flex-col py-6 sm:py-10">
        <div className="m-auto w-full max-w-sm rounded-lg border border-line bg-surface px-5 pt-6 pb-3 sm:px-6">
          <div className="mb-6 grid justify-items-center gap-3 text-center">
            <img src={logoDark} alt="" width="44" height="44" className="[.light_&]:hidden" />
            <img src={logoLight} alt="" width="44" height="44" className="hidden [.light_&]:block" />
            <h1 id="sign-in-title" className="text-xl font-semibold">Sign in to LOCK IN</h1>
          </div>
          <form
            onSubmit={signIn}
            aria-labelledby="sign-in-title"
            aria-describedby={signInError ? "sign-in-error" : undefined}
            className="grid gap-4 text-sm"
          >
            <label className="grid gap-1.5 font-medium">
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={invalidCredentials}
                aria-describedby={invalidCredentials ? "sign-in-error" : undefined}
                required
                readOnly={pending}
                className={inputClass}
              />
            </label>
            <label className="grid gap-1.5 font-medium">
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={invalidCredentials}
                aria-describedby={invalidCredentials ? "sign-in-error" : undefined}
                required
                readOnly={pending}
                className={inputClass}
              />
            </label>
            <div className="grid gap-2">
              <button
                type="submit"
                aria-disabled={pending}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-fg px-3 py-2 font-semibold text-bg aria-disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg"
              >
                {pending && <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />}
                {pending ? "Signing in…" : "Sign in"}
              </button>
              <span role="status" className="sr-only">{pending ? "Signing in…" : ""}</span>
              <p id="sign-in-error" role="alert" className="flex min-h-14 items-start gap-2 rounded-md px-2.5 py-2 text-sm leading-5 text-error not-empty:bg-error-surface">
                {signInError && <>
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {signInError.message}
                </>}
              </p>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}

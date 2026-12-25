import { useState } from "react";
import { supabase } from "../supabase";

const inputClass = "w-full rounded-md border border-line bg-bg px-3 py-2 text-fg";

export default function SignIn() {
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function signIn(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setErrorMessage("");
    setPending(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: fields.get("email").trim(),
        password: fields.get("password"),
      });
      if (error) setErrorMessage(error.message);
    } catch {
      setErrorMessage("Could not connect to Supabase. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto mt-8 w-full max-w-sm rounded-lg border border-line bg-surface p-5">
      <h1 className="mb-4 text-xl font-semibold">Sign in to LOCK IN</h1>
      <form onSubmit={signIn} className="grid gap-4 text-sm">
        <label className="grid gap-1">
          Email
          <input name="email" type="email" autoComplete="username" required className={inputClass} />
        </label>
        <label className="grid gap-1">
          Password
          <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </label>
        {errorMessage && <p role="alert">{errorMessage}</p>}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-fg px-3 py-2 font-semibold text-bg disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

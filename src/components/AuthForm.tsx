"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { login, signup, type AuthState } from "@/app/actions/auth";

export function AuthForm({ mode, next, demo }: { mode: "login" | "signup"; next?: string; demo?: boolean }) {
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const fill = (email: string, password: string) => {
    if (emailRef.current) emailRef.current.value = email;
    if (passwordRef.current) passwordRef.current.value = password;
  };
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  const nextQs = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next ?? "/"} />
      {mode === "signup" && (
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" required autoComplete="name" defaultValue={state?.fields?.name} className="field" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input ref={emailRef} id="email" name="email" type="email" required autoComplete="email" defaultValue={state?.fields?.email} className="field" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input ref={passwordRef} id="password" name="password" type="password" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} className="field" />
      </div>
      {demo && (
        <div className="flex flex-wrap gap-2">
          <span className="w-full text-[0.65rem] tracking-[0.2em] text-muted uppercase">Demo accounts</span>
          <button type="button" onClick={() => fill("reader@pagenook.in", "Reader@123")} className="chip hover:bg-gold/10">Use reader demo</button>
          <button type="button" onClick={() => fill("admin@pagenook.in", "Admin@123")} className="chip hover:bg-gold/10">Use admin demo</button>
        </div>
      )}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}{mode === "login" && demo && " Tip: use a demo button above — your browser may have autofilled an old password."}</p>}
      <button className="btn btn-gold w-full" disabled={pending}>{pending ? "One moment…" : mode === "login" ? "Sign in" : "Create account"}</button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>New to PageNook? <Link className="text-gold-light hover:underline" href={`/signup${nextQs}`}>Create an account</Link></>
        ) : (
          <>Already have an account? <Link className="text-gold-light hover:underline" href={`/login${nextQs}`}>Sign in</Link></>
        )}
      </p>
    </form>
  );
}

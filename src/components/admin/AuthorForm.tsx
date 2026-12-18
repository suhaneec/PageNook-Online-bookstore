"use client";

import { useActionState } from "react";
import { saveAuthor, type AdminState } from "@/app/actions/admin";

export function AuthorForm({ initial = {} }: { initial?: { id?: string; name?: string; bio?: string; born?: string | null; origin?: string | null } }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveAuthor, undefined);
  return (
    <form action={action} className="panel max-w-2xl space-y-5 p-6 md:p-8">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" required defaultValue={initial.name} className="field" />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="born">Born</label>
          <input id="born" name="born" defaultValue={initial.born ?? ""} placeholder="1906" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="origin">From</label>
          <input id="origin" name="origin" defaultValue={initial.origin ?? ""} placeholder="Madras (Chennai)" className="field" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="bio">Biography</label>
        <textarea id="bio" name="bio" required rows={5} maxLength={1000} defaultValue={initial.bio} className="field resize-none" />
      </div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button className="btn btn-gold" disabled={pending}>{pending ? "Saving…" : initial.id ? "Save author" : "Add author"}</button>
    </form>
  );
}

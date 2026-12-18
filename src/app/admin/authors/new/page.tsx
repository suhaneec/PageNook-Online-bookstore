import { requireAdmin } from "@/lib/auth";
import { AuthorForm } from "@/components/admin/AuthorForm";

export const metadata = { title: "Admin · New author" };

export default async function NewAuthor() {
  await requireAdmin();
  return (
    <>
      <h1 className="mb-8 font-display text-5xl">Add an author</h1>
      <AuthorForm />
    </>
  );
}

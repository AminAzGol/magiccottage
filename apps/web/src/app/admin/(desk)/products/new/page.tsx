import { AdminProductEditorPage } from "@/views/admin/AdminProductEditorPage";

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return <AdminProductEditorPage productId={null} copyFromId={from ?? null} />;
}

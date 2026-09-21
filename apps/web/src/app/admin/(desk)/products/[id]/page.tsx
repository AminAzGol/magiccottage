import { AdminProductEditorPage } from "@/views/admin/AdminProductEditorPage";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminProductEditorPage productId={id} copyFromId={null} />;
}

import { StatusPage } from "@/views/StatusPage";

export const metadata = { title: "متابعة الطلب" };

export default async function StatusRoute({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return <StatusPage initialRef={decodeURIComponent(ref)} />;
}

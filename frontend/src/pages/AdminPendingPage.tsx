export function AdminPendingPage({ title }: { title: string }) {
  return <section className="space-y-3">
    <h1 className="text-3xl font-medium">{title}</h1>
    <p className="text-stone-600">Chức năng này đang được chuẩn bị và chưa có thao tác nghiệp vụ.</p>
  </section>
}

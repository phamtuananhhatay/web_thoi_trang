import { Link } from 'react-router'

interface StatusPageProps {
  title: string
  message: string
}

export function StatusPage({ title, message }: StatusPageProps) {
  return (
    <section className="mx-auto max-w-xl space-y-5 py-16 text-center">
      <h1 className="text-3xl font-medium">{title}</h1>
      <p className="text-stone-600">{message}</p>
      <Link to="/" className="button">Về trang chủ</Link>
    </section>
  )
}

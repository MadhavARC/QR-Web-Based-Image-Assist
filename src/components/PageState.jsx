import { LoaderCircle } from 'lucide-react'

export default function PageState({ title, description, loading = false }) {
  return (
    <main className="page-state">
      {loading && <LoaderCircle className="spin" size={28} aria-hidden="true" />}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </main>
  )
}

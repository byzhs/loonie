import { PageHeader } from '@/components/ui'

export function Dashboard() {
  const today = new Date().toLocaleDateString('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  })

  return (
    <div className="page">
      <PageHeader title="Good to see you" subtitle={today} />
    </div>
  )
}

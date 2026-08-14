import { useMemo } from 'react'
import { Megaphone } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { useAnnouncements } from '../lib/queries'
import { formatDate } from '../lib/format'

export function Announcements() {
  const { data, isLoading, error } = useAnnouncements()

  const announcements = useMemo(
    () => [...(data ?? [])].sort((a, b) => (b.publish_date ?? '').localeCompare(a.publish_date ?? '')),
    [data],
  )

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-brand-navy">Announcements</h1>
        <p className="mt-0.5 text-sm text-gray-500">Notices and updates from building management.</p>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white p-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="mt-3 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-3/4" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load announcements. Please try again shortly.
        </p>
      )}

      {!isLoading && !error && announcements.length === 0 && (
        <EmptyState
          icon={Megaphone}
          title="No announcements"
          description="Building-wide notices will show up here when posted."
        />
      )}

      <div className="space-y-3">
        {!isLoading &&
          announcements.map((a) => (
            <Card key={a.name}>
              <div className="flex gap-3">
                <span className="h-fit shrink-0 rounded-lg bg-brand-orange/10 p-2 text-brand-orange">
                  <Megaphone className="h-5 w-5" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900">{a.title}</p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-gray-600">{a.message}</p>
                  <p className="mt-2 text-xs text-gray-400">{formatDate(a.publish_date)}</p>
                </div>
              </div>
            </Card>
          ))}
      </div>
    </div>
  )
}

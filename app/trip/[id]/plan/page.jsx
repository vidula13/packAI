import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import PlanToggle from '@/components/PlanToggle'
import GapReport from '@/components/GapReport'
import RegeneratePlanButton from '@/components/RegeneratePlanButton'

export default async function TripPlanPage({ params }) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

  const { id } = await params

  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (tripError || !trip) redirect('/trips')
  if (!trip.outfit_plan?.length) redirect(`/trip/${id}/wardrobe`)

  const { data: clothingItems } = await supabase
    .from('clothing_items')
    .select('id, photo_url, clothing_type, colors, formality')
    .eq('trip_id', id)
    .eq('user_id', user.id)

  const itemsMap = (clothingItems || []).reduce((map, item) => {
    map[item.id] = item
    return map
  }, {})

  const generatedAt = trip.plan_generated_at
    ? new Date(trip.plan_generated_at).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      })
    : null

  return (
    <main style={{ minHeight: '100vh', background: 'var(--sand)' }}>
      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.25rem 2rem',
        borderBottom: '1px solid var(--sand-dark)',
        background: 'var(--white)'
      }}>
        <Link href="/trips" style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: '1.25rem', fontWeight: 600,
          color: 'var(--clay)', textDecoration: 'none'
        }}>✦ PackAI</Link>
        <Link href={`/trip/${id}/wardrobe`} style={{
          fontSize: '0.85rem', color: 'var(--ink-muted)', textDecoration: 'none'
        }}>← Back to wardrobe</Link>
      </nav>

      <div style={{ maxWidth: '800px', margin: '0 auto', padding: '2rem' }}>

        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '2rem',
          gap: '1rem',
          flexWrap: 'wrap'
        }}>
          <div>
            <h1 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: '2rem', marginBottom: '0.3rem'
            }}>
              {trip.destination}
            </h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.85rem' }}>
              {trip.outfit_plan.length} outfits ·{' '}
              {new Set(trip.outfit_plan.map(o => o.date)).size} days
              {generatedAt && ` · Last generated ${generatedAt}`}
              {trip.outfit_plan_previous?.length > 0 && (
                <span style={{ marginLeft: '0.5rem', color: 'var(--clay)', fontSize: '0.8rem' }}>
                  · previous plan saved
                </span>
              )}
            </p>
          </div>
          <RegeneratePlanButton tripId={trip.id} />
        </div>

        {/* Plan with current/previous toggle */}
        <PlanToggle
          currentPlan={trip.outfit_plan}
          previousPlan={trip.outfit_plan_previous || []}
          itemsMap={itemsMap}
          weather={trip.weather || []}
        />

        {/* Gap analysis — only relevant for current plan */}
        <GapReport
          tripId={trip.id}
          existingAnalysis={trip.gap_analysis || null}
        />

      </div>
    </main>
  )
}
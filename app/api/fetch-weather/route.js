import { createClient } from '@/lib/supabase/server'
import { fetchTripWeather } from '@/lib/weather'
import { checkRateLimit } from '@/lib/rateLimit'

export async function POST(request) {
  try {
    const { tripId } = await request.json()

    if (!tripId) {
      return Response.json({ message: 'tripId is required' }, { status: 400 })
    }

    // Verify auth
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return Response.json({ message: 'Unauthorised' }, { status: 401 })
    }
    const verifiedUserId = user.id
    // ── Rate limit check ──────────────────────────────────────────────────────
    const rateCheck = await checkRateLimit(verifiedUserId, 'tag-clothing')
    if (!rateCheck.allowed) {
      return Response.json(
        { message: rateCheck.message },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit':     String(rateCheck.limit),
            'X-RateLimit-Used':      String(rateCheck.used),
            'X-RateLimit-Remaining': '0',
          }
        }
      )
    }

    // Fetch the trip — RLS ensures it belongs to this user
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('id, destination_lat, destination_lng, start_date, end_date')
      .eq('id', tripId)
      .eq('user_id', user.id)
      .single()

    if (tripError || !trip) {
      return Response.json({ message: 'Trip not found' }, { status: 404 })
    }

    // Destination coords are required for weather lookup.
    // They're set during trip creation via the popular destinations list or Nominatim geocoding.
    // If somehow missing, return a clear error rather than silently failing.
    if (!trip.destination_lat || !trip.destination_lng) {
      return Response.json(
        { message: 'Trip is missing location coordinates' },
        { status: 422 }
      )
    }

    // Fetch weather — handles forecast vs climate automatically
    const weather = await fetchTripWeather(
      trip.destination_lat,
      trip.destination_lng,
      trip.start_date,
      trip.end_date
    )

    // Save to DB
    const { error: updateError } = await supabase
      .from('trips')
      .update({ weather })
      .eq('id', tripId)

    if (updateError) {
      console.error('Weather save error:', updateError)
      return Response.json({ message: 'Failed to save weather data' }, { status: 500 })
    }

    return Response.json({ weather }, { status: 200 })

  } catch (error) {
    console.error('Fetch weather error:', error)
    return Response.json({ message: 'Something went wrong' }, { status: 500 })
  }
}
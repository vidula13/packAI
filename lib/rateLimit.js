import { createClient } from '@/lib/supabase/server'

const LIMITS = {
  'tag-clothing':  20,
  'generate-plan':  5,
  'analyse-gaps':   5,
  'fetch-weather': 10,
}

export async function checkRateLimit(userId, action) {
  const supabase = await createClient()
  const limit = LIMITS[action] || 10
  const today = new Date().toISOString().split('T')[0]
  const key = `${userId}:${action}:${today}`

  const { data, error } = await supabase
    .from('rate_limits')
    .select('count')
    .eq('key', key)
    .single()

  if (error && error.code !== 'PGRST116') {
    console.error('Rate limit check error:', error)
    return { allowed: true } // fail open on DB errors
  }

  const currentCount = data?.count || 0

  if (currentCount >= limit) {
    return {
      allowed: false,
      limit,
      used: currentCount,
      message: `Daily limit of ${limit} reached for ${action}. Resets at midnight.`
    }
  }

  await supabase
    .from('rate_limits')
    .upsert({
      key,
      user_id: userId,
      action,
      date: today,
      count: currentCount + 1,
    }, { onConflict: 'key' })

  return {
    allowed: true,
    limit,
    used: currentCount + 1,
    remaining: limit - currentCount - 1,
  }
}
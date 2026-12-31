import { createClient } from '@supabase/supabase-js'

let client

// Server only: uses the service role key, because fc_ tables have no public access.
export function fcDb() {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    })
  }
  return client
}

/** Return a query's data, or throw its error. */
export async function run(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

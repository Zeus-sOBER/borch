// GET /api/fc/league - players, draft, schedule, results and standings. Public.
import { fcDb } from '../../../lib/fc/db.js'
import { route } from '../../../lib/fc/http.js'
import { getLeague } from '../../../lib/fc/league.js'

export default route({ GET: () => getLeague(fcDb()) })

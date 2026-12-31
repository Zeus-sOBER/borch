// POST /api/fc/auth { pin | player_key } - check a login. Changes nothing.
import { authenticate } from '../../../lib/fc/auth.js'
import { route } from '../../../lib/fc/http.js'

export default route({ POST: body => authenticate(body) })

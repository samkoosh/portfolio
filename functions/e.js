// /e: analytics events from the site (src/track.js), saved to D1. See server/events.js.
import { logEvent } from '../server/events.js';
export const onRequest = ({ request, env }) => logEvent(request, env);

import { redirect } from 'next/navigation';

/**
 * /app is the address people type and the address a judge taps. It is not a
 * screen of its own: it goes to the first step of the run, which is where the
 * account is created and the camera is set up. A 307, matching production.
 */
export default function AppEntry() {
  redirect('/start/setup');
}

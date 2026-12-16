/**
 * Whether the stored run's rupee figures may be printed.
 *
 * They may not. The stored run is the one whose register we know to be wrong, and
 * two public pages were printing two different register values from it. Until the
 * rebuilt run lands, a page either shows no figure or shows the shape of the
 * arithmetic without the money. Regenerate the run, then flip this and nothing
 * else.
 */
export const RUN_TRUSTWORTHY = false;

/**
 * Match free-typed realm text against the realm list. Group Finder renders
 * cross-realm names without separators ("TwistingNether"), so compare with all
 * non-alphanumerics stripped.
 */
export const normRealm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function matchRealmSlug(
  realms: { slug: string; name: string }[] | undefined,
  input: string
): string | null {
  if (!input.trim() || !realms) return null
  const q = normRealm(input)
  if (!q) return null
  return (
    realms.find((r) => normRealm(r.slug) === q)?.slug ??
    realms.find((r) => normRealm(r.name) === q)?.slug ??
    realms.find((r) => normRealm(r.name).startsWith(q))?.slug ??
    null
  )
}

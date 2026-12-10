import { initials } from '../lib/people'

type Size = 'xs' | 'sm' | 'md' | 'lg'

/** A person's initials in a Cerulean-tint circle. The name beside it says who, so screen readers skip it. */
export function Initials({ name, size = 'md' }: { name: string; size?: Size }) {
  return (
    <span className={`initials initials-${size}`} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

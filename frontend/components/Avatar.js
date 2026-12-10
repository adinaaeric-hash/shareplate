import Photo from '@/components/Photo';

// Round profile picture: the user's photo if they set one, otherwise their initials.
export default function Avatar({ user, size = 'h-10 w-10', text = 'text-sm', initialsOnly = false }) {
  const initials = (user?.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  // an uploaded profile picture wins; otherwise the chosen demo photo (not for admins, and not where initials are wanted)
  const picture = user?.avatar_url || (user?.role !== 'ADMIN' && !initialsOnly ? user?.image_url : null);
  if (picture) {
    return <Photo src={picture} alt={user.name} className={`${size} rounded-full border-2 border-cream shadow-soft`} width={160} />;
  }
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-terracotta ${text} font-bold text-cream shadow-soft`}>
      {initials}
    </span>
  );
}

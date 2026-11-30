import { userInitials } from './initialsAvatarModel';
import '../../../assets/css/initials-avatar.css';

/** Decorative identity cue alongside the visible full name; never loads a profile image. */
export default function InitialsAvatar({ name, size = 'standard', className = '' }: {
  name?: string | null; size?: 'standard' | 'compact'; className?: string;
}) {
  return <span className={`initials-avatar${size === 'compact' ? ' initials-avatar-compact' : ''} ${className}`} aria-hidden="true">{userInitials(name)}</span>;
}

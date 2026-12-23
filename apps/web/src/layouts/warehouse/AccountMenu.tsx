import { useLanguage } from '@/i18n/useLanguage';
import type { UserDto } from '@warehouse/shared';
import { LogOut } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';

interface AccountMenuProps {
  user: UserDto;
  avatarSrc?: string;
  isLoggingOut: boolean;
  onLogout: () => void;
}

function getInitials(name: string, email: string): string {
  const words = name.split(/\s+/);
  const first = name ? words[0] : email;
  const last = words.length > 1 ? words.at(-1) : '';
  return (first.charAt(0) + (last?.charAt(0) ?? '')).toUpperCase();
}

export function AccountMenu({
  user,
  avatarSrc,
  isLoggingOut,
  onLogout,
}: AccountMenuProps) {
  const { t } = useLanguage();
  const name = user.name.trim();
  const initials = getInitials(name, user.email);
  const avatar = (
    <>
      {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
      <AvatarFallback className="bg-primary text-[inherit] font-semibold text-primary-foreground">
        {initials}
      </AvatarFallback>
    </>
  );

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`${t.account} — ${name || user.email}`}
        aria-haspopup="dialog"
        className="shrink-0 rounded-full outline-none transition-shadow hover:ring-4 hover:ring-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-expanded:ring-4 aria-expanded:ring-muted"
      >
        <Avatar aria-hidden="true" className="size-9 text-sm">
          {avatar}
        </Avatar>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-72 max-w-[calc(100vw-2rem)] gap-4 rounded-2xl p-4 shadow-lg"
      >
        <PopoverHeader className="items-center text-center">
          <Avatar aria-hidden="true" className="mb-2 size-14 text-xl">
            {avatar}
          </Avatar>
          <PopoverTitle className="max-w-full text-base font-semibold wrap-anywhere">
            {name || user.email}
          </PopoverTitle>
          {name && (
            <PopoverDescription className="max-w-full wrap-anywhere">
              {user.email}
            </PopoverDescription>
          )}
        </PopoverHeader>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full rounded-full"
          onClick={onLogout}
          disabled={isLoggingOut}
        >
          <LogOut aria-hidden="true" />
          {isLoggingOut ? t.signingOut : t.signOut}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { ChevronsUpDown, LogOut, User } from "lucide-react";

import { signOutUser } from "@/actions/auth";
import UserAvatar from "@/components/shared/UserAvatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserMenuProps {
  name: string | null;
  email: string | null;
  image: string | null;
}

// Matches DropdownMenuItem, which has no link variant.
const linkItemClass =
  "flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground [&_svg]:size-4";

export default function UserMenu({ name, email, image }: UserMenuProps) {
  const [signingOut, startSignOut] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="flex w-full items-center gap-3 rounded-md p-1.5 text-left transition-colors outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring data-popup-open:bg-sidebar-accent"
      >
        <UserAvatar name={name} email={email} image={image} className="size-9" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{name ?? email}</span>
          {name && email && (
            <span className="block truncate text-xs text-muted-foreground">{email}</span>
          )}
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">{email ?? name}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <Menu.LinkItem render={<Link href="/profile" />} closeOnClick className={linkItemClass}>
          <User />
          Profile
        </Menu.LinkItem>
        <DropdownMenuItem
          disabled={signingOut}
          onClick={() => startSignOut(() => signOutUser())}
        >
          <LogOut />
          {signingOut ? "Signing out..." : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

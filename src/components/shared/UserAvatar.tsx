import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface UserAvatarProps {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  className?: string;
}

// "Brad Traversy" -> "BT"; falls back to the email's first letter, then "?".
function getInitials(name?: string | null, email?: string | null) {
  const initials = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return (initials || email?.[0] || "?").toUpperCase();
}

export default function UserAvatar({ name, email, image, className }: UserAvatarProps) {
  return (
    <Avatar className={className}>
      {image && <AvatarImage src={image} alt={name ?? "User avatar"} />}
      <AvatarFallback className="font-medium text-foreground">
        {getInitials(name, email)}
      </AvatarFallback>
    </Avatar>
  );
}

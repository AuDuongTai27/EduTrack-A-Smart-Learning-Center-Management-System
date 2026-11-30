import type { CSSProperties } from "react";
import { useState } from "react";
import { isManagerDefaultAvatar } from "../../utils/centerManagerAvatar";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  className?: string;
  style?: CSSProperties;
  fallbackText?: string;
}

export default function UserAvatar({
  name,
  avatarUrl,
  className = "user-avatar",
  style,
  fallbackText,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const removeVietnameseTones = (text: string) => {
    return text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D");
  };

  const normalizedName = removeVietnameseTones(name || "");
  const words = normalizedName.trim().split(/\s+/).filter(Boolean);

  let initials = "?";

  if (words.length === 1) {
    initials = words[0].slice(0, 2);
  } else if (words.length > 1) {
    initials = words[0][0] + words[words.length - 1][0];
  }

  const source = avatarUrl?.trim();
  const showImage = Boolean(source && !isManagerDefaultAvatar(source) && source !== failedUrl);
  const displayInitials = (fallbackText || initials).toUpperCase();

  return (
    <div className={className} style={style}>
      {showImage ? (
        <img
          src={source}
          alt={name}
          className="user-avatar-img"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: "inherit" }}
          onError={() => setFailedUrl(source ?? null)}
        />
      ) : (
        displayInitials
      )}
    </div>
  );
}

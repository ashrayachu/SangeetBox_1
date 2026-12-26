import React, { useState } from "react";

// The user's picture, or their initial on a colour.
export default function Avatar({ user, size = "w-9 h-9", text = "text-sm" }) {
  const [broken, setBroken] = useState(false);
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();
  if (user?.image && !broken) {
    return <img src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className={`${size} rounded-full object-cover`} />;
  }
  return <span className={`${size} ${text} rounded-full bg-rani text-white font-semibold flex items-center justify-center`}>{initial}</span>;
}

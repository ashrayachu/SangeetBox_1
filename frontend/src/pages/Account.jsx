import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import client from "../api/client";
import { logout, selectIsAdmin, selectUser } from "../redux/slices/userAuth";
import Avatar from "../components/Avatar";

const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : null;
};

// Who's signed in, and how.
const Account = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const isAdmin = useSelector(selectIsAdmin);
  const details = useQuery({
    queryKey: ["me", user?.id],
    enabled: !!user,
    queryFn: () => client.get("/auth/me").then((r) => r.data?.user),
  });

  if (!user) {
    return (
      <p className="text-center py-24 text-neutral-400">
        <Link to="/login" className="text-white font-semibold underline underline-offset-4">Log in</Link> to see your account.
      </p>
    );
  }

  const info = details.data || user;
  const rows = [
    ["Name", info.name],
    ["Email", info.email],
    ["Signs in with", info.provider === "google" ? "Google" : info.provider === "email" ? "Email and password" : null],
    ["Member since", formatDate(info.createdAt)],
    ["Account type", isAdmin ? "Admin" : "Listener"],
  ].filter(([, value]) => value);

  return (
    <div className="min-h-full text-white">
      <div className="bg-gradient-to-b from-rani/40 to-black px-5 md:px-8 pt-12 pb-8 flex flex-col sm:flex-row sm:items-end gap-6">
        <Avatar user={info} size="w-32 h-32 md:w-40 md:h-40" text="text-5xl" />
        <div className="min-w-0">
          <p className="text-sm text-neutral-300">Account</p>
          <h1 className="font-display text-4xl md:text-6xl leading-tight break-words">{info.name}</h1>
        </div>
      </div>
      <div className="px-5 md:px-8 max-w-2xl">
        <dl className="divide-y divide-neutral-800 border-y border-neutral-800">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[9rem_1fr] gap-4 py-4">
              <dt className="text-neutral-400">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-3 mt-8">
          <Link to="/recent" className="px-5 py-2.5 rounded-full bg-neutral-800 hover:bg-neutral-700 font-semibold text-sm">
            Recently played
          </Link>
          <button onClick={() => dispatch(logout())} className="px-5 py-2.5 rounded-full border border-neutral-600 hover:border-white font-semibold text-sm">
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};

export default Account;

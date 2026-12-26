import React, { useState } from "react";
import { ChevronRight, Library, X } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { logout, selectUser } from "../redux/slices/userAuth";
import LibraryList from "./LibraryList";

const Sidebar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dispatch = useDispatch();
  const user = useSelector(selectUser);

  return (
    <>
      {/* Desktop */}
      <div className="hidden md:flex w-[340px] shrink-0 bg-black p-2 flex-col gap-2">
        <div className="bg-neutral-900 rounded-lg px-4 py-3 flex items-center gap-2 text-white">
          <Library className="h-5 w-5" />
          <span className="font-semibold">Your Library</span>
        </div>
        <div className="flex-1 bg-neutral-900 rounded-lg overflow-y-auto pb-4">
          <LibraryList />
        </div>
      </div>

      {/* Mobile drawer */}
      <div className="md:hidden">
        {!isOpen && (
          <button
            className="fixed bottom-32 left-3 bg-white p-3 rounded-full text-black z-40 shadow-lg"
            onClick={() => setIsOpen(true)}
            aria-label="Open library"
          >
            <ChevronRight />
          </button>
        )}
        {isOpen && (
          <div className="fixed inset-0 z-[60] flex">
            <div className="w-[320px] max-w-[85vw] h-full flex flex-col bg-neutral-900 text-white shadow-2xl">
              <div className="flex items-center justify-between p-4 border-b border-neutral-800">
                {user ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm">Hey, {user.name}</span>
                    <button
                      onClick={() => dispatch(logout())}
                      className="bg-white text-black rounded-full px-3 py-1 font-semibold text-xs"
                    >
                      Logout
                    </button>
                  </div>
                ) : (
                  <Link to="/login" onClick={() => setIsOpen(false)} className="bg-white text-black rounded-full px-4 py-1 font-semibold text-sm">
                    Login
                  </Link>
                )}
                <button className="p-2 rounded-full hover:bg-neutral-800" onClick={() => setIsOpen(false)} aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto pb-32">
                <LibraryList onNavigate={() => setIsOpen(false)} />
              </div>
            </div>
            <div className="flex-1 bg-black/60" onClick={() => setIsOpen(false)} />
          </div>
        )}
      </div>
    </>
  );
};

export default Sidebar;

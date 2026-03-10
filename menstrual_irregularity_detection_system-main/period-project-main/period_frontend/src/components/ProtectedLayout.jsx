// src/components/ProtectedLayout.jsx
import React, { useState } from "react";
import Chatbot from "./Chatbot";

export default function ProtectedLayout({ children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative min-h-screen">
      {/* Page content */}
      {children}

      {/* Floating chatbot button */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
        {!open && (
          <button
            onClick={() => setOpen(true)}
            className="bg-pink-500 hover:bg-pink-600 text-white font-bold py-3 px-4 rounded-full shadow-lg"
          >
            YourFlow Assistant 💬
          </button>
        )}

        {open && (
          <div className="w-80 h-96 bg-white rounded-xl shadow-xl overflow-hidden flex flex-col">
            {/* Header */}
            <div className="bg-pink-500 text-white p-3 flex justify-between items-center">
              <span>YourFlow Assistant 💬</span>
              <button onClick={() => setOpen(false)}>X</button>
            </div>

            {/* Chatbot */}
            <div className="flex-1">
              <Chatbot />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
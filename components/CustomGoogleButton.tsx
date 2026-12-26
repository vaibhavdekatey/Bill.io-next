import { useState } from "react";
import { useAuth } from "../context/AuthContext";

const CustomGoogleButton = () => {
  const { googleLogin } = useAuth();
  const [loading, setLoading] = useState(false);

  const login = async () => {
    setLoading(true);
    try {
      await googleLogin(""); // No token needed for NextAuth
    } catch (err) {
      console.error("Google login failed", err);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading}
      onClick={() => login()}
      className="group flex flex-row gap-x-3 text-white cursor-pointer items-center justify-center w-full bg-[#0e0e0e] p-3 rounded-md border border-neutral-800/60 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] hover:bg-white hover:text-black hover:border-white hover:shadow-[0_4px_16px_rgba(255,255,255,0.12)] active:scale-[0.985] active:duration-75 select-none touch-manipulation transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:opacity-50 disabled:active:scale-100"
    >
      <img
        src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
        alt="Google"
        className="w-5 h-5 group-hover:scale-105 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
      />
      <span className="text-base font-light">
        {loading ? "Connecting..." : "Continue with Google"}
      </span>
    </button>
  );
};

export default CustomGoogleButton;

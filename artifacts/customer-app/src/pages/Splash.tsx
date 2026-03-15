import { useEffect } from "react";
import { useLocation } from "wouter";

export default function SplashPage() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const timer = setTimeout(() => {
      setLocation("/");
    }, 2000);
    return () => clearTimeout(timer);
  }, [setLocation]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#00C471]">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center">
          <span className="text-[#00C471] text-xl">✂</span>
        </div>
        <span className="text-white text-3xl font-bold">수선집</span>
      </div>
      <p className="text-white/80 text-sm">고쳐쓰는 생활의 기준</p>
    </div>
  );
}

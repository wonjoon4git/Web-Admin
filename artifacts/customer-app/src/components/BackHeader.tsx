import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";

interface BackHeaderProps {
  title: string;
  rightContent?: React.ReactNode;
}

export default function BackHeader({ title, rightContent }: BackHeaderProps) {
  const [, setLocation] = useLocation();

  return (
    <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
      <div className="flex items-center justify-between h-12 px-4">
        <div className="flex items-center">
          <button
            onClick={() => window.history.length > 1 ? window.history.back() : setLocation("/")}
            className="p-1 -ml-1 mr-2"
          >
            <ArrowLeft size={22} />
          </button>
          <h1 className="text-base font-semibold truncate">{title}</h1>
        </div>
        {rightContent && <div className="flex items-center gap-2">{rightContent}</div>}
      </div>
    </div>
  );
}

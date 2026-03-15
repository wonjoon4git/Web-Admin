import { useState, useEffect } from "react";
import { Link } from "wouter";
import { ChevronLeft, Star, MapPin } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface Expert {
  id: number;
  name: string;
  shopName?: string;
  avgRating?: number;
  reviewCount?: number;
}

export default function RecentExpertsPage() {
  const { user } = useAuth();
  const [experts] = useState<Expert[]>([]);

  return (
    <div className="bg-white min-h-screen">
      <div className="sticky top-0 z-40 bg-white border-b border-gray-100">
        <div className="flex items-center h-12 px-4">
          <button onClick={() => window.history.back()} className="p-1 -ml-1 mr-2">
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-base font-semibold">최근 본 전문가</h1>
        </div>
      </div>

      {experts.length === 0 ? (
        <div className="flex flex-col items-center py-20 px-6">
          <MapPin size={48} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">최근 본 전문가가 없습니다.</p>
        </div>
      ) : (
        <div className="px-4 py-4 space-y-3">
          {experts.map((expert) => (
            <Link key={expert.id} href={`/expert/${expert.id}`}>
              <div className="flex items-center gap-3 border border-gray-100 rounded-xl p-4">
                <div className="w-12 h-12 bg-gray-200 rounded-full shrink-0 flex items-center justify-center">
                  <span className="text-gray-400 text-sm font-medium">{expert.name.charAt(0)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm text-gray-900">{expert.name}</h3>
                  {expert.shopName && <p className="text-xs text-gray-500">{expert.shopName}</p>}
                </div>
                {expert.avgRating != null && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Star size={12} className="text-[#00C471] fill-[#00C471]" />
                    <span className="text-xs font-medium">{expert.avgRating}</span>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

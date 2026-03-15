import { useLocation } from "wouter";
import { Trash2, ShoppingCart } from "lucide-react";
import BackHeader from "@/components/BackHeader";
import { useCart } from "@/lib/cart";

export default function CartPage() {
  const { items, removeItem, clearCart } = useCart();
  const [, setLocation] = useLocation();

  const total = items.reduce((sum, item) => sum + item.price, 0);

  return (
    <div className="bg-white min-h-screen">
      <BackHeader
        title="장바구니"
        rightContent={
          items.length > 0 ? (
            <button onClick={clearCart} className="text-xs text-gray-500">
              전체삭제
            </button>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-gray-400">
          <ShoppingCart size={48} className="mb-4 text-gray-300" />
          <p className="text-sm">장바구니가 비어있습니다.</p>
          <button
            onClick={() => setLocation("/")}
            className="mt-4 text-sm text-[#00C471] font-semibold"
          >
            홈으로 이동
          </button>
        </div>
      ) : (
        <>
          <div className="px-4 py-4 space-y-3">
            {items.map((item) => (
              <div
                key={item.serviceId}
                className="border border-gray-100 rounded-xl p-4"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#00C471] font-medium mb-1">
                      {item.expertName}
                      {item.shopName && (
                        <span className="text-gray-400"> · {item.shopName}</span>
                      )}
                    </p>
                    <h4 className="font-semibold text-gray-900 truncate">
                      {item.serviceTitle}
                    </h4>
                    <p className="text-sm font-semibold text-gray-700 mt-1">
                      {item.price.toLocaleString()}원
                    </p>
                  </div>
                  <button
                    onClick={() => removeItem(item.serviceId)}
                    className="p-2 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 py-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <span className="font-bold text-lg">합계</span>
              <span className="text-lg font-bold text-[#00C471]">
                {total.toLocaleString()}원
              </span>
            </div>
            <button
              onClick={() => {
                const first = items[0];
                setLocation(
                  `/booking?expertId=${first.expertId}&shopId=${first.shopId || ""}&serviceTitle=${encodeURIComponent(first.serviceTitle)}&price=${first.price}`,
                );
              }}
              className="w-full py-4 rounded-xl bg-[#00C471] text-white font-semibold text-sm"
            >
              예약하기
            </button>
          </div>
        </>
      )}
    </div>
  );
}

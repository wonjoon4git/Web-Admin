import { useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface Shop {
  id: number;
  name: string;
}

interface ShopComboboxProps {
  shops: Shop[];
  value: number | null;
  onChange: (shopId: number | null) => void;
  disabled?: boolean;
}

export function ShopCombobox({ shops, value, onChange, disabled }: ShopComboboxProps) {
  const [open, setOpen] = useState(false);

  const selected = shops.find(s => s.id === value) ?? null;

  const handleSelect = (shopId: number | null) => {
    onChange(shopId);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-[180px] justify-between font-normal text-sm h-8 px-3"
        >
          <span className="truncate text-left">
            {selected ? selected.name : <span className="text-muted-foreground">미지정</span>}
          </span>
          <ChevronsUpDown className="ml-1 shrink-0 opacity-50" size={14} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-0" align="start">
        <Command>
          <CommandInput placeholder="업장 검색..." className="h-9 text-sm" />
          <CommandList>
            <CommandEmpty>검색 결과가 없습니다.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__none__"
                onSelect={() => handleSelect(null)}
                className="text-sm"
              >
                <X size={14} className="mr-2 text-muted-foreground" />
                <span className="text-muted-foreground">미지정</span>
                {value === null && <Check size={14} className="ml-auto" />}
              </CommandItem>
              {shops.map(shop => (
                <CommandItem
                  key={shop.id}
                  value={shop.name}
                  onSelect={() => handleSelect(shop.id)}
                  className="text-sm"
                >
                  <span className="truncate">{shop.name}</span>
                  {value === shop.id && <Check size={14} className="ml-auto shrink-0" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

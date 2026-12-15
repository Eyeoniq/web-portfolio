import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { filament, filaments, useFilament, type Filament } from '@/lib/filament';

const names = Object.keys(filaments) as Filament[];

export function FilamentPicker({ className = '' }: { className?: string }) {
  const value = useFilament();
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => next && filament.set(next as Filament)}
      aria-label="Filament colour"
      spacing={1}
      className={`rounded-full bg-primary p-1.5 ${className}`}
    >
      {names.map((name) => (
        <ToggleGroupItem
          key={name}
          value={name}
          aria-label={name}
          title={name}
          className="group/swatch size-10 min-w-0 rounded-full! p-0 hover:bg-transparent focus-visible:outline-accent aria-checked:bg-transparent data-[state=on]:bg-transparent"
        >
          <span
            className="size-6 rounded-full ring-white ring-offset-3 ring-offset-primary transition-transform group-hover/swatch:scale-115 group-data-[state=on]/swatch:scale-100 group-data-[state=on]/swatch:ring-2"
            style={{ background: filaments[name] }}
          />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

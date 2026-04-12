// Planet Scanner — UQM-style planet scanning & mining UI when docked
// Shows orbital view of planets, scan to reveal deposits, mine for credits

import { useState } from 'react';
import { Planet, getMineralValue, getMineralColor, getPlanetTypeName, getPlanetColor } from '../game/planets';

interface PlanetScannerProps {
  planets: Planet[];
  starName: string;
  playerCredits: number;
  onScanPlanet: (planetId: string) => void;
  onMinePlanet: (planetId: string, mineralIndex: number) => void;
  onClose: () => void;
}

export default function PlanetScanner({ planets, starName, playerCredits, onScanPlanet, onMinePlanet, onClose }: PlanetScannerProps) {
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const selectedPlanet = selectedPlanetId ? planets.find(p => p.id === selectedPlanetId) : null;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/80" onClick={onClose} />

      <div className="relative hud-panel rounded-sm p-4 w-[420px] max-w-[95vw] max-h-[80vh] overflow-y-auto animate-warp-in">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 border-b border-primary/20 pb-2">
          <div>
            <h2 className="font-display text-sm tracking-widest text-foreground">PLANETARY SCAN</h2>
            <p className="font-mono text-[9px] text-muted-foreground">{starName} SYSTEM • {planets.length} BODIES</p>
          </div>
          <button onClick={onClose} className="font-mono text-[10px] text-muted-foreground hover:text-foreground px-2 py-1 border border-border/30 hover:border-foreground/30">
            BACK
          </button>
        </div>

        {planets.length === 0 ? (
          <p className="font-mono text-[10px] text-muted-foreground/60 text-center py-8">No planetary bodies detected.</p>
        ) : (
          <div className="flex gap-3">
            {/* Planet list — left column */}
            <div className="w-[140px] shrink-0 space-y-1">
              {planets.map(planet => {
                const hasDeposits = planet.deposits.some(d => d.quantity > d.mined);
                const isSelected = planet.id === selectedPlanetId;
                return (
                  <button
                    key={planet.id}
                    onClick={() => setSelectedPlanetId(planet.id)}
                    className={`w-full text-left px-2 py-1.5 border transition-all ${
                      isSelected
                        ? 'border-primary/50 bg-primary/5'
                        : 'border-border/20 hover:border-primary/30'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: getPlanetColor(planet.type), transform: `scale(${Math.min(1.2, planet.size)})` }}
                      />
                      <span className="font-mono text-[9px] text-foreground/80 truncate">{planet.name}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="font-mono text-[8px] text-muted-foreground">{getPlanetTypeName(planet.type)}</span>
                      {planet.scanned && hasDeposits && (
                        <span className="font-mono text-[7px] text-primary">●</span>
                      )}
                      {planet.scanned && !hasDeposits && (
                        <span className="font-mono text-[7px] text-muted-foreground/40">○</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Planet detail — right column */}
            <div className="flex-1 min-w-0">
              {!selectedPlanet ? (
                <div className="flex items-center justify-center h-full">
                  <p className="font-mono text-[9px] text-muted-foreground/40 text-center">Select a planet to scan</p>
                </div>
              ) : (
                <div>
                  {/* Planet header */}
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className="w-6 h-6 rounded-full"
                      style={{
                        backgroundColor: getPlanetColor(selectedPlanet.type),
                        boxShadow: `0 0 12px ${getPlanetColor(selectedPlanet.type)}40`,
                      }}
                    />
                    <div>
                      <p className="font-display text-[11px] tracking-wider text-foreground">{selectedPlanet.name}</p>
                      <p className="font-mono text-[8px] text-muted-foreground">
                        {getPlanetTypeName(selectedPlanet.type).toUpperCase()} • SIZE {selectedPlanet.size.toFixed(1)}
                      </p>
                    </div>
                  </div>

                  {!selectedPlanet.scanned ? (
                    /* Scan button */
                    <div className="mt-3">
                      <p className="font-mono text-[9px] text-muted-foreground/60 mb-2">
                        Planet surface uncharted. Initiate orbital scan to detect mineral deposits.
                      </p>
                      <button
                        onClick={() => onScanPlanet(selectedPlanet.id)}
                        className="w-full font-display text-[10px] tracking-widest py-2 border border-primary/50 text-primary hover:bg-primary/10 transition-all"
                      >
                        ▸ SCAN PLANET
                      </button>
                    </div>
                  ) : (
                    /* Scanned — show deposits */
                    <div className="mt-2">
                      {selectedPlanet.deposits.length === 0 ? (
                        <p className="font-mono text-[9px] text-muted-foreground/50 text-center py-4">
                          No significant mineral deposits detected.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          <p className="font-mono text-[8px] text-muted-foreground/60 mb-1">MINERAL DEPOSITS</p>
                          {selectedPlanet.deposits.map((deposit, idx) => {
                            const remaining = deposit.quantity - deposit.mined;
                            const value = getMineralValue(deposit.type);
                            const depleted = remaining <= 0;
                            const colorHsl = getMineralColor(deposit.type);

                            return (
                              <div
                                key={idx}
                                className={`border px-2 py-1.5 transition-all ${
                                  depleted ? 'border-border/10 opacity-40' : 'border-border/30'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <div
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{ backgroundColor: `hsl(${colorHsl})` }}
                                    />
                                    <span className="font-mono text-[10px] text-foreground/80 uppercase">
                                      {deposit.type}
                                    </span>
                                  </div>
                                  <span className="font-mono text-[9px] text-muted-foreground">
                                    {value} CR/unit
                                  </span>
                                </div>

                                {/* Quantity bar */}
                                <div className="h-[3px] bg-secondary rounded-full overflow-hidden mb-1">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${(remaining / deposit.quantity) * 100}%`,
                                      backgroundColor: `hsl(${colorHsl})`,
                                    }}
                                  />
                                </div>

                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-[8px] text-muted-foreground">
                                    {remaining}/{deposit.quantity} units
                                    {deposit.danger > 0.15 && (
                                      <span className="text-destructive ml-1">
                                        ⚠ {Math.round(deposit.danger * 100)}% risk
                                      </span>
                                    )}
                                  </span>
                                  {!depleted && (
                                    <button
                                      onClick={() => onMinePlanet(selectedPlanet.id, idx)}
                                      className="font-display text-[8px] tracking-widest px-2 py-0.5 border border-primary/40 text-primary hover:bg-primary/10 transition-all"
                                    >
                                      MINE
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Credits display */}
                  <div className="mt-3 pt-2 border-t border-border/20">
                    <p className="font-mono text-[8px] text-muted-foreground/50">
                      CREDITS: {playerCredits}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ConversationOverlay — branching faction dialogue UI.
// Renders above the dock overlay when state.conversation is active.

import { useGame } from '../game/GameContext';
import { getConversationTree, isChoiceVisible } from '../game/conversation';

export default function ConversationOverlay() {
  const { state, actions } = useGame();
  const convo = state.conversation;
  if (!convo) return null;
  const faction = state.factions.find(f => f.id === convo.factionId);
  if (!faction) return null;
  const tree = getConversationTree(convo.factionId);
  const node = tree.nodes[convo.nodeId];
  if (!node) return null;

  const dispLabel =
    faction.disposition > 40 ? 'ALLIED' :
    faction.disposition > 10 ? 'FRIENDLY' :
    faction.disposition < -40 ? 'HOSTILE' :
    faction.disposition < -10 ? 'WARY' : 'NEUTRAL';

  const fc = `hsl(${faction.color})`;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-auto">
      <div className="absolute inset-0 bg-background/90 backdrop-blur-sm" />
      <div className="relative hud-panel rounded-sm p-5 w-[520px] max-w-[92vw] max-h-[85vh] overflow-y-auto animate-warp-in"
        style={{ borderColor: fc, boxShadow: `0 0 24px -8px ${fc}` }}>
        {/* Speaker header */}
        <div className="flex items-center justify-between mb-3 pb-2 border-b" style={{ borderColor: `${fc}44` }}>
          <div>
            <p className="font-display text-[10px] tracking-[0.25em]" style={{ color: fc }}>
              {faction.name.toUpperCase()}
            </p>
            <p className="font-mono text-[9px] text-muted-foreground/70 italic">"{faction.motto}"</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[8px] text-muted-foreground/60">DISPOSITION</p>
            <p className="font-display text-[10px] tracking-widest" style={{ color: fc }}>
              {faction.disposition > 0 ? '+' : ''}{faction.disposition} • {dispLabel}
            </p>
          </div>
        </div>

        {/* Speaker line */}
        <div className="mb-4 px-3 py-3 border-l-2 bg-foreground/[0.02]" style={{ borderColor: fc }}>
          <p className="font-body text-[13px] text-foreground/90 leading-relaxed italic">
            "{node.speakerLine}"
          </p>
        </div>

        {/* Choices */}
        <div className="space-y-1.5">
          {node.choices.map((c, i) => {
            const visible = isChoiceVisible(c, convo, faction.disposition, state.player.credits);
            if (!visible) return null;
            const isHostile = c.effect.hostile;
            const isPay = (c.effect.credits ?? 0) < 0;
            const isLore = !!c.effect.goto || !!c.effect.setFlag;
            return (
              <button
                key={i}
                onClick={() => actions.chooseConversation(i)}
                className={`w-full text-left font-mono text-[11px] px-3 py-2 border transition-all
                  ${isHostile
                    ? 'border-destructive/40 text-destructive hover:bg-destructive/10'
                    : isPay
                      ? 'border-yellow-500/40 text-yellow-300 hover:bg-yellow-500/10'
                      : isLore
                        ? 'border-primary/40 text-primary hover:bg-primary/10'
                        : 'border-border/40 text-foreground/80 hover:bg-foreground/5'}`}
              >
                <span className="text-muted-foreground/60 mr-2">{i + 1}.</span>
                {c.text}
                {c.effect.disposition !== undefined && c.effect.disposition !== 0 && (
                  <span className={`ml-2 text-[9px] ${c.effect.disposition > 0 ? 'text-accent' : 'text-destructive/80'}`}>
                    ({c.effect.disposition > 0 ? '+' : ''}{c.effect.disposition} rep)
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Walk-away */}
        <button
          onClick={actions.endConversation}
          className="w-full mt-4 font-display text-[9px] tracking-widest py-1.5 border border-foreground/20 text-muted-foreground hover:text-foreground hover:bg-foreground/5"
        >
          ◂ END CONVERSATION
        </button>
      </div>
    </div>
  );
}

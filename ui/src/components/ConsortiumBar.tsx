import React from 'react';
import { CONSORTIUM_NODES } from '../api';

interface ConsortiumBarProps {
  currentPort: number;
  onSelectNode: (port: number) => void;
}

export const ConsortiumBar: React.FC<ConsortiumBarProps> = ({ currentPort, onSelectNode }) => {
  return (
    <div id="consortium-bar" className="fixed top-0 left-0 right-0 h-8 bg-[#071320] text-slate-200 border-b border-white/10 px-4 flex items-center justify-between text-xs z-50 select-none shadow-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 font-bold tracking-wider uppercase text-[11px] text-amber-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          Consortium Nodes:
        </div>
        <div className="flex items-center gap-1.5" id="consortium-node-pills">
          {CONSORTIUM_NODES.map((node) => {
            const isActive = currentPort === node.port;
            return (
              <button
                key={node.id}
                onClick={() => onSelectNode(node.port)}
                className={`node-pill px-2.5 py-0.5 rounded font-medium text-xs border transition-all flex items-center gap-1 ${
                  isActive
                    ? 'bg-white/20 border-white text-white shadow-sm'
                    : 'border-white/10 text-slate-300 hover:border-amber-400/60 hover:text-white'
                }`}
                data-port={node.port}
              >
                <span>{node.label}</span>
                <span className="text-[11px] text-white/50">{node.sublabel}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="hidden sm:flex items-center gap-3 text-[11px] text-white/70 font-mono">
        <span>Channel: <strong className="text-white">settlement</strong></span>
        <span>•</span>
        <span>Chaincode: <strong className="text-emerald-400">settlement-cc:local</strong></span>
      </div>
    </div>
  );
};

import React from 'react';
import type { Problem } from '../types';
import { DetailsIcon, SilenceIcon, UnsilenceIcon, CheckIcon } from './icons';

interface ProblemCardProps {
  problem: Problem;
  onShowDetails: (problem: Problem) => void;
  onToggleSilence: (id: string) => void;
}

const ProblemCard: React.FC<ProblemCardProps> = ({ problem, onShowDetails, onToggleSilence }) => {
  const cardBorderColor = problem.isSilenced ? 'border-yellow-600' : 'border-gray-700';
  const timeSince = (date: Date) => {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";
    return Math.floor(seconds) + " seconds ago";
  };
  
  return (
    <div className={`bg-gray-800 rounded-lg shadow-lg border ${cardBorderColor} p-6 flex flex-col justify-between transition-all duration-300 hover:shadow-cyan-500/20 hover:border-cyan-500`}>
      <div>
        <div className="flex justify-between items-start">
            <h3 className="text-xl font-semibold mb-2 text-cyan-300">{problem.title}</h3>
            <div className="flex items-center gap-2">
              {problem.alertSent && (
                  <span className="text-xs bg-green-700 text-green-100 font-bold px-2 py-1 rounded-full flex items-center gap-1">
                    <CheckIcon />
                    <span>Alert Sent</span>
                  </span>
              )}
              {problem.isSilenced && (
                  <span className="text-xs bg-yellow-600 text-yellow-100 font-bold px-2 py-1 rounded-full">SILENCED</span>
              )}
            </div>
        </div>
        <p className="text-sm text-gray-400 mb-4">
          {new Date(problem.timestamp).toLocaleString()} ({timeSince(new Date(problem.timestamp))})
        </p>
      </div>
      <div className="flex flex-wrap gap-2 justify-end mt-4">
        <button
          onClick={() => onShowDetails(problem)}
          className="flex items-center bg-gray-600 hover:bg-gray-500 text-white font-semibold py-2 px-4 rounded-md transition-colors duration-200"
        >
          <DetailsIcon /> Details
        </button>
        <button
          onClick={() => onToggleSilence(problem.id)}
          className={`flex items-center font-semibold py-2 px-4 rounded-md transition-colors duration-200 ${
            problem.isSilenced
              ? 'bg-yellow-500 hover:bg-yellow-600 text-white'
              : 'bg-yellow-800 hover:bg-yellow-700 text-yellow-100'
          }`}
        >
          {problem.isSilenced ? <UnsilenceIcon /> : <SilenceIcon />}
          {problem.isSilenced ? 'Un-silence' : 'Silence'}
        </button>
      </div>
    </div>
  );
};

export default ProblemCard;
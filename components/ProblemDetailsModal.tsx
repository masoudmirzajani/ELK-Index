
import React from 'react';
import type { Problem, LogEntry } from '../types';

interface ProblemDetailsModalProps {
  problem: Problem | null;
  onClose: () => void;
}

const LogEntryRow: React.FC<{ log: LogEntry }> = ({ log }) => (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 border-b border-gray-700 hover:bg-gray-700/50 transition-colors duration-200">
        <div className="md:col-span-3 text-sm text-cyan-400">
            {new Date(log.timestamp).toLocaleString()}
        </div>
        <div className="md:col-span-3 text-sm text-yellow-400 font-mono break-words">
            {log.source}
        </div>
        <div className="md:col-span-6 text-sm text-gray-200 font-mono break-words">
            {log.message}
        </div>
    </div>
);


const ProblemDetailsModal: React.FC<ProblemDetailsModalProps> = ({ problem, onClose }) => {
  if (!problem) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex justify-center items-center z-50 p-4" onClick={onClose}>
      <div 
        className="bg-gray-800 rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col border border-gray-600"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-700">
          <h2 className="text-2xl font-bold text-cyan-300">{problem.title}</h2>
          <p className="text-sm text-gray-400 mt-1">
            Event Time: {new Date(problem.timestamp).toLocaleString()}
          </p>
        </div>
        <div className="flex-grow overflow-y-auto p-2">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 px-3 pb-2 text-xs font-bold text-gray-400 uppercase">
                <div className="md:col-span-3">Timestamp</div>
                <div className="md:col-span-3">Source</div>
                <div className="md:col-span-6">Message</div>
            </div>
            {problem.correlatedLogs.map((log, index) => (
              <LogEntryRow key={index} log={log} />
            ))}
        </div>
        <div className="p-4 border-t border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-6 rounded-lg transition-colors duration-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProblemDetailsModal;

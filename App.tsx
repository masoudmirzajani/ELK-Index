import React, { useState, useEffect, useCallback } from 'react';
import { fetchProblemData } from './services/geminiService';
import { sendTeamsNotification } from './services/teamsService';
import type { Problem } from './types';
import ProblemCard from './components/ProblemCard';
import ProblemDetailsModal from './components/ProblemDetailsModal';
import Header from './components/Header';

const App: React.FC = () => {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);

  const fetchProblems = useCallback(async () => {
    setIsLoading(true);
    const initialProblems = await fetchProblemData();
    
    // Create a mutable copy to track alert status
    let problemsWithAlerts = [...initialProblems];

    // Automatically send alerts and update the status in our copy
    for (let i = 0; i < problemsWithAlerts.length; i++) {
        const problem = problemsWithAlerts[i];
        if (!problem.isSilenced && !problem.alertSent) {
            try {
                await sendTeamsNotification(problem);
                problemsWithAlerts[i] = { ...problem, alertSent: true };
            } catch (error) {
                console.error(`Failed to send alert for problem ID: ${problem.id}`, error);
                // We show an alert in teamsService now, so no need for a duplicate one here.
                // Keep alertSent as false/undefined if it fails
            }
        }
    }

    setProblems(problemsWithAlerts);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchProblems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleSilence = (id: string) => {
    setProblems((prevProblems) =>
      prevProblems.map((p) =>
        p.id === id ? { ...p, isSilenced: !p.isSilenced } : p
      )
    );
  };

  const handleShowDetails = (problem: Problem) => {
    setSelectedProblem(problem);
  };

  const handleCloseModal = () => {
    setSelectedProblem(null);
  };
  
  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-cyan-500"></div>
        </div>
      );
    }

    if (problems.length === 0) {
      return (
        <div className="text-center py-10 bg-gray-800 rounded-lg">
          <h2 className="text-2xl font-semibold mb-2">No Problems Found</h2>
          <p className="text-gray-400">The system is currently stable, or no new issues have been detected.</p>
          <p className="text-gray-400">Click "Refresh Data" to check for new updates.</p>
        </div>
      );
    }
    
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
        {problems.map((problem) => (
          <ProblemCard
            key={problem.id}
            problem={problem}
            onShowDetails={handleShowDetails}
            onToggleSilence={handleToggleSilence}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-900">
      <Header onRefresh={fetchProblems} isLoading={isLoading} />
      <main className="container mx-auto p-4 md:p-8">
        {renderContent()}
      </main>
      <ProblemDetailsModal problem={selectedProblem} onClose={handleCloseModal} />
    </div>
  );
};

export default App;
import React, { useState, useEffect, useCallback } from 'react';
import { fetchProblemData, sendAlert } from './services/apiService';
import type { Problem } from './types';
import ProblemCard from './components/ProblemCard';
import ProblemDetailsModal from './components/ProblemDetailsModal';
import Header from './components/Header';

const App: React.FC = () => {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);

  const fetchProblems = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const initialProblems = await fetchProblemData();
      
      let problemsWithAlerts = [...initialProblems].map(p => ({
        ...p,
        // Assume alerts have not been sent for newly fetched problems
        alertSent: false,
      }));

      // Automatically send alerts and update the status
      for (let i = 0; i < problemsWithAlerts.length; i++) {
          const problem = problemsWithAlerts[i];
          if (!problem.isSilenced) { // Send for all new, unsilenced problems
              try {
                  await sendAlert(problem);
                  problemsWithAlerts[i] = { ...problem, alertSent: true };
              } catch (alertError) {
                  console.error(`Failed to send alert for problem ID: ${problem.id}`, alertError);
                  // The UI alert is handled in the apiService, so we just log here.
                  // Keep alertSent as false if it fails.
              }
          }
      }

      setProblems(problemsWithAlerts);
    } catch (fetchError) {
        if (fetchError instanceof Error) {
            setError(`Error fetching data: ${fetchError.message}. Is the backend server running and configured correctly?`);
        } else {
            setError("An unknown error occurred while fetching data.");
        }
    } finally {
        setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProblems();
  }, [fetchProblems]);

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
    
    if (error) {
        return (
            <div className="text-center py-10 bg-red-900/50 border border-red-700 text-red-200 rounded-lg">
              <h2 className="text-2xl font-semibold mb-2">Connection Error</h2>
              <p className="max-w-2xl mx-auto">{error}</p>
            </div>
          );
    }

    if (problems.length === 0) {
      return (
        <div className="text-center py-10 bg-gray-800 rounded-lg">
          <h2 className="text-2xl font-semibold mb-2">No Problems Found</h2>
          <p className="text-gray-400">Elasticsearch did not return any logs matching the error criteria.</p>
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
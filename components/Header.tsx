
import React from 'react';
import { RefreshIcon } from './icons';

interface HeaderProps {
    onRefresh: () => void;
    isLoading: boolean;
}

const Header: React.FC<HeaderProps> = ({ onRefresh, isLoading }) => {
    return (
        <header className="bg-gray-800 shadow-md p-4 sticky top-0 z-10">
            <div className="container mx-auto flex justify-between items-center">
                <h1 className="text-2xl font-bold text-cyan-400">Log Correlator</h1>
                <button
                    onClick={onRefresh}
                    disabled={isLoading}
                    className="flex items-center justify-center bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg transition-colors duration-200"
                >
                    <RefreshIcon />
                    <span className="ml-2">{isLoading ? 'Refreshing...' : 'Refresh Data'}</span>
                </button>
            </div>
        </header>
    );
};

export default Header;

import React, { useState, useEffect } from 'react';
import axios from 'axios';

const QueryParser = ({ parsedFilters, onQueryParsed, onClearQuery }) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [parsingStatus, setParsingStatus] = useState(''); // 'idle', 'parsing', 'success'

  // Listen for clear signal from parent
  useEffect(() => {
    if (onClearQuery) {
      clearInput();
    }
  }, [onClearQuery]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) {
      setError('Please enter a query');
      return;
    }
    setLoading(true);
    setError('');
    setParsingStatus('parsing');
    
    try {
      const response = await axios.post('http://localhost:5000/api/parse-query', { query: query.trim() });
      onQueryParsed(response.data);
      setParsingStatus('success');
      
      // Set warning if provided
      if (response.data.warning) {
        setWarning(response.data.warning);
      } else {
        setWarning('');
      }
      
      // Clear success status after 3 seconds
      setTimeout(() => setParsingStatus('idle'), 3000);
    } catch (err) {
      console.error('Error parsing query:', err);
      setError(err.response?.data?.error || 'Failed to parse query. Please try again.');
      setParsingStatus('idle');
    } finally {
      setLoading(false);
    }
  };

  const clearInput = () => {
    setQuery('');
    setError('');
    setWarning('');
    setParsingStatus('idle');
  };

  return (
    <div className="card w-full">
      <form onSubmit={handleSubmit} className="mb-4">
        <div className="relative">
          {/* input container styled like reference */}
          <div className="flex items-center bg-white border border-gray-300 rounded-md shadow-sm overflow-hidden">
            {/* left icon */}
            <div className="px-3 py-2">
              <svg className="w-5 h-5 text-indigo-500" viewBox="0 0 24 24" fill="currentColor">
                <path d="M5 3l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4z" />
              </svg>
            </div>
            {/* input */}
            <input
              type="text"
              className="flex-1 px-2 py-3 outline-none"
              placeholder="Find senior directors at Google who recently changed jobs..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {/* clear button */}
            <button type="button" onClick={clearInput} className="px-3 text-gray-500 hover:text-gray-700">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            {/* parse query button */}
            <button 
              type="submit" 
              disabled={loading || !query.trim()} 
              className={`px-4 py-3 text-white font-medium transition-colors ${
                loading 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : query.trim() 
                    ? 'bg-blue-600 hover:bg-blue-700' 
                    : 'bg-gray-400 cursor-not-allowed'
              }`}
            >
              {loading ? (
                <div className="flex items-center space-x-2">
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Parsing...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
                  <span>Parse Query</span>
                </div>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Status Messages */}
      {parsingStatus === 'success' && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4 flex items-center space-x-2">
          <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>Query parsed successfully! Filters have been applied.</span>
        </div>
      )}

      {warning && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg mb-4 flex items-center space-x-2">
          <svg className="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          <span>{warning}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 flex items-center space-x-2">
          <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default QueryParser;
import React, { useState, useEffect, useCallback } from "react";
import { API_BASE_URL } from "../config/api";

const PeopleResults = ({ parsedFilters, forceSkeleton = false, onBackToCompanies }) => {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [nextCursor, setNextCursor] = useState(null);
  const [expandedCards, setExpandedCards] = useState(new Set());

  const limit = 20;

  // Export people to CSV
  const exportPeople = () => {
    if (people.length === 0) {
      alert("No people data to export");
      return;
    }

    // Define CSV headers
    const headers = [
      "Name",
      "Title",
      "Company",
      "Location",
      "Experience",
      "Seniority Level",
      "Industry",
      "Company Size",
      "Skills",
      "Languages",
      "LinkedIn URL",
      "Email",
      "Recently Changed Jobs",
      "Years at Company",
      "Function Category",
      "HQ Country",
      "Profile Language",
      "Twitter Handle"
    ];

    // Convert people to CSV format
    const csvData = people.map(person => {
      const formattedPerson = formatPersonData(person);
      return [
        formattedPerson.name,
        formattedPerson.title,
        formattedPerson.company,
        formattedPerson.location,
        formattedPerson.experience,
        formattedPerson.seniority,
        formattedPerson.industry,
        formattedPerson.companySize,
        formattedPerson.skills.join('; '),
        formattedPerson.languages.join('; '),
        formattedPerson.linkedin,
        formattedPerson.email,
        formattedPerson.recentlyChanged ? "Yes" : "No",
        formattedPerson.yearsAtCompany,
        formattedPerson.functionCategory,
        formattedPerson.hqCountry,
        formattedPerson.profileLanguage,
        formattedPerson.twitterHandle
      ];
    });

    // Combine headers and data
    const csvContent = [headers, ...csvData]
      .map(row => 
        row.map(field => {
          // Escape quotes and wrap in quotes if contains comma, quote, or newline
          const escapedField = String(field).replace(/"/g, '""');
          if (escapedField.includes(',') || escapedField.includes('"') || escapedField.includes('\n')) {
            return `"${escapedField}"`;
          }
          return escapedField;
        }).join(',')
      )
      .join('\n');

    // Create and download CSV file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `people_export_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Fallback for older browsers
      alert("Your browser doesn't support automatic download. Please copy the data manually.");
      console.log("CSV Data:", csvContent);
    }
  };

  const searchPeople = useCallback(async (page = 1, cursor = null, overrideFilters = null) => {
    // Use override filters if provided, otherwise use parsedFilters
    const filtersToUse = overrideFilters || parsedFilters;
    
    if (!filtersToUse || Object.keys(filtersToUse).length === 0) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/find-people`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filters: filtersToUse,
          limit,
          cursor: cursor,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      console.log("PeopleResults API response:", data);
      console.log("Profiles found:", data.profiles?.length || 0);
      console.log("Total count:", data.total_count || 0);

      if (page === 1) {
        setPeople(data.profiles || data.results || []);
        setCurrentPage(1);
        setExpandedCards(new Set()); // Reset expanded cards for new search
      } else {
        setPeople((prev) => [...prev, ...(data.profiles || data.results || [])]);
        setCurrentPage(page);
      }

      setTotalResults(data.total_count || data.total || 0);
      setNextCursor(data.next_cursor || null);
      setHasMore(!!data.next_cursor);
    } catch (err) {
      console.error("Error fetching people:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [parsedFilters, limit]);

  useEffect(() => {
    if (parsedFilters && Object.keys(parsedFilters).length > 0) {
      setCurrentPage(1);
      setNextCursor(null);
      
      // Check if this is a redirect from companies tab with specific filters
      if (parsedFilters._source === "redirect") {
        console.log("Handling redirect from companies tab with specific filters:", parsedFilters);
        
        // Apply any special handling for redirected filters
        const redirectedFilters = {...parsedFilters};
        
        // If we have company names but no roles specified, prioritize finding CEOs/executives
        if (
          redirectedFilters.CURRENT_COMPANY && 
          redirectedFilters.CURRENT_COMPANY.length > 0 && 
          (!redirectedFilters.CURRENT_TITLE || redirectedFilters.CURRENT_TITLE.length === 0)
        ) {
          console.log("No specific roles provided, defaulting to executives for company search");
          redirectedFilters.CURRENT_TITLE = ["CEO", "Chief Executive Officer", "CTO", "Chief Technology Officer", "CFO"];
        }
        
        // Search with the enhanced filters
        searchPeople(1, null, redirectedFilters);
      } else {
        // Normal search with current filters
        searchPeople(1, null);
      }
    } else {
      // Clear list when filters are cleared
      setPeople([]);
      setTotalResults(0);
      setHasMore(false);
      setNextCursor(null);
      setExpandedCards(new Set());
    }
  }, [parsedFilters, searchPeople]);

  const loadMore = () => {
    if (!loading && hasMore && nextCursor) {
      searchPeople(currentPage + 1, nextCursor);
    }
  };

  const toggleCardExpansion = (personId) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(personId)) {
        newSet.delete(personId);
      } else {
        newSet.add(personId);
      }
      return newSet;
    });
  };

  const formatPersonData = (person) => {
    const currentEmployer = person.current_employers && person.current_employers[0];

    return {
      name: person.name || person.full_name || "N/A",
      title: currentEmployer?.title || "N/A",
      company: currentEmployer?.name || person.current_company || "N/A",
      location: person.region || currentEmployer?.location || "N/A",
      experience: person.years_of_experience || "N/A",
      seniority: currentEmployer?.seniority_level || person.seniority_level || "N/A",
      skills: person.skills || [],
      languages: person.languages || [],
      linkedin: person.linkedin_profile_url || person.linkedin_url || "N/A",
      email: person.emails && person.emails.length > 0 ? person.emails[0] : "N/A",
      recentlyChanged: person.recently_changed_jobs || false,
      yearsAtCompany: currentEmployer?.years_at_company || "N/A",
      industry: currentEmployer?.company_industries?.[0] || person.industry || "N/A",
      functionCategory: currentEmployer?.function_category || "N/A",
      companySize: currentEmployer?.company_headcount_range || "N/A",
      hqCountry: currentEmployer?.company_headquarters_country || "N/A",
      pastEmployers: person.past_employers || [],
      profileLanguage: person.profile_language || "N/A",
      twitterHandle: person.twitter_handle || "N/A",
      // Additional fields from your API response
      headline: person.headline || "N/A",
      summary: person.summary || "N/A",
      numConnections: person.num_of_connections || "N/A",
      profilePicture: person.profile_picture_permalink || person.profile_picture_url || "N/A",
      flagshipProfile: person.flagship_profile_url || "N/A",
      lastUpdated: person.last_updated || person.updated_at || "N/A",
      allEmployers: person.all_employers || [],
    };
  };

  const renderSkeletonCards = (cards = 8) => (
    <div className="space-y-4">
      {Array.from({ length: cards }).map((_, idx) => (
        <div key={idx} className="bg-white border border-gray-200 rounded-lg p-4 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4 flex-1 min-w-0">
              <div className="h-8 w-8 bg-gray-200 rounded-full flex-shrink-0"></div>
              <div className="w-32 space-y-2 flex-shrink-0">
                <div className="h-4 w-24 bg-gray-200 rounded"></div>
                <div className="h-3 w-20 bg-gray-200 rounded"></div>
            </div>
              <div className="w-28 space-y-2 flex-shrink-0">
                <div className="h-4 w-20 bg-gray-200 rounded"></div>
                <div className="h-3 w-16 bg-gray-200 rounded"></div>
          </div>
              <div className="w-24 space-y-2 flex-shrink-0">
                <div className="h-4 w-16 bg-gray-200 rounded"></div>
                <div className="h-3 w-12 bg-gray-200 rounded"></div>
          </div>
              <div className="w-24 space-y-2 flex-shrink-0">
                <div className="h-4 w-18 bg-gray-200 rounded"></div>
                <div className="h-3 w-14 bg-gray-200 rounded"></div>
          </div>
              <div className="w-20 space-y-2 flex-shrink-0">
                <div className="h-4 w-16 bg-gray-200 rounded"></div>
                <div className="h-3 w-12 bg-gray-200 rounded"></div>
          </div>
            </div>
            <div className="w-16 h-6 bg-gray-200 rounded flex-shrink-0"></div>
          </div>
        </div>
      ))}
    </div>
  );

  // If forced skeleton (e.g., Clear All), or loading, show skeleton cards
  if (forceSkeleton || loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">People Results</h2>
            <p className="text-gray-600 mt-1">Loading results...</p>
          </div>
        </div>
        {renderSkeletonCards()}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center space-x-2">
          <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-medium text-red-800">Error</span>
        </div>
        <p className="text-sm text-red-700 mt-1">{error}</p>
      </div>
    );
  }

  if (!parsedFilters || Object.keys(parsedFilters).length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">People Results</h2>
          <p className="text-gray-600 mt-1">Found {totalResults} people matching your criteria</p>
        </div>
        <div className="flex items-center space-x-3">
          {loading && (
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <span className="text-sm text-gray-600">Loading...</span>
            </div>
          )}
          {onBackToCompanies && (
            <button
              onClick={onBackToCompanies}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to Companies
            </button>
          )}
          {people.length > 0 && (
            <button
              onClick={exportPeople}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV ({people.length})
            </button>
          )}
        </div>
      </div>

      {/* Results Cards */}
      {people.length > 0 && (
        <div className="space-y-4">
          {people.map((person, index) => {
            const formattedPerson = formatPersonData(person);
            const personId = person.person_id || index;
            const isExpanded = expandedCards.has(personId);

            return (
              <div key={personId} className="bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow">
                {/* Main Card Content */}
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    {/* Basic Info - Always Visible */}
                    <div className="flex items-center space-x-4 flex-1 min-w-0">
                      {/* Avatar & Name */}
                      <div className="flex items-center space-x-2 min-w-0 flex-shrink-0 w-32">
                        <div className="flex-shrink-0 h-8 w-8">
                          <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-xs">
                            {formattedPerson.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-gray-900 break-words">{formattedPerson.name}</h3>
                          <p className="text-xs text-gray-500 break-words">{formattedPerson.title}</p>
                        </div>
                      </div>

                      {/* Company */}
                      <div className="min-w-0 flex-shrink-0 w-28">
                        <p className="text-sm font-medium text-gray-900 truncate">{formattedPerson.company}</p>
                        <p className="text-xs text-gray-500 truncate">{formattedPerson.companySize}</p>
                      </div>

                      {/* Location */}
                      <div className="min-w-0 flex-shrink-0 w-24">
                        <p className="text-sm text-gray-900 truncate">{formattedPerson.location}</p>
                        <p className="text-xs text-gray-500 truncate">{formattedPerson.hqCountry}</p>
                      </div>

                      {/* Industry */}
                      <div className="min-w-0 flex-shrink-0 w-24">
                        <p className="text-sm text-gray-900 truncate">{formattedPerson.industry}</p>
                        <p className="text-xs text-gray-500 truncate">{formattedPerson.functionCategory}</p>
                      </div>

                      {/* Experience */}
                      <div className="min-w-0 flex-shrink-0 w-28">
                        <p className="text-sm text-gray-900 break-words">{formattedPerson.experience}</p>
                        <p className="text-xs text-gray-500 break-words">{formattedPerson.yearsAtCompany} at company</p>
                      </div>
                  </div>

                    {/* Status & Actions */}
                    <div className="flex items-center space-x-2 ml-3 flex-shrink-0">
                    {formattedPerson.recentlyChanged && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        New Job
                      </span>
                    )}
                      
                      {/* View More Button */}
                      <button
                        onClick={() => toggleCardExpansion(personId)}
                        className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                      >
                        {isExpanded ? (
                          <>
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                            </svg>
                            View Less
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            View More
                          </>
                        )}
                      </button>
                    </div>
                </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-gray-200 space-y-4">
                      {/* Headline */}
                      {formattedPerson.headline !== "N/A" && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-1">Headline:</h4>
                          <p className="text-sm text-gray-600">{formattedPerson.headline}</p>
                        </div>
                      )}

                      {/* Summary */}
                      {formattedPerson.summary && formattedPerson.summary !== "N/A" && formattedPerson.summary.trim() !== "" && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-1">Summary:</h4>
                          <p className="text-sm text-gray-600">{formattedPerson.summary}</p>
                        </div>
                      )}

                      {/* Current Company Details */}
                      {formattedPerson.company !== "N/A" && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Current Company Details:</h4>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div><span className="font-medium">Company:</span> {formattedPerson.company}</div>
                            <div><span className="font-medium">Title:</span> {formattedPerson.title}</div>
                            <div><span className="font-medium">Industry:</span> {formattedPerson.industry}</div>
                            <div><span className="font-medium">Company Size:</span> {formattedPerson.companySize}</div>
                            <div><span className="font-medium">Years at Company:</span> {formattedPerson.yearsAtCompany}</div>
                            <div><span className="font-medium">Seniority Level:</span> {formattedPerson.seniority}</div>
                            <div><span className="font-medium">Function Category:</span> {formattedPerson.functionCategory}</div>
                            <div><span className="font-medium">HQ Country:</span> {formattedPerson.hqCountry}</div>
                          </div>
                        </div>
                      )}

                      {/* Skills */}
                      {formattedPerson.skills.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Skills ({formattedPerson.skills.length}):</h4>
                          <div className="flex flex-wrap gap-1">
                            {formattedPerson.skills.map((skill, skillIndex) => (
                              <span
                                key={skillIndex}
                                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Languages */}
                      {formattedPerson.languages.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Languages:</h4>
                          <div className="flex flex-wrap gap-1">
                            {formattedPerson.languages.map((language, langIndex) => (
                              <span
                                key={langIndex}
                                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"
                              >
                                {language}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* All Employers */}
                      {formattedPerson.allEmployers.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">All Experience:</h4>
                          <div className="space-y-2">
                            {formattedPerson.allEmployers.map((employer, empIndex) => (
                              <div key={empIndex} className="border-l-2 border-gray-200 pl-3">
                                <p className="text-sm font-medium text-gray-800">{employer.title} at {employer.name}</p>
                                <p className="text-xs text-gray-600">
                                  {employer.start_date && new Date(employer.start_date).getFullYear()} - Present
                                  {employer.years_at_company && ` • ${employer.years_at_company}`}
                                </p>
                                {employer.description && (
                                  <p className="text-xs text-gray-500 mt-1">{employer.description}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Past Employers */}
                      {formattedPerson.pastEmployers.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Previous Experience:</h4>
                          <div className="space-y-1">
                            {formattedPerson.pastEmployers.slice(0, 3).map((employer, empIndex) => (
                              <p key={empIndex} className="text-xs text-gray-600">
                                {employer.title} at {employer.name}
                              </p>
                            ))}
                            {formattedPerson.pastEmployers.length > 3 && (
                              <p className="text-xs text-gray-500">
                                +{formattedPerson.pastEmployers.length - 3} more positions
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Additional Info */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div><span className="font-medium">Experience:</span> {formattedPerson.experience}</div>
                        <div><span className="font-medium">Connections:</span> {formattedPerson.numConnections}</div>
                        <div><span className="font-medium">Recently Changed Jobs:</span> {formattedPerson.recentlyChanged ? "Yes" : "No"}</div>
                        <div><span className="font-medium">Last Updated:</span> {formattedPerson.lastUpdated !== "N/A" ? new Date(formattedPerson.lastUpdated).toLocaleDateString() : "N/A"}</div>
                      </div>

                      {/* Contact Info */}
                      <div className="flex items-center space-x-3">
                        {formattedPerson.linkedin !== "N/A" && (
                          <a
                            href={formattedPerson.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                          >
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                            </svg>
                            LinkedIn
                          </a>
                        )}
                        {formattedPerson.flagshipProfile !== "N/A" && (
                          <a
                            href={formattedPerson.flagshipProfile}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-purple-600 text-white hover:bg-purple-700 transition-colors"
                          >
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                            </svg>
                            Flagship Profile
                          </a>
                        )}
                        {formattedPerson.email !== "N/A" && (
                          <a
                            href={`mailto:${formattedPerson.email}`}
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-gray-600 text-white hover:bg-gray-700 transition-colors"
                          >
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                            Email
                          </a>
                        )}
                        {formattedPerson.twitterHandle !== "N/A" && (
                          <a
                            href={`https://twitter.com/${formattedPerson.twitterHandle.replace('@', '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-blue-400 text-white hover:bg-blue-500 transition-colors"
                          >
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z" />
                            </svg>
                            Twitter
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Load More Button */}
      {hasMore && people.length > 0 && (
        <div className="flex justify-center">
          <button
            onClick={loadMore}
            disabled={loading}
            className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                Loading...
              </>
            ) : (
              "Load More People"
            )}
          </button>
        </div>
      )}

      {/* No Results */}
      {!loading && people.length === 0 && !error && (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No people found</h3>
          <p className="mt-1 text-sm text-gray-500">Try adjusting your search criteria or filters.</p>
        </div>
      )}
    </div>
  );
};

export default PeopleResults;

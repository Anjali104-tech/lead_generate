import React, { useState, useEffect, useCallback } from "react";
import QueryParser from "./components/QueryParser";
import CompanySidebar from "./components/CompanySidebar";
import PeopleSidebar from "./components/PeopleSidebar";
import CompanyResults from "./components/CompanyResults";
import PeopleResults from "./components/PeopleResults";

function App() {
  // Simple state for filters
  const [parsedFilters, setParsedFilters] = useState(null);
  const [sidebarFilters, setSidebarFilters] = useState({});
  const [activeTab, setActiveTab] = useState("companies"); // "companies" or "people"
  const [forcePeopleSkeleton, setForcePeopleSkeleton] = useState(false);
  const [filterData, setFilterData] = useState(null);
  const [clearQuerySignal, setClearQuerySignal] = useState(false);

  // Function to handle tab switching - preserve results by default
  const handleTabSwitch = useCallback((newTab, preserveFilters = false, specificFilters = null) => {
    if (preserveFilters && specificFilters) {
      // Keep specific filters when switching tabs
      setActiveTab(newTab);
      
      // Apply the specific filters after tab is changed
      if (newTab === "people") {
        // Handle people-specific filters
        const newPeopleFilters = {};
        
        // Map company names if provided
        if (specificFilters.companies && specificFilters.companies.length > 0) {
          newPeopleFilters.current_employers_name = specificFilters.companies;
        }
        
        // Map specific roles if provided
        if (specificFilters.roles && specificFilters.roles.length > 0) {
          newPeopleFilters.current_employers_title = specificFilters.roles;
        }
        
        // Update sidebar filters with the new people-specific filters
        setSidebarFilters(newPeopleFilters);
        
        // Also update parsed filters
        const newParsedFilters = {
          _source: "redirect",
          CURRENT_COMPANY: specificFilters.companies || [],
          CURRENT_TITLE: specificFilters.roles || []
        };
        setParsedFilters(newParsedFilters);
      }
    } else {
      // Just switch tabs without clearing results
      setActiveTab(newTab);
    }
  }, []);
  
  // Function to redirect from company to people tab with specific filters
  const redirectToPeopleTab = useCallback((options) => {
    handleTabSwitch("people", true, options);
  }, [handleTabSwitch]);

  // Fetch filter data on component mount
  useEffect(() => {
    const fetchFilterData = async () => {
      try {
        console.log("Fetching filter data...");
        const response = await fetch("/api/filter-data");
        const data = await response.json();
        console.log("Filter data response:", data);
        if (data.success) {
          setFilterData(data.data);
          console.log("Filter data set:", data.data);
        }
      } catch (error) {
        console.error("Error fetching filter data:", error);
      }
    };
    fetchFilterData();
  }, []);

  // Function to update filters from query parser
  const updateFromQuery = (filters) => {
    console.log("Raw filters received from backend:", filters);

    // Check if this should be a people search instead of company search
    const hasSpecificCompany = filters.current_employers_name && filters.current_employers_name.length > 0;
    const hasJobTitle = filters.current_employers_title && filters.current_employers_title.length > 0;
    
    if (hasSpecificCompany && hasJobTitle && activeTab === "companies") {
      // This is a people search being done in the company tab
      console.log("Detected people search in company tab - suggesting tab switch");
      // We'll let the warning be displayed by the QueryParser component
    }

    // Ensure boolean filters have default values
    const processedFilters = {
      ...filters,
      _source: "query_parser", // Add flag to indicate source
      JOB_OPPORTUNITIES:
        filters.JOB_OPPORTUNITIES !== undefined
          ? filters.JOB_OPPORTUNITIES
          : null,
      RECENTLY_CHANGED_JOBS:
        filters.RECENTLY_CHANGED_JOBS !== undefined
          ? filters.RECENTLY_CHANGED_JOBS
          : null,
      POSTED_ON_LINKEDIN:
        filters.POSTED_ON_LINKEDIN !== undefined
          ? filters.POSTED_ON_LINKEDIN
          : null,
      IN_THE_NEWS:
        filters.IN_THE_NEWS !== undefined ? filters.IN_THE_NEWS : null,
    };

    console.log("Processed filters:", processedFilters);

    setParsedFilters(processedFilters);

    // For company tab, automatically trigger search after parsing
    if (activeTab === "companies") {
      // Add a small delay to ensure state is updated
      setTimeout(() => {
        setParsedFilters(prev => ({
          ...processedFilters,
          _autoSearch: true // Add flag to trigger automatic search
        }));
      }, 100);
    }

    // Convert parsed filters to sidebar format based on active tab
    const sidebarState =
      activeTab === "companies"
        ? {
            // Company-specific fields
            industry: [],
            region: [],
            company_size: [],
            // Don't initialize annual_revenue, account_activities, job_opportunities - only add when they have values
          }
        : {
            // People-specific fields
            current_employers_name: [],
            current_employers_title: [],
            current_employers_company_industries: [],
            current_employers_seniority_level: [],
            region: [],
            skills: [],
            years_of_experience: [],
            recently_changed_jobs: null,
            tags: [],
          };

    // Map parsed filters to sidebar format based on active tab
    if (activeTab === "companies") {
      // Company filters mapping
      if (processedFilters.INDUSTRY) {
        sidebarState.industry = Array.isArray(processedFilters.INDUSTRY)
          ? processedFilters.INDUSTRY
          : [processedFilters.INDUSTRY];
      }

      if (processedFilters.REGION) {
        sidebarState.region = Array.isArray(processedFilters.REGION)
          ? processedFilters.REGION
          : [processedFilters.REGION];
      }

      if (
        processedFilters.COMPANY_HEADCOUNT &&
        processedFilters.COMPANY_HEADCOUNT !== null &&
        processedFilters.COMPANY_HEADCOUNT !== undefined &&
        (Array.isArray(processedFilters.COMPANY_HEADCOUNT)
          ? processedFilters.COMPANY_HEADCOUNT.length > 0
          : processedFilters.COMPANY_HEADCOUNT !== "")
      ) {
        let companySize = processedFilters.COMPANY_HEADCOUNT;
        if (
          typeof companySize === "object" &&
          companySize.min &&
          companySize.max
        ) {
          companySize = `${companySize.min}-${companySize.max}`;
        }
        sidebarState.company_size = Array.isArray(companySize)
          ? companySize
          : [companySize];
      }

      if (
        processedFilters.ANNUAL_REVENUE &&
        processedFilters.ANNUAL_REVENUE !== null &&
        processedFilters.ANNUAL_REVENUE !== undefined
      ) {
        let revenue = processedFilters.ANNUAL_REVENUE;
        if (typeof revenue === "object" && revenue.min && revenue.max) {
          revenue = `$${revenue.min}M-$${revenue.max}M`;
        }
        // Only add if revenue has a meaningful value (not null, undefined, or empty)
        if (
          revenue &&
          revenue !== null &&
          revenue !== undefined &&
          (Array.isArray(revenue) ? revenue.length > 0 : revenue !== "")
        ) {
          sidebarState.annual_revenue = Array.isArray(revenue)
            ? revenue
            : [revenue];
        }
      }

      if (
        processedFilters.ACCOUNT_ACTIVITIES &&
        processedFilters.ACCOUNT_ACTIVITIES !== null &&
        processedFilters.ACCOUNT_ACTIVITIES !== undefined &&
        (Array.isArray(processedFilters.ACCOUNT_ACTIVITIES)
          ? processedFilters.ACCOUNT_ACTIVITIES.length > 0
          : processedFilters.ACCOUNT_ACTIVITIES !== "")
      ) {
        sidebarState.account_activities = Array.isArray(
          processedFilters.ACCOUNT_ACTIVITIES
        )
          ? processedFilters.ACCOUNT_ACTIVITIES
          : [processedFilters.ACCOUNT_ACTIVITIES];
      }

      if (
        processedFilters.JOB_OPPORTUNITIES &&
        processedFilters.JOB_OPPORTUNITIES !== null &&
        processedFilters.JOB_OPPORTUNITIES !== undefined &&
        (Array.isArray(processedFilters.JOB_OPPORTUNITIES)
          ? processedFilters.JOB_OPPORTUNITIES.length > 0
          : processedFilters.JOB_OPPORTUNITIES !== "")
      ) {
        sidebarState.job_opportunities = Array.isArray(
          processedFilters.JOB_OPPORTUNITIES
        )
          ? processedFilters.JOB_OPPORTUNITIES
          : [processedFilters.JOB_OPPORTUNITIES];
      }

      // Add mapping for COMPANY_HEADCOUNT_GROWTH
      if (
        processedFilters.COMPANY_HEADCOUNT_GROWTH &&
        processedFilters.COMPANY_HEADCOUNT_GROWTH !== null &&
        processedFilters.COMPANY_HEADCOUNT_GROWTH !== undefined
      ) {
        sidebarState.company_headcount_growth = processedFilters.COMPANY_HEADCOUNT_GROWTH;
      }

      // Add mapping for DEPARTMENT_HEADCOUNT
      if (
        processedFilters.DEPARTMENT_HEADCOUNT &&
        processedFilters.DEPARTMENT_HEADCOUNT !== null &&
        processedFilters.DEPARTMENT_HEADCOUNT !== undefined
      ) {
        sidebarState.department_headcount = processedFilters.DEPARTMENT_HEADCOUNT;
      }
    } else {
      // People filters mapping
      if (processedFilters.CURRENT_TITLE) {
        sidebarState.current_employers_title = Array.isArray(
          processedFilters.CURRENT_TITLE
        )
          ? processedFilters.CURRENT_TITLE
          : [processedFilters.CURRENT_TITLE];
      }

      if (processedFilters.INDUSTRY) {
        sidebarState.current_employers_company_industries = Array.isArray(
          processedFilters.INDUSTRY
        )
          ? processedFilters.INDUSTRY
          : [processedFilters.INDUSTRY];
      }

      if (processedFilters.REGION) {
        sidebarState.region = Array.isArray(processedFilters.REGION)
          ? processedFilters.REGION
          : [processedFilters.REGION];
      }

      if (processedFilters.SENIORITY_LEVEL) {
        sidebarState.current_employers_seniority_level = Array.isArray(
          processedFilters.SENIORITY_LEVEL
        )
          ? processedFilters.SENIORITY_LEVEL
          : [processedFilters.SENIORITY_LEVEL];
      }

      if (processedFilters.YEARS_OF_EXPERIENCE) {
        let years = processedFilters.YEARS_OF_EXPERIENCE;
        if (typeof years === "object" && years.min && years.max) {
          years = `${years.min}-${years.max} years`;
        }
        sidebarState.years_of_experience = Array.isArray(years)
          ? years
          : [years];
      }

      if (processedFilters.TAGS) {
        const actualSkills = processedFilters.TAGS.filter(
          (tag) =>
            !["B2B", "B2C", "SaaS", "fintech", "healthtech", "AI/ML"].includes(
              tag
            )
        );
        if (actualSkills.length > 0) {
          sidebarState.skills = Array.isArray(actualSkills)
            ? actualSkills
            : [actualSkills];
        }
      }

      if (processedFilters.CURRENT_COMPANY) {
        sidebarState.current_employers_name = Array.isArray(
          processedFilters.CURRENT_COMPANY
        )
          ? processedFilters.CURRENT_COMPANY
          : [processedFilters.CURRENT_COMPANY];
      }

      // Add mapping for TAGS (B2B, SaaS, AI/ML should show as tags, not skills)
      if (processedFilters.TAGS) {
        const businessTags = processedFilters.TAGS.filter((tag) =>
          ["B2B", "B2C", "SaaS", "fintech", "healthtech", "AI/ML"].includes(tag)
        );
        if (businessTags.length > 0) {
          sidebarState.tags = Array.isArray(businessTags)
            ? businessTags
            : [businessTags];
        }
      }

      if (processedFilters.recently_changed_jobs === true) {
        sidebarState.recently_changed_jobs = true;
      } else if (processedFilters.RECENTLY_CHANGED_JOBS === true) {
        // Fallback to legacy field name
        sidebarState.recently_changed_jobs = true;
      } else {
        sidebarState.recently_changed_jobs = false;
      }
    }

    setSidebarFilters(sidebarState);
  };

  // Function to update filters from sidebar
  const updateFromSidebar = (newSidebarFilters) => {
    console.log("Sidebar filters received:", newSidebarFilters);
    console.log("Sidebar filters keys:", Object.keys(newSidebarFilters));
    setSidebarFilters(newSidebarFilters);

    // Convert sidebar filters back to parsed format based on active tab
    const newParsedFilters = parsedFilters ? { ...parsedFilters } : {};

    // Add a flag to indicate this came from sidebar
    newParsedFilters._source = "sidebar";

    if (activeTab === "companies") {
      // Map company sidebar filters back to parsed format
      if (newSidebarFilters.industry && newSidebarFilters.industry.length > 0) {
        newParsedFilters.INDUSTRY = newSidebarFilters.industry;
      } else {
        delete newParsedFilters.INDUSTRY;
      }

      if (newSidebarFilters.region && newSidebarFilters.region.length > 0) {
        newParsedFilters.REGION = newSidebarFilters.region;
      } else {
        delete newParsedFilters.REGION;
      }

      if (
        newSidebarFilters.company_size &&
        newSidebarFilters.company_size.length > 0
      ) {
        newParsedFilters.COMPANY_HEADCOUNT = newSidebarFilters.company_size;
      } else {
        delete newParsedFilters.COMPANY_HEADCOUNT;
      }

      if (
        newSidebarFilters.annual_revenue &&
        newSidebarFilters.annual_revenue.length > 0
      ) {
        newParsedFilters.ANNUAL_REVENUE = newSidebarFilters.annual_revenue;
      } else {
        delete newParsedFilters.ANNUAL_REVENUE;
      }

      if (
        newSidebarFilters.account_activities &&
        newSidebarFilters.account_activities.length > 0
      ) {
        newParsedFilters.ACCOUNT_ACTIVITIES =
          newSidebarFilters.account_activities;
      } else {
        delete newParsedFilters.ACCOUNT_ACTIVITIES;
      }

      if (
        newSidebarFilters.job_opportunities &&
        newSidebarFilters.job_opportunities.length > 0
      ) {
        newParsedFilters.JOB_OPPORTUNITIES =
          newSidebarFilters.job_opportunities;
      } else {
        delete newParsedFilters.JOB_OPPORTUNITIES;
      }

      // Add mapping for COMPANY_HEADCOUNT_GROWTH
      if (newSidebarFilters.company_headcount_growth) {
        newParsedFilters.COMPANY_HEADCOUNT_GROWTH = newSidebarFilters.company_headcount_growth;
      } else {
        delete newParsedFilters.COMPANY_HEADCOUNT_GROWTH;
      }

      // Add mapping for DEPARTMENT_HEADCOUNT
      if (newSidebarFilters.department_headcount) {
        newParsedFilters.DEPARTMENT_HEADCOUNT = newSidebarFilters.department_headcount;
      } else {
        delete newParsedFilters.DEPARTMENT_HEADCOUNT;
      }
    } else {
      // Map people sidebar filters back to parsed format
      if (
        newSidebarFilters.current_employers_name &&
        newSidebarFilters.current_employers_name.length > 0
      ) {
        newParsedFilters.CURRENT_COMPANY =
          newSidebarFilters.current_employers_name;
      } else {
        delete newParsedFilters.CURRENT_COMPANY;
      }

      if (
        newSidebarFilters.current_employers_company_industries &&
        newSidebarFilters.current_employers_company_industries.length > 0
      ) {
        newParsedFilters.INDUSTRY =
          newSidebarFilters.current_employers_company_industries;
      } else {
        delete newParsedFilters.INDUSTRY;
      }

      if (newSidebarFilters.region && newSidebarFilters.region.length > 0) {
        newParsedFilters.REGION = newSidebarFilters.region;
      } else {
        delete newParsedFilters.REGION;
      }

      if (
        newSidebarFilters.current_employers_seniority_level &&
        newSidebarFilters.current_employers_seniority_level.length > 0
      ) {
        newParsedFilters.SENIORITY_LEVEL =
          newSidebarFilters.current_employers_seniority_level;
      } else {
        delete newParsedFilters.SENIORITY_LEVEL;
      }

      if (
        newSidebarFilters.years_of_experience &&
        newSidebarFilters.years_of_experience.length > 0
      ) {
        newParsedFilters.YEARS_OF_EXPERIENCE =
          newSidebarFilters.years_of_experience;
      } else {
        delete newParsedFilters.YEARS_OF_EXPERIENCE;
      }

      if (newSidebarFilters.skills && newSidebarFilters.skills.length > 0) {
        newParsedFilters.skills = newSidebarFilters.skills;
      } else {
        delete newParsedFilters.skills;
      }

      if (newSidebarFilters.recently_changed_jobs === true) {
        newParsedFilters.RECENTLY_CHANGED_JOBS = true;
      } else {
        newParsedFilters.RECENTLY_CHANGED_JOBS = false;
      }

      if (
        newSidebarFilters.current_employers_title &&
        newSidebarFilters.current_employers_title.length > 0
      ) {
        newParsedFilters.CURRENT_TITLE =
          newSidebarFilters.current_employers_title;
      } else {
        delete newParsedFilters.CURRENT_TITLE;
      }

      if (newSidebarFilters.tags && newSidebarFilters.tags.length > 0) {
        newParsedFilters.TAGS = newSidebarFilters.tags;
      } else {
        delete newParsedFilters.TAGS;
      }
    }

    console.log("Mapped parsed filters:", newParsedFilters);
    setParsedFilters(newParsedFilters);
  };

  const handleClearAll = () => {
    // Clear all filters and results
    setForcePeopleSkeleton(true);
    setSidebarFilters({});
    setParsedFilters(null);
    // Clear the query input
    setClearQuerySignal(true);
    // Reset the clear signal after a short delay
    setTimeout(() => setClearQuerySignal(false), 100);
    // remove skeleton shortly after to allow UI to reset
    setTimeout(() => setForcePeopleSkeleton(false), 600);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md shadow-lg border-b border-gray-200/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                Lead Generation App
              </h1>
            </div>

            {/* Tab Navigation */}
            <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => handleTabSwitch("companies")}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "companies"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <div className="flex items-center space-x-2">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                    />
                  </svg>
                  <span>Companies</span>
                </div>
              </button>
              <button
                onClick={() => handleTabSwitch("people")}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "people"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <div className="flex items-center space-x-2">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                  <span>People</span>
                </div>
              </button>
            </div>

            <div className="flex items-center space-x-4">
              <div className="hidden md:flex items-center space-x-2 text-sm text-gray-500">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                <span>Ready to discover leads</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex min-h-screen">
        {/* Sidebar - Render based on active tab */}
        {activeTab === "companies" ? (
          <CompanySidebar
            sidebarFilters={sidebarFilters}
            onSidebarChange={updateFromSidebar}
            onClearAll={handleClearAll}
            filterData={filterData}
          />
        ) : (
          <PeopleSidebar
            sidebarFilters={sidebarFilters}
            onSidebarChange={updateFromSidebar}
            onClearAll={handleClearAll}
            filterData={filterData}
          />
        )}

        {/* Main Content */}
        <main className="flex-1 ml-80">
          <div className="w-full px-6 py-8">
            <div className="space-y-8">
              <QueryParser
                parsedFilters={parsedFilters}
                onQueryParsed={updateFromQuery}
                onClearQuery={clearQuerySignal}
              />

              {/* Show Results based on active tab */}
              {parsedFilters && Object.keys(parsedFilters).length > 0 && (
                <>
                  {activeTab === "companies" && (
                    <CompanyResults 
                      parsedFilters={parsedFilters}
                      onRedirectToPeople={redirectToPeopleTab} 
                    />
                  )}
                  {activeTab === "people" && (
                    <PeopleResults
                      parsedFilters={parsedFilters}
                      forceSkeleton={forcePeopleSkeleton}
                      onBackToCompanies={() => handleTabSwitch("companies")}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

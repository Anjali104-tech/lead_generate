import React, { useState, useEffect } from "react";

const Sidebar = ({
  sidebarFilters,
  onSidebarChange,
  activeTab = "companies",
  onClearAll,
  filterData,
}) => {
  console.log('Sidebar filterData:', filterData);
  
  const [expandedSections, setExpandedSections] = useState({
    // Shared sections
    industries: false,
    regions: false,

    // Company tab sections
    companySize: false,
    companyGrowth: false,
    annualRevenue: false,
    departmentSize: false,
    departmentGrowth: false,
    accountActivities: false,
    jobOpportunities: false,

    // People tab sections - Core Person Fields
    skills: false,

    // Experience Summary Fields
    yearsOfExperience: false,
    recentlyChangedJobs: false,

    // Current Employers Fields
    currentEmployers: false,
    currentEmployersTitle: false,
    currentEmployersSeniorityLevel: false,
  });

  // Close all sections when switching tabs
  useEffect(() => {
    setExpandedSections({
      industries: false,
      regions: false,
      companySize: false,
      companyGrowth: false,
      annualRevenue: false,
      departmentSize: false,
      departmentGrowth: false,
      accountActivities: false,
      jobOpportunities: false,
      skills: false,
      yearsOfExperience: false,
      recentlyChangedJobs: false,
      currentEmployers: false,
      currentEmployersTitle: false,
      currentEmployersSeniorityLevel: false,
    });
  }, [activeTab]);

  const toggleSection = (key) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateFilter = (filterType, value) => {
    onSidebarChange({
      ...sidebarFilters,
      [filterType]: value,
    });
  };

  const clearAllFilters = () => {
    onSidebarChange({});
    if (onClearAll) onClearAll();
  };

  const hasActiveFilters = Object.values(sidebarFilters).some((value) => {
    if (Array.isArray(value)) {
      return value.length > 0;
    }
    return value !== null && value !== undefined && value !== false;
  });

  return (
    <div
      className="fixed left-0 top-16 w-80 bg-white border-r border-gray-200 flex flex-col"
      style={{ height: "calc(100vh - 4rem)" }}
    >
      {/* Header */}
      <div className="p-6 border-b border-gray-200 flex-shrink-0">
        <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-blue-900 flex items-center space-x-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Active Filters</span>
              </h3>
              <button
                onClick={clearAllFilters}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                Clear All
              </button>
            </div>
            
            <div className="flex flex-wrap gap-2">
              {Object.entries(sidebarFilters).map(([key, value]) => {
                if (!value || (Array.isArray(value) && value.length === 0) || value === false) return null;
                
                let displayValue = value;
                if (Array.isArray(value)) {
                  displayValue = value.join(', ');
                } else if (typeof value === 'boolean') {
                  displayValue = value ? 'Yes' : 'No';
                }
                
                return (
                  <span 
                    key={key} 
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    <span className="font-semibold mr-1">{key.replace(/_/g, ' ').toLowerCase()}:</span>
                    <span className="truncate max-w-24">{displayValue}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Shared Sections */}
        <FilterSection
          title="Industries"
          isExpanded={expandedSections.industries}
          onToggle={() => toggleSection("industries")}
          hasActiveFilters={
            (sidebarFilters.current_employers_company_industries || []).length >
            0
          }
        >
          <AutocompleteDropdown
            filterType="current_employers.company_industries"
            value={sidebarFilters.current_employers_company_industries || []}
            onChange={(value) =>
              updateFilter("current_employers_company_industries", value)
            }
            placeholder="Search industries..."
          />
        </FilterSection>

        <FilterSection
          title="Regions"
          isExpanded={expandedSections.regions}
          onToggle={() => toggleSection("regions")}
          hasActiveFilters={(sidebarFilters.region || []).length > 0}
        >
          <AutocompleteDropdown
            filterType="region"
            value={sidebarFilters.region || []}
            onChange={(value) => updateFilter("region", value)}
            placeholder="Search regions..."
          />
        </FilterSection>

        {/* Company-specific filters */}
        {activeTab === "companies" && (
          <>
            <FilterSection
              title="Company Size"
              isExpanded={expandedSections.companySize}
              onToggle={() => toggleSection("companySize")}
              hasActiveFilters={
                (sidebarFilters.COMPANY_HEADCOUNT || []).length > 0
              }
            >
              <MultiSelectDropdown
                options={[
                  "1-10",
                  "11-50",
                  "51-200",
                  "201-500",
                  "501-1,000",
                  "1,001-5,000",
                  "5,001-10,000",
                  "10,001+",
                ]}
                value={sidebarFilters.COMPANY_HEADCOUNT || []}
                onChange={(value) => updateFilter("COMPANY_HEADCOUNT", value)}
                placeholder="Select company size..."
              />
            </FilterSection>

            <FilterSection
              title="Company Growth"
              isExpanded={expandedSections.companyGrowth}
              onToggle={() => toggleSection("companyGrowth")}
              hasActiveFilters={!!sidebarFilters.COMPANY_HEADCOUNT_GROWTH}
            >
              <RadioGroup
                options={[
                  { label: "Growing", value: "growing" },
                  { label: "Stable", value: "stable" },
                  { label: "Declining", value: "declining" },
                ]}
                value={sidebarFilters.COMPANY_HEADCOUNT_GROWTH}
                onChange={(value) =>
                  updateFilter("COMPANY_HEADCOUNT_GROWTH", value)
                }
              />
            </FilterSection>

            <FilterSection
              title="Annual Revenue"
              isExpanded={expandedSections.annualRevenue}
              onToggle={() => toggleSection("annualRevenue")}
              hasActiveFilters={!!sidebarFilters.ANNUAL_REVENUE}
            >
              <RadioGroup
                options={[
                  { label: "Under $1M", value: "under_1m" },
                  { label: "$1M - $10M", value: "1m_to_10m" },
                  { label: "$10M - $100M", value: "10m_to_100m" },
                  { label: "$100M - $1B", value: "100m_to_1b" },
                  { label: "Over $1B", value: "over_1b" },
                ]}
                value={sidebarFilters.ANNUAL_REVENUE}
                onChange={(value) => updateFilter("ANNUAL_REVENUE", value)}
              />
            </FilterSection>

            <FilterSection
              title="Department Size"
              isExpanded={expandedSections.departmentSize}
              onToggle={() => toggleSection("departmentSize")}
              hasActiveFilters={!!sidebarFilters.DEPARTMENT_HEADCOUNT}
            >
              <RadioGroup
                options={[
                  { label: "1-10", value: "1-10" },
                  { label: "11-50", value: "11-50" },
                  { label: "51-200", value: "51-200" },
                  { label: "201-500", value: "201-500" },
                  { label: "500+", value: "500+" },
                ]}
                value={sidebarFilters.DEPARTMENT_HEADCOUNT}
                onChange={(value) =>
                  updateFilter("DEPARTMENT_HEADCOUNT", value)
                }
              />
            </FilterSection>

            <FilterSection
              title="Department Growth"
              isExpanded={expandedSections.departmentGrowth}
              onToggle={() => toggleSection("departmentGrowth")}
              hasActiveFilters={!!sidebarFilters.DEPARTMENT_HEADCOUNT_GROWTH}
            >
              <RadioGroup
                options={[
                  { label: "Growing", value: "growing" },
                  { label: "Stable", value: "stable" },
                  { label: "Declining", value: "declining" },
                ]}
                value={sidebarFilters.DEPARTMENT_HEADCOUNT_GROWTH}
                onChange={(value) =>
                  updateFilter("DEPARTMENT_HEADCOUNT_GROWTH", value)
                }
              />
            </FilterSection>

            <FilterSection
              title="Account Activities"
              isExpanded={expandedSections.accountActivities}
              onToggle={() => toggleSection("accountActivities")}
              hasActiveFilters={
                (sidebarFilters.ACCOUNT_ACTIVITIES || []).length > 0
              }
            >
              <MultiSelectDropdown
                options={[
                  "Recently Funded",
                  "Recently Acquired",
                  "Recently IPO'd",
                  "Hiring Aggressively",
                  "Expanding to New Markets",
                  "Launching New Products",
                ]}
                value={sidebarFilters.ACCOUNT_ACTIVITIES || []}
                onChange={(value) => updateFilter("ACCOUNT_ACTIVITIES", value)}
                placeholder="Select activities..."
              />
            </FilterSection>

            <FilterSection
              title="Job Opportunities"
              isExpanded={expandedSections.jobOpportunities}
              onToggle={() => toggleSection("jobOpportunities")}
              hasActiveFilters={
                (sidebarFilters.JOB_OPPORTUNITIES || []).length > 0
              }
            >
              <MultiSelectDropdown
                options={[
                  "Engineering",
                  "Sales",
                  "Marketing",
                  "Product",
                  "Design",
                  "Operations",
                  "Finance",
                  "HR",
                ]}
                value={sidebarFilters.JOB_OPPORTUNITIES || []}
                onChange={(value) => updateFilter("JOB_OPPORTUNITIES", value)}
                placeholder="Select job categories..."
              />
            </FilterSection>
          </>
        )}

        {/* People-specific filters */}
        {activeTab === "people" && (
          <>
            {/* Core Person Fields */}
            <FilterSection
              title="Skills"
              isExpanded={expandedSections.skills}
              onToggle={() => toggleSection("skills")}
              hasActiveFilters={(sidebarFilters.skills || []).length > 0}
            >
              <MultiSelectDropdown
                options={filterData?.skills || [
                  "JavaScript",
                  "React",
                  "Node.js",
                  "Python",
                  "Java",
                  "C++",
                  "C#",
                  "Go",
                  "Rust",
                  "TypeScript",
                  "Angular",
                  "Vue.js",
                  "AWS",
                  "Azure",
                  "GCP",
                  "Docker",
                  "Kubernetes",
                  "Machine Learning",
                  "AI/ML",
                  "Data Science",
                  "Product Management",
                  "Agile",
                  "Scrum",
                  "Leadership",
                  "Strategic Planning",
                  "Sales",
                  "Marketing",
                  "Finance",
                  "HR",
                  "Operations"
                ]}
                value={sidebarFilters.skills || []}
                onChange={(value) => updateFilter("skills", value)}
                placeholder="Select skills..."
              />
            </FilterSection>

            {/* Experience Summary Fields */}
            <FilterSection
              title="Years of Experience"
              isExpanded={expandedSections.yearsOfExperience}
              onToggle={() => toggleSection("yearsOfExperience")}
              hasActiveFilters={
                (sidebarFilters.years_of_experience || []).length > 0
              }
            >
              <MultiSelectDropdown
                options={[
                  "Less than 1 year",
                  "1 to 2 years",
                  "3 to 5 years",
                  "6 to 10 years",
                  "More than 10 years",
                ]}
                value={sidebarFilters.years_of_experience || []}
                onChange={(value) => updateFilter("years_of_experience", value)}
                placeholder="Select experience levels..."
              />
            </FilterSection>

            <FilterSection
              title="Recently Changed Jobs"
              isExpanded={expandedSections.recentlyChangedJobs}
              onToggle={() => toggleSection("recentlyChangedJobs")}
              hasActiveFilters={
                typeof sidebarFilters.recently_changed_jobs === "boolean"
              }
            >
              <div className="space-y-3">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={sidebarFilters.recently_changed_jobs || false}
                    onChange={(e) =>
                      updateFilter("recently_changed_jobs", e.target.checked)
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700">
                    Recently Changed Jobs
                  </span>
                </label>
              </div>
            </FilterSection>

            {/* Current Employers Fields */}
            <FilterSection
              title="Current Company"
              isExpanded={expandedSections.currentEmployers}
              onToggle={() => toggleSection("currentEmployers")}
              hasActiveFilters={
                (sidebarFilters.current_employers_name || []).length > 0
              }
            >
              <MultiSelectDropdown
                options={[
                  "Google",
                  "Microsoft",
                  "Apple",
                  "Amazon",
                  "Meta",
                  "Netflix",
                  "Stripe",
                  "Airbnb",
                  "Uber",
                  "Lyft",
                  "Salesforce",
                  "Adobe",
                  "Oracle",
                  "IBM",
                  "Intel",
                ]}
                value={sidebarFilters.current_employers_name || []}
                onChange={(value) =>
                  updateFilter("current_employers_name", value)
                }
                placeholder="Select companies..."
              />
            </FilterSection>



            <FilterSection
              title="Current Job Title"
              isExpanded={expandedSections.currentEmployersTitle}
              onToggle={() => toggleSection("currentEmployersTitle")}
              hasActiveFilters={
                (sidebarFilters.current_employers_title || []).length > 0
              }
            >
              <AutocompleteDropdown
                filterType="current_employers.title"
                value={sidebarFilters.current_employers_title || []}
                onChange={(value) =>
                  updateFilter("current_employers_title", value)
                }
                placeholder="Search job titles..."
              />
            </FilterSection>





            <FilterSection
              title="Current Seniority Level"
              isExpanded={expandedSections.currentEmployersSeniorityLevel}
              onToggle={() => toggleSection("currentEmployersSeniorityLevel")}
              hasActiveFilters={
                (sidebarFilters.current_employers_seniority_level || [])
                  .length > 0
              }
            >
              <MultiSelectDropdown
                options={filterData?.seniorityLevels || [
                  "Owner / Partner",
                  "CXO",
                  "Vice President",
                  "Director",
                  "Experienced Manager",
                  "Entry Level Manager",
                  "Strategic",
                  "Senior",
                  "Entry Level",
                  "In Training"
                ]}
                value={sidebarFilters.current_employers_seniority_level || []}
                onChange={(value) =>
                  updateFilter("current_employers_seniority_level", value)
                }
                placeholder="Select seniority levels..."
              />
            </FilterSection>










          </>
        )}
      </div>

      {/* Clear All Button */}
      <div className="p-6 border-t border-gray-200 flex-shrink-0">
        <button
          onClick={clearAllFilters}
          className="w-full bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 transition-colors"
          disabled={!hasActiveFilters}
        >
          Clear All Filters
        </button>
      </div>
    </div>
  );
};

const FilterSection = ({
  title,
  isExpanded,
  onToggle,
  hasActiveFilters,
  children,
}) => {
  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between text-left p-2 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium text-gray-900">{title}</span>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">
              Active
            </span>
          )}
        </div>
        <div className="flex items-center space-x-2">
          <svg
            className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>
      </button>
      {isExpanded && <div className="mt-3 animate-fadeIn">{children}</div>}
    </div>
  );
};

const MultiSelectDropdown = ({
  options,
  value = [],
  onChange,
  placeholder,
}) => {
  const handleToggle = (option) => {
    const newValue = value.includes(option)
      ? value.filter((v) => v !== option)
      : [...value, option];
    onChange(newValue);
  };

  return (
    <div className="border border-gray-300 rounded-md p-2 bg-white">
      {value.length === 0 ? (
        <span className="text-gray-500 text-sm">{placeholder}</span>
      ) : (
        <div className="flex flex-wrap gap-1 mb-2">
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
            >
              {item}
              <button
                type="button"
                onClick={() => handleToggle(item)}
                className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full text-blue-400 hover:bg-blue-200 hover:text-blue-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="max-h-48 overflow-auto">
        {options.map((option) => (
          <label
            key={option}
            className="flex items-center px-2 py-1 hover:bg-gray-50 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={value.includes(option)}
              onChange={() => handleToggle(option)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="ml-2 text-sm text-gray-700">{option}</span>
          </label>
        ))}
      </div>
    </div>
  );
};

const RadioGroup = ({ options, value, onChange }) => {
  return (
    <div className="space-y-2">
      {options.map((option) => (
        <label key={String(option.value)} className="flex items-center">
          <input
            type="radio"
            value={String(option.value)}
            checked={String(value) === String(option.value)}
            onChange={() => onChange(option.value)}
            className="rounded-full border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="ml-2 text-sm text-gray-700">{option.label}</span>
        </label>
      ))}
    </div>
  );
};

const AutocompleteDropdown = ({
  filterType,
  value = [],
  onChange,
  placeholder,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [debounceTimer, setDebounceTimer] = useState(null);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    };
  }, [debounceTimer]);

  const fetchSuggestions = async (query) => {
    if (!query || query.length < 2) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    try {
      console.log('Fetching suggestions for:', { filterType, query });
      const response = await fetch(
        `/api/people-autocomplete?filter_type=${filterType}&query=${encodeURIComponent(query)}&count=10`
      );
      console.log('Response status:', response.status);
      const data = await response.json();
      console.log('Response data:', data);
      if (data.success) {
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error("Error fetching suggestions:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchTerm(query);
    
    // Clear previous timer
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    
    // Set new timer for debouncing
    const newTimer = setTimeout(() => {
      fetchSuggestions(query);
    }, 300); // 300ms delay
    
    setDebounceTimer(newTimer);
  };

  const handleSuggestionClick = (suggestion) => {
    if (!value.includes(suggestion)) {
      onChange([...value, suggestion]);
    }
    setSearchTerm("");
    setSuggestions([]);
  };

  const handleRemove = (item) => {
    onChange(value.filter((v) => v !== item));
  };

  return (
    <div className="border border-gray-300 rounded-md p-2 bg-white">
      {/* Search Input */}
      <input
        type="text"
        value={searchTerm}
        onChange={handleSearchChange}
        placeholder={placeholder}
        className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />

      {/* Selected Values */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
            >
              {item}
              <button
                type="button"
                onClick={() => handleRemove(item)}
                className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full text-blue-400 hover:bg-blue-200 hover:text-blue-500"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Suggestions */}
      {(suggestions.length > 0 || isLoading || (searchTerm.length >= 2 && suggestions.length === 0)) && (
        <div className="mt-2 max-h-48 overflow-auto border border-gray-200 rounded-md">
          {isLoading ? (
            <div className="px-2 py-1 text-sm text-gray-500 flex items-center">
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Searching...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-2 py-1 text-sm text-gray-500">No suggestions found</div>
          ) : (
            suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => handleSuggestionClick(suggestion)}
                className="w-full text-left px-2 py-1 text-sm hover:bg-gray-50 cursor-pointer"
              >
                {suggestion}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default Sidebar;

import React, { useState, useEffect } from "react";

const CompanySidebar = ({
  sidebarFilters,
  onSidebarChange,
  onClearAll,
  filterData,
}) => {
  console.log("CompanySidebar filterData:", filterData);

  const [expandedSections, setExpandedSections] = useState({
    industries: false,
    regions: false,
    companySize: false,
    annualRevenue: false,
    accountActivities: false,
    jobOpportunities: false,
    companyHeadcountGrowth: false,
    departmentHeadcountGrowth: false,
    departmentHeadcount: false,
    companyType: false,
    fortune: false,
    numOfFollowers: false,
    keyword: false,
  });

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
      className="fixed left-0 top-16 w-80 bg-gradient-to-b from-white to-gray-50 border-r-2 border-gray-200 flex flex-col shadow-lg"
      style={{ height: "calc(100vh - 4rem)" }}
    >
      {/* Header */}
      <div className="p-6 border-b-2 border-gray-200 flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50">
        <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
          <svg
            className="w-5 h-5 text-blue-600"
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
          <span>Company Filters</span>
        </h2>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-lg shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-blue-900 flex items-center space-x-2">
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
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                  />
                </svg>
                <span>Active Filters</span>
              </h3>
              <button
                onClick={clearAllFilters}
                className="text-xs text-blue-600 hover:text-blue-800 font-semibold hover:bg-blue-100 px-2 py-1 rounded transition-colors"
              >
                Clear All
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(sidebarFilters).map(([key, value]) => {
                if (
                  !value ||
                  (Array.isArray(value) && value.length === 0) ||
                  value === false
                )
                  return null;

                let displayValue = value;
                if (Array.isArray(value)) {
                  displayValue = value.join(", ");
                } else if (typeof value === "boolean") {
                  displayValue = value ? "Yes" : "No";
                } else if (typeof value === "object" && value !== null) {
                  // Handle object values like {min: 20, max: 50}
                  if (value.min !== undefined && value.max !== undefined) {
                    if (value.sub_filter) {
                      displayValue = `${value.sub_filter}: ${value.min}-${value.max}`;
                    } else {
                      displayValue = `${value.min}-${value.max}`;
                    }
                  } else {
                    displayValue = JSON.stringify(value);
                  }
                }

                return (
                  <span
                    key={key}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    <span className="font-semibold mr-1">
                      {key.replace(/_/g, " ").toLowerCase()}:
                    </span>
                    <span className="truncate max-w-24">{displayValue}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Company-specific filters */}
        <FilterSection
          title="Industries"
          isExpanded={expandedSections.industries}
          onToggle={() => toggleSection("industries")}
          hasActiveFilters={(sidebarFilters.industry || []).length > 0}
        >
          <CompanyAutocompleteDropdown
            filterType="industry"
            value={sidebarFilters.industry || []}
            onChange={(value) => updateFilter("industry", value)}
            placeholder="Search industries..."
          />
        </FilterSection>

        <FilterSection
          title="Regions"
          isExpanded={expandedSections.regions}
          onToggle={() => toggleSection("regions")}
          hasActiveFilters={(sidebarFilters.region || []).length > 0}
        >
          <CompanyAutocompleteDropdown
            filterType="region"
            value={sidebarFilters.region || []}
            onChange={(value) => updateFilter("region", value)}
            placeholder="Search regions..."
          />
        </FilterSection>

        <FilterSection
          title="Company Size"
          isExpanded={expandedSections.companySize}
          onToggle={() => toggleSection("companySize")}
          hasActiveFilters={(sidebarFilters.company_size || []).length > 0}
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
            value={sidebarFilters.company_size || []}
            onChange={(value) => updateFilter("company_size", value)}
            placeholder="Select company size..."
          />
        </FilterSection>

        <FilterSection
          title="Annual Revenue"
          isExpanded={expandedSections.annualRevenue}
          onToggle={() => toggleSection("annualRevenue")}
          hasActiveFilters={(sidebarFilters.annual_revenue || []).length > 0}
        >
          <MultiSelectDropdown
            options={[
              "Under $1M",
              "$1M - $10M",
              "$10M - $100M",
              "$100M - $1B",
              "Over $1B",
            ]}
            value={sidebarFilters.annual_revenue || []}
            onChange={(value) => updateFilter("annual_revenue", value)}
            placeholder="Select revenue range..."
          />
        </FilterSection>

        <FilterSection
          title="Account Activities"
          isExpanded={expandedSections.accountActivities}
          onToggle={() => toggleSection("accountActivities")}
          hasActiveFilters={
            (sidebarFilters.account_activities || []).length > 0
          }
        >
          <MultiSelectDropdown
            options={[
              "Senior leadership changes in last 3 months",
              "Funding events in past 12 months",
            ]}
            value={sidebarFilters.account_activities || []}
            onChange={(value) => updateFilter("account_activities", value)}
            placeholder="Select activities..."
          />
        </FilterSection>

        <FilterSection
          title="Job Opportunities"
          isExpanded={expandedSections.jobOpportunities}
          onToggle={() => toggleSection("jobOpportunities")}
          hasActiveFilters={(sidebarFilters.job_opportunities || []).length > 0}
        >
          <MultiSelectDropdown
            options={["Hiring on Linkedin"]}
            value={sidebarFilters.job_opportunities || []}
            onChange={(value) => updateFilter("job_opportunities", value)}
            placeholder="Select job opportunities..."
          />
        </FilterSection>

        <FilterSection
          title="Company Headcount Growth"
          isExpanded={expandedSections.companyHeadcountGrowth}
          onToggle={() => toggleSection("companyHeadcountGrowth")}
          hasActiveFilters={
            sidebarFilters.company_headcount_growth !== undefined &&
            sidebarFilters.company_headcount_growth !== null
          }
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700 mb-2">
              Growth Percentage Range
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Min %"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.company_headcount_growth?.min || ""}
                  onChange={(e) =>
                    updateFilter("company_headcount_growth", {
                      ...sidebarFilters.company_headcount_growth,
                      min: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
              <span className="text-gray-500 text-sm font-medium">to</span>
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Max %"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.company_headcount_growth?.max || ""}
                  onChange={(e) =>
                    updateFilter("company_headcount_growth", {
                      ...sidebarFilters.company_headcount_growth,
                      max: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
              <span className="text-gray-500 text-sm font-medium">%</span>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Enter the growth percentage range (e.g., 20-50)
            </div>
          </div>
        </FilterSection>

        <FilterSection
          title="Department Headcount"
          isExpanded={expandedSections.departmentHeadcount}
          onToggle={() => toggleSection("departmentHeadcount")}
          hasActiveFilters={
            sidebarFilters.department_headcount !== undefined &&
            sidebarFilters.department_headcount !== null
          }
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700 mb-2">
              Department & Size
            </div>
            <div className="relative">
              <select
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm appearance-none bg-white"
                value={sidebarFilters.department_headcount?.sub_filter || ""}
                onChange={(e) =>
                  updateFilter("department_headcount", {
                    ...sidebarFilters.department_headcount,
                    sub_filter: e.target.value,
                  })
                }
              >
                <option value="">Select Department</option>
                <option value="Accounting">Accounting</option>
                <option value="Administrative">Administrative</option>
                <option value="Arts and Design">Arts and Design</option>
                <option value="Business Development">Business Development</option>
                <option value="Community and Social Services">Community and Social Services</option>
                <option value="Consulting">Consulting</option>
                <option value="Education">Education</option>
                <option value="Engineering">Engineering</option>
                <option value="Entrepreneurship">Entrepreneurship</option>
                <option value="Finance">Finance</option>
                <option value="Healthcare Services">Healthcare Services</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Information Technology">Information Technology</option>
                <option value="Legal">Legal</option>
                <option value="Marketing">Marketing</option>
                <option value="Media and Communication">Media and Communication</option>
                <option value="Military and Protective Services">Military and Protective Services</option>
                <option value="Operations">Operations</option>
                <option value="Product Management">Product Management</option>
                <option value="Program and Project Management">Program and Project Management</option>
                <option value="Purchasing">Purchasing</option>
                <option value="Quality Assurance">Quality Assurance</option>
                <option value="Real Estate">Real Estate</option>
                <option value="Research">Research</option>
                <option value="Sales">Sales</option>
                <option value="Customer Success and Support">Customer Success and Support</option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg
                  className="w-4 h-4 text-gray-400"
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
            </div>
            <div className="text-sm font-medium text-gray-700 mb-2">
              Employee Count Range
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Min employees"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.department_headcount?.min || ""}
                  onChange={(e) =>
                    updateFilter("department_headcount", {
                      ...sidebarFilters.department_headcount,
                      min: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
              <span className="text-gray-500 text-sm font-medium">to</span>
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Max employees"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.department_headcount?.max || ""}
                  onChange={(e) =>
                    updateFilter("department_headcount", {
                      ...sidebarFilters.department_headcount,
                      max: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Enter the employee count range for the selected department
            </div>
          </div>
        </FilterSection>

        <FilterSection
          title="Department Headcount Growth"
          isExpanded={expandedSections.departmentHeadcountGrowth}
          onToggle={() => toggleSection("departmentHeadcountGrowth")}
          hasActiveFilters={
            sidebarFilters.department_headcount_growth !== undefined &&
            sidebarFilters.department_headcount_growth !== null
          }
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700 mb-2">
              Department
            </div>
            <div className="relative">
              <select
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm appearance-none bg-white"
                value={sidebarFilters.department_headcount_growth?.sub_filter || ""}
                onChange={(e) =>
                  updateFilter("department_headcount_growth", {
                    ...sidebarFilters.department_headcount_growth,
                    sub_filter: e.target.value,
                  })
                }
              >
                <option value="">Select Department</option>
                <option value="Accounting">Accounting</option>
                <option value="Administrative">Administrative</option>
                <option value="Engineering">Engineering</option>
                <option value="Finance">Finance</option>
                <option value="Human Resources">Human Resources</option>
                <option value="Information Technology">Information Technology</option>
                <option value="Marketing">Marketing</option>
                <option value="Operations">Operations</option>
                <option value="Product Management">Product Management</option>
                <option value="Sales">Sales</option>
              </select>
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                <svg
                  className="w-4 h-4 text-gray-400"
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
            </div>
            <div className="text-sm font-medium text-gray-700 mb-2">
              Growth Percentage Range
            </div>
            <div className="flex items-center space-x-2">
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Min %"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.department_headcount_growth?.min || ""}
                  onChange={(e) =>
                    updateFilter("department_headcount_growth", {
                      ...sidebarFilters.department_headcount_growth,
                      min: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
              <span className="text-gray-500 text-sm font-medium">to</span>
              <div className="flex-1">
                <input
                  type="number"
                  placeholder="Max %"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  value={sidebarFilters.department_headcount_growth?.max || ""}
                  onChange={(e) =>
                    updateFilter("department_headcount_growth", {
                      ...sidebarFilters.department_headcount_growth,
                      max: e.target.value
                        ? parseInt(e.target.value)
                        : undefined,
                    })
                  }
                />
              </div>
              <span className="text-gray-500 text-sm font-medium">%</span>
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Enter the growth percentage range for the selected department
            </div>
          </div>
        </FilterSection>

        <FilterSection
          title="Company Type"
          isExpanded={expandedSections.companyType}
          onToggle={() => toggleSection("companyType")}
          hasActiveFilters={(sidebarFilters.company_type || []).length > 0}
        >
          <MultiSelectDropdown
            options={[
              "Public Company",
              "Privately Held",
              "Non Profit",
              "Educational Institution",
              "Partnership",
              "Self Employed",
              "Self Owned",
              "Government Agency"
            ]}
            value={sidebarFilters.company_type || []}
            onChange={(value) => updateFilter("company_type", value)}
            placeholder="Select company types..."
          />
        </FilterSection>

        <FilterSection
          title="Fortune Ranking"
          isExpanded={expandedSections.fortune}
          onToggle={() => toggleSection("fortune")}
          hasActiveFilters={(sidebarFilters.fortune || []).length > 0}
        >
          <MultiSelectDropdown
            options={[
              "Fortune 50", 
              "Fortune 51-100", 
              "Fortune 101-250", 
              "Fortune 251-500"
            ]}
            value={sidebarFilters.fortune || []}
            onChange={(value) => updateFilter("fortune", value)}
            placeholder="Select fortune ranking..."
          />
        </FilterSection>

        <FilterSection
          title="Number of Followers"
          isExpanded={expandedSections.numOfFollowers}
          onToggle={() => toggleSection("numOfFollowers")}
          hasActiveFilters={(sidebarFilters.num_of_followers || []).length > 0}
        >
          <MultiSelectDropdown
            options={[
              "1-50", 
              "51-100", 
              "101-1000", 
              "1001-5000", 
              "5001+"
            ]}
            value={sidebarFilters.num_of_followers || []}
            onChange={(value) => updateFilter("num_of_followers", value)}
            placeholder="Select follower range..."
          />
        </FilterSection>

        <FilterSection
          title="Keyword Search"
          isExpanded={expandedSections.keyword}
          onToggle={() => toggleSection("keyword")}
          hasActiveFilters={sidebarFilters.keyword && sidebarFilters.keyword.trim().length > 0}
        >
          <div className="space-y-3">
            <div className="text-sm font-medium text-gray-700 mb-2">
              Search for specific keyword
            </div>
            <input
              type="text"
              placeholder="Enter keyword..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              value={sidebarFilters.keyword || ""}
              onChange={(e) => updateFilter("keyword", e.target.value)}
            />
            <div className="text-xs text-gray-500 mt-1">
              Enter a keyword to search across company information
            </div>
          </div>
        </FilterSection>
      </div>

      {/* Clear All Button */}
      <div className="p-6 border-t-2 border-gray-200 flex-shrink-0 bg-gradient-to-r from-gray-50 to-white">
        <button
          onClick={clearAllFilters}
          className="w-full bg-gradient-to-r from-red-500 to-red-600 text-white py-3 px-4 rounded-lg hover:from-red-600 hover:to-red-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={!hasActiveFilters}
        >
          <div className="flex items-center justify-center space-x-2">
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
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
            <span>Clear All Filters</span>
          </div>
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
        className="w-full flex items-center justify-between text-left p-3 rounded-lg border border-gray-200 bg-gradient-to-r from-gray-50 to-white hover:from-blue-50 hover:to-blue-100 hover:border-blue-300 transition-all duration-200 shadow-sm"
      >
        <div className="flex items-center space-x-2">
          <span className="text-sm font-semibold text-gray-900">{title}</span>
          {hasActiveFilters && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-700 font-medium border border-blue-200">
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
      {isExpanded && (
        <div className="mt-3 animate-fadeIn border border-gray-200 rounded-lg bg-white p-3 shadow-sm">
          {children}
        </div>
      )}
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

const CompanyAutocompleteDropdown = ({
  filterType,
  value = [],
  onChange,
  placeholder,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [debounceTimer, setDebounceTimer] = useState(null);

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
      console.log("Fetching company suggestions for:", { filterType, query });
      const response = await fetch(
        `/api/company-autocomplete?filter_type=${filterType}&query=${encodeURIComponent(
          query
        )}&count=10`
      );
      console.log("Company response status:", response.status);
      const data = await response.json();
      console.log("Company response data:", data);
      if (data.success) {
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error("Error fetching company suggestions:", error);
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    const query = e.target.value;
    setSearchTerm(query);

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    const newTimer = setTimeout(() => {
      fetchSuggestions(query);
    }, 300);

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
      <input
        type="text"
        value={searchTerm}
        onChange={handleSearchChange}
        placeholder={placeholder}
        className="w-full px-2 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />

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

      {(suggestions.length > 0 ||
        isLoading ||
        (searchTerm.length >= 2 && suggestions.length === 0)) && (
        <div className="mt-2 max-h-48 overflow-auto border border-gray-200 rounded-md">
          {isLoading ? (
            <div className="px-2 py-1 text-sm text-gray-500 flex items-center">
              <svg
                className="animate-spin -ml-1 mr-2 h-4 w-4 text-blue-500"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                ></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Searching...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-2 py-1 text-sm text-gray-500">
              No suggestions found
            </div>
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

export default CompanySidebar;

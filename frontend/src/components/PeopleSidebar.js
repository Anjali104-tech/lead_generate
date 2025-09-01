import React, { useState, useEffect } from "react";

const PeopleSidebar = ({
  sidebarFilters,
  onSidebarChange,
  onClearAll,
  filterData,
}) => {
  console.log('PeopleSidebar filterData:', filterData);
  
  const [expandedSections, setExpandedSections] = useState({
    // Core Person Fields
    skills: false,
    regions: false,
    name: false,
    headline: false,
    languages: false,
    profileLanguage: false,
    numConnections: false,

    // Experience Summary Fields
    yearsOfExperience: false,
    recentlyChangedJobs: false,
    postedOnLinkedin: false,
    inTheNews: false,

    // Current Employers Fields
    currentEmployers: false,
    currentEmployersTitle: false,
    currentEmployersSeniorityLevel: false,
    currentEmployersIndustry: false,
    yearsAtCurrentCompany: false,
    yearsInCurrentPosition: false,
    currentEmployersLocation: false,
    
    // Past Employment
    pastEmployers: false,
    pastEmployersTitle: false,
    
    // Education
    education: false,
    
    // Other
    tags: false,
    certifications: false,
    honors: false,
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
    return value === true; // Only consider true boolean values as active
  });

  return (
    <div
      className="fixed left-0 top-16 w-80 bg-gradient-to-b from-white to-gray-50 border-r-2 border-gray-200 flex flex-col shadow-lg"
      style={{ height: "calc(100vh - 4rem)" }}
    >
      {/* Header */}
      <div className="p-6 border-b-2 border-gray-200 flex-shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50">
        <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <span>People Filters</span>
        </h2>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-lg shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-blue-900 flex items-center space-x-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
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
                if (!value || (Array.isArray(value) && value.length === 0) || value === false || value === null || value === undefined) return null;
                
                let displayValue = value;
                if (Array.isArray(value)) {
                  displayValue = value.join(', ');
                } else if (typeof value === 'boolean') {
                  displayValue = value ? 'Yes' : 'No';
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
                
                                 // Map field names to user-friendly display names that match sidebar headers
                 const getDisplayName = (fieldName) => {
                   const nameMap = {
                     'current_employers_name': 'Current Company',
                     'current_employers_title': 'Current Job Title',
                     'current_employers_seniority_level': 'Current Seniority Level',
                     'current_employers_company_industries': 'Industry',
                     'years_of_experience': 'Years of Experience',
                     'recently_changed_jobs': 'Recently Changed Jobs',
                     'region': 'Region',
                     'skills': 'Skills',
                     'company_size': 'Company Size',
                     'tags': 'Tags'
                   };
                   return nameMap[fieldName] || fieldName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                 };
                
                return (
                  <span 
                    key={key} 
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                  >
                    <span className="font-semibold mr-1">{getDisplayName(key)}:</span>
                    <span className="truncate max-w-24">{displayValue}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* People-specific filters */}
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

        <FilterSection
          title="Regions"
          isExpanded={expandedSections.regions}
          onToggle={() => toggleSection("regions")}
          hasActiveFilters={(sidebarFilters.region || []).length > 0}
        >
          <PeopleAutocompleteDropdown
            filterType="region"
            value={sidebarFilters.region || []}
            onChange={(value) => updateFilter("region", value)}
            placeholder="Search regions..."
          />
        </FilterSection>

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
            sidebarFilters.recently_changed_jobs === true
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

                 <FilterSection
           title="Current Company"
           isExpanded={expandedSections.currentEmployers}
           onToggle={() => toggleSection("currentEmployers")}
           hasActiveFilters={
             (sidebarFilters.current_employers_name || []).length > 0
           }
         >
           <PeopleAutocompleteDropdown
             filterType="current_employers.name"
             value={sidebarFilters.current_employers_name || []}
             onChange={(value) =>
               updateFilter("current_employers_name", value)
             }
             placeholder="Search companies..."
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
          <PeopleAutocompleteDropdown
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

         <FilterSection
           title="Industry"
           isExpanded={expandedSections.currentEmployersIndustry}
           onToggle={() => toggleSection("currentEmployersIndustry")}
           hasActiveFilters={
             (sidebarFilters.current_employers_company_industries || [])
               .length > 0
           }
         >
           <PeopleAutocompleteDropdown
             filterType="current_employers.company_industries"
             value={sidebarFilters.current_employers_company_industries || []}
             onChange={(value) =>
               updateFilter("current_employers_company_industries", value)
             }
             placeholder="Search industries..."
           />
         </FilterSection>



         <FilterSection
           title="Years at Current Company"
           isExpanded={expandedSections.yearsAtCurrentCompany}
           onToggle={() => toggleSection("yearsAtCurrentCompany")}
           hasActiveFilters={(sidebarFilters.years_at_current_company || []).length > 0}
         >
           <MultiSelectDropdown
             options={[
               "Less than 1 year",
               "1 to 2 years",
               "3 to 5 years",
               "6 to 10 years",
               "More than 10 years"
             ]}
             value={sidebarFilters.years_at_current_company || []}
             onChange={(value) => updateFilter("years_at_current_company", value)}
             placeholder="Select time ranges..."
           />
         </FilterSection>

         <FilterSection
           title="Years in Current Position"
           isExpanded={expandedSections.yearsInCurrentPosition}
           onToggle={() => toggleSection("yearsInCurrentPosition")}
           hasActiveFilters={(sidebarFilters.years_in_current_position || []).length > 0}
         >
           <MultiSelectDropdown
             options={[
               "Less than 1 year",
               "1 to 2 years",
               "3 to 5 years",
               "6 to 10 years",
               "More than 10 years"
             ]}
             value={sidebarFilters.years_in_current_position || []}
             onChange={(value) => updateFilter("years_in_current_position", value)}
             placeholder="Select time ranges..."
           />
         </FilterSection>

         <FilterSection
           title="Past Employers"
           isExpanded={expandedSections.pastEmployers}
           onToggle={() => toggleSection("pastEmployers")}
           hasActiveFilters={(sidebarFilters.past_employers_name || []).length > 0}
         >
           <PeopleAutocompleteDropdown
             filterType="past_employers.name"
             value={sidebarFilters.past_employers_name || []}
             onChange={(value) => updateFilter("past_employers_name", value)}
             placeholder="Search past employers..."
           />
         </FilterSection>

         <FilterSection
           title="Past Job Titles"
           isExpanded={expandedSections.pastEmployersTitle}
           onToggle={() => toggleSection("pastEmployersTitle")}
           hasActiveFilters={(sidebarFilters.past_employers_title || []).length > 0}
         >
           <PeopleAutocompleteDropdown
             filterType="past_employers.title"
             value={sidebarFilters.past_employers_title || []}
             onChange={(value) => updateFilter("past_employers_title", value)}
             placeholder="Search past job titles..."
           />
         </FilterSection>
         
         <FilterSection
           title="Education"
           isExpanded={expandedSections.education}
           onToggle={() => toggleSection("education")}
           hasActiveFilters={(sidebarFilters.education_institute || []).length > 0}
         >
           <PeopleAutocompleteDropdown
             filterType="education_background.institute_name"
             value={sidebarFilters.education_institute || []}
             onChange={(value) => updateFilter("education_institute", value)}
             placeholder="Search schools or universities..."
           />
         </FilterSection>
         
         <FilterSection
           title="Languages"
           isExpanded={expandedSections.languages}
           onToggle={() => toggleSection("languages")}
           hasActiveFilters={(sidebarFilters.languages || []).length > 0}
         >
           <MultiSelectDropdown
             options={[
               "English", 
               "Chinese", 
               "Spanish", 
               "Arabic", 
               "Hindi", 
               "French", 
               "Russian", 
               "Portuguese", 
               "German",
               "Japanese"
             ]}
             value={sidebarFilters.languages || []}
             onChange={(value) => updateFilter("languages", value)}
             placeholder="Select languages..."
           />
         </FilterSection>
         
         <FilterSection
           title="Profile Language"
           isExpanded={expandedSections.profileLanguage}
           onToggle={() => toggleSection("profileLanguage")}
           hasActiveFilters={(sidebarFilters.profile_language || []).length > 0}
         >
           <MultiSelectDropdown
             options={[
               "Arabic", 
               "English", 
               "Spanish", 
               "Portuguese", 
               "Chinese", 
               "French", 
               "Italian", 
               "Russian", 
               "German", 
               "Dutch", 
               "Turkish", 
               "Tagalog", 
               "Polish", 
               "Korean", 
               "Japanese", 
               "Malay", 
               "Norwegian", 
               "Danish", 
               "Romanian", 
               "Swedish", 
               "Bahasa Indonesia", 
               "Czech"
             ]}
             value={sidebarFilters.profile_language || []}
             onChange={(value) => updateFilter("profile_language", value)}
             placeholder="Select profile language..."
           />
         </FilterSection>
         
         <FilterSection
           title="LinkedIn Activity"
           isExpanded={expandedSections.postedOnLinkedin}
           onToggle={() => toggleSection("postedOnLinkedin")}
           hasActiveFilters={sidebarFilters.posted_on_linkedin === true}
         >
           <div className="space-y-3">
             <label className="flex items-center">
               <input
                 type="checkbox"
                 checked={sidebarFilters.posted_on_linkedin || false}
                 onChange={(e) =>
                   updateFilter("posted_on_linkedin", e.target.checked)
                 }
                 className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
               />
               <span className="ml-2 text-sm text-gray-700">
                 Posted on LinkedIn (last 30 days)
               </span>
             </label>
           </div>
         </FilterSection>
         
         <FilterSection
           title="In the News"
           isExpanded={expandedSections.inTheNews}
           onToggle={() => toggleSection("inTheNews")}
           hasActiveFilters={sidebarFilters.in_the_news === true}
         >
           <div className="space-y-3">
             <label className="flex items-center">
               <input
                 type="checkbox"
                 checked={sidebarFilters.in_the_news || false}
                 onChange={(e) =>
                   updateFilter("in_the_news", e.target.checked)
                 }
                 className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
               />
               <span className="ml-2 text-sm text-gray-700">
                 Mentioned in news
               </span>
             </label>
           </div>
         </FilterSection>
         
         <FilterSection
           title="LinkedIn Connections"
           isExpanded={expandedSections.numConnections}
           onToggle={() => toggleSection("numConnections")}
           hasActiveFilters={sidebarFilters.num_connections !== undefined && sidebarFilters.num_connections !== null}
         >
           <div className="space-y-3">
             <div className="text-sm font-medium text-gray-700 mb-2">
               Minimum number of connections
             </div>
             <input
               type="number"
               placeholder="Min connections"
               className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
               value={sidebarFilters.num_connections || ""}
               onChange={(e) =>
                 updateFilter("num_connections", e.target.value ? parseInt(e.target.value) : undefined)
               }
             />
           </div>
         </FilterSection>
         
         <FilterSection
           title="Person Name"
           isExpanded={expandedSections.name}
           onToggle={() => toggleSection("name")}
           hasActiveFilters={(sidebarFilters.first_name || []).length > 0 || (sidebarFilters.last_name || []).length > 0}
         >
           <div className="space-y-4">
             <div className="space-y-2">
               <div className="text-sm font-medium text-gray-700">First Name</div>
               <input
                 type="text"
                 placeholder="First name"
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                 value={sidebarFilters.first_name || ""}
                 onChange={(e) => updateFilter("first_name", e.target.value)}
               />
             </div>
             <div className="space-y-2">
               <div className="text-sm font-medium text-gray-700">Last Name</div>
               <input
                 type="text"
                 placeholder="Last name"
                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                 value={sidebarFilters.last_name || ""}
                 onChange={(e) => updateFilter("last_name", e.target.value)}
               />
             </div>
           </div>
         </FilterSection>

         <FilterSection
           title="Tags"
           isExpanded={expandedSections.tags}
           onToggle={() => toggleSection("tags")}
           hasActiveFilters={(sidebarFilters.tags || []).length > 0}
         >
           <MultiSelectDropdown
             options={[
               "B2B",
               "B2C", 
               "SaaS",
               "AI/ML",
               "fintech",
               "healthtech",
               "startup",
               "enterprise"
             ]}
             value={sidebarFilters.tags || []}
             onChange={(value) => updateFilter("tags", value)}
             placeholder="Select tags..."
           />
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
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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

const PeopleAutocompleteDropdown = ({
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
      console.log('Fetching people suggestions for:', { filterType, query });
      const response = await fetch(
        `/api/people-autocomplete?filter_type=${filterType}&query=${encodeURIComponent(query)}&count=10`
      );
      console.log('People response status:', response.status);
      const data = await response.json();
      console.log('People response data:', data);
      if (data.success) {
        setSuggestions(data.suggestions || []);
      }
    } catch (error) {
      console.error("Error fetching people suggestions:", error);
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

export default PeopleSidebar;

import React, { useState, useEffect } from "react";
import axios from "axios";

// Simple icon components
const BusinessIcon = () => <span className="text-lg">🏢</span>;
const IndustryIcon = () => <span className="text-lg">🏭</span>;
const LocationIcon = () => <span className="text-lg">📍</span>;
const ExportIcon = () => <span className="text-lg">📊</span>;
const PeopleIcon = () => <span className="text-lg">👥</span>;

const CompanyResults = ({ parsedFilters, onRedirectToPeople }) => {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLastPage, setIsLastPage] = useState(false);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState(new Map());
  const [isAutoSearch, setIsAutoSearch] = useState(false);
  const [usingBroaderSearch, setUsingBroaderSearch] = useState(false);
  const [showPeopleResults, setShowPeopleResults] = useState(false);
  const [peopleResults, setPeopleResults] = useState([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [peopleError, setPeopleError] = useState("");

  // Clear results when parsedFilters changes (new search)
  useEffect(() => {
    if (parsedFilters) {
      // Clear previous results
      setCompanies([]);
      setSelectedCompanies([]);
      setSelectedCompanyIds(new Map());
      setTotalCount(0);
      setTotalPages(1);
      setPage(1);
      setIsLastPage(false);
      setShowPeopleResults(false);
      setPeopleResults([]);
      setPeopleError("");
      setUsingBroaderSearch(false);

      // Use the _source flag for more reliable detection
      const isFromSidebar = parsedFilters._source === "sidebar";
      const isFromQueryParser = parsedFilters._source === "query_parser";
      const hasAutoSearchFlag = parsedFilters._autoSearch === true;

      // Debug logging
      console.log("=== Company Filter Detection Debug ===");
      console.log("parsedFilters:", parsedFilters);
      console.log("_source:", parsedFilters._source);
      console.log("_autoSearch:", parsedFilters._autoSearch);
      console.log("isFromSidebar:", isFromSidebar);
      console.log("isFromQueryParser:", isFromQueryParser);
      console.log("hasAutoSearchFlag:", hasAutoSearchFlag);
      console.log("INDUSTRY:", parsedFilters.INDUSTRY);
      console.log("REGION:", parsedFilters.REGION);
      console.log("COMPANY_HEADCOUNT:", parsedFilters.COMPANY_HEADCOUNT);
      console.log("ANNUAL_REVENUE:", parsedFilters.ANNUAL_REVENUE);
      console.log("ACCOUNT_ACTIVITIES:", parsedFilters.ACCOUNT_ACTIVITIES);
      console.log("JOB_OPPORTUNITIES:", parsedFilters.JOB_OPPORTUNITIES);
      console.log("=====================================");

      // Updated logic:
      // 1. If from sidebar → Auto search
      // 2. If from query parser with _autoSearch flag → Auto search
      // 3. If from query parser without _autoSearch flag → Manual search
      // 4. Otherwise → Manual search

      if (isFromSidebar || (isFromQueryParser && hasAutoSearchFlag)) {
        console.log(
          "Auto search triggered - searching companies automatically"
        );
        setIsAutoSearch(true);
        setPage(1); // Reset to page 1
        fetchCompanies(1);
      } else {
        // Check if there's any meaningful content
        const hasContent = Object.values(parsedFilters).some((value) => {
          if (Array.isArray(value)) {
            return (
              value.length > 0 &&
              value.some((item) => item && item.toString().trim().length > 0)
            );
          }
          return value && value.toString().trim().length > 0;
        });

        if (hasContent) {
          console.log(
            "Manual search required - user needs to click search button"
          );
          setIsAutoSearch(false);
        } else {
          console.log("No meaningful filters detected - clearing results");
          setIsAutoSearch(false);
        }
      }
    }
  }, [parsedFilters]);

  // Fetch companies when page changes
  useEffect(() => {
    // Skip initial render and only fetch if we have filters and page > 1
    if (page > 1 && parsedFilters) {
      fetchCompaniesForPage(page);
    }
  }, [page]);

  // Helper function to parse total count from string like "1M+", "500K+"
  const parseTotalCount = (totalCountStr) => {
    if (typeof totalCountStr === "string") {
      if (totalCountStr.includes("M+")) {
        return parseInt(totalCountStr.replace("M+", "")) * 1000000;
      } else if (totalCountStr.includes("K+")) {
        return parseInt(totalCountStr.replace("K+", "")) * 1000;
      } else {
        return parseInt(totalCountStr) || 0;
      }
    } else {
      return parseInt(totalCountStr) || 0;
    }
  };

  // Special function for pagination
  const fetchCompaniesForPage = async (pageNum) => {
    console.log("fetchCompaniesForPage called with page:", pageNum);
    if (!parsedFilters) return;

    setPageLoading(true);
    setError("");

    try {
      // Build filters for company search
      const filters = buildCompanyFilters(parsedFilters);

      if (filters.length === 0) {
        setError("No valid company filters found");
        setPageLoading(false);
        return;
      }

      const response = await axios.post(
        "http://localhost:5000/api/find-companies",
        {
          filters: filters, // Now sending Crustdata format directly
          page: pageNum,
        }
      );

      console.log("Company API response:", response.data);

      if (response.data.success) {
        const companiesList = response.data.companies || [];
        setCompanies(companiesList);
        setTotalCount(response.data.total_display_count || 0);

        // Calculate pagination using parsed total count
        const pageSize = 25; // Crustdata returns 25 companies per page
        const totalCountNum = parseTotalCount(
          response.data.total_display_count
        );
        const calculatedTotalPages = Math.ceil(totalCountNum / pageSize);
        setTotalPages(calculatedTotalPages);
        setIsLastPage(pageNum >= calculatedTotalPages);

        console.log("Total count parsing (fetchCompaniesForPage):", {
          original: response.data.total_display_count,
          parsed: totalCountNum,
          calculatedTotalPages,
          pageNum,
          isLastPage: pageNum >= calculatedTotalPages,
        });

        if (companiesList.length === 0) {
          setError(
            response.data.message ||
              "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
          );
        }
      } else {
        // If first search fails, try a broader search without keyword filter
        console.log("First search failed in pagination, trying broader search...");
        
        // Create broader filters (remove keyword filter)
        const broaderFilters = filters.filter(filter => filter.filter_type !== "KEYWORD");
        
        if (broaderFilters.length > 0 && broaderFilters.length < filters.length) {
          console.log("Trying broader search with filters:", broaderFilters);
          
          try {
            const broaderResponse = await axios.post(
              "http://localhost:5000/api/find-companies",
              {
                filters: broaderFilters,
                page: pageNum,
              }
            );
            
            if (broaderResponse.data.success) {
              const companiesList = broaderResponse.data.companies || [];
              setCompanies(companiesList);
              setTotalCount(broaderResponse.data.total_display_count || 0);
              
              // Calculate pagination using parsed total count
              const pageSize = 25; // Crustdata returns 25 companies per page
              const totalCountNum = parseTotalCount(
                broaderResponse.data.total_display_count
              );
              const calculatedTotalPages = Math.ceil(totalCountNum / pageSize);
              setTotalPages(calculatedTotalPages);
              setIsLastPage(pageNum >= calculatedTotalPages);
              
              setError(null);
              setUsingBroaderSearch(true);
              console.log("Broader search successful in pagination!");
            } else {
              const errorMessage = broaderResponse.data.error || "Failed to fetch companies";
              const errorDetails = broaderResponse.data.details || "";

              // Check if it's a "Failed to parse search query" error and show user-friendly message
              if (
                errorMessage.includes("Failed to parse search query") ||
                errorMessage.includes("No Results Found")
              ) {
                setError(
                  "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
                );
              } else {
                setError(
                  errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
                );
              }
              setCompanies([]);
            }
          } catch (broaderErr) {
            console.error("Broader search also failed in pagination:", broaderErr);
            const errorMessage = response.data.error || "Failed to fetch companies";
            const errorDetails = response.data.details || "";

            // Check if it's a "Failed to parse search query" error and show user-friendly message
            if (
              errorMessage.includes("Failed to parse search query") ||
              errorMessage.includes("No Results Found")
            ) {
              setError(
                "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
              );
            } else {
              setError(
                errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
              );
            }
            setCompanies([]);
          }
        } else {
          const errorMessage = response.data.error || "Failed to fetch companies";
          const errorDetails = response.data.details || "";

          // Check if it's a "Failed to parse search query" error and show user-friendly message
          if (
            errorMessage.includes("Failed to parse search query") ||
            errorMessage.includes("No Results Found")
          ) {
            setError(
              "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
            );
          } else {
            setError(
              errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
            );
          }
          setCompanies([]);
        }
      }
    } catch (err) {
      console.error("Error fetching companies for page:", err);
      const errorMessage =
        err.response?.data?.error || "Failed to load page " + pageNum;
      const errorDetails = err.response?.data?.details || "";

      // Check if it's a "Failed to parse search query" error and show user-friendly message
      if (
        errorMessage.includes("Failed to parse search query") ||
        errorMessage.includes("No Results Found")
      ) {
        setError(
          "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
        );
      } else {
        setError(
          errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
        );
      }
      setCompanies([]);
    } finally {
      setPageLoading(false);
    }
  };

  const buildCompanyFilters = (filters) => {
    // Convert to Crustdata format (array of filter objects) - same as Postman
    const crustdataFilters = [];

    // Map INDUSTRY to Crustdata format
    if (filters.INDUSTRY?.length > 0) {
      // Remove duplicates and map to Crustdata format
      const uniqueIndustries = [...new Set(filters.INDUSTRY)];
      
      // Apply industry mapping (corrected based on Crustdata API)
      const industryMapping = {
        "Technology": "Technology, Information and Internet",
        "Software Development": "Software Development",
        "Fintech": "Financial Services",
        "Healthcare": "Hospital & Health Care",
        "E-commerce": "Retail",
        "B2B": "Software Development",
        "SaaS": "Software Development",
        "AI/ML": "Software Development",
        "Artificial Intelligence": "Software Development"
      };
      
      const mappedIndustries = uniqueIndustries.map(industry => {
        return industryMapping[industry] || industry;
      });
      
      console.log("Industry mapping applied:", uniqueIndustries, "->", mappedIndustries);
      
      crustdataFilters.push({
        filter_type: "INDUSTRY",
        type: "in",
        value: mappedIndustries
      });
    }

    // Map REGION to Crustdata format
    if (filters.REGION?.length > 0) {
      const uniqueRegions = [...new Set(filters.REGION)];
      
      // Apply region mapping (same as backend)
      const regionMapping = {
        "San Francisco Bay Area": "San Francisco Bay Area",
        "New York City Metropolitan Area": "New York City Metropolitan Area",
        "Seattle Metropolitan Area": "Seattle Metropolitan Area",
        "Los Angeles Metropolitan Area": "Los Angeles Metropolitan Area",
        "Chicago Metropolitan Area": "Chicago Metropolitan Area",
        "Boston Metropolitan Area": "Boston Metropolitan Area",
        "Austin Metropolitan Area": "Austin Metropolitan Area",
        "Denver Metropolitan Area": "Denver Metropolitan Area",
        "Atlanta Metropolitan Area": "Atlanta Metropolitan Area",
        "Dallas-Fort Worth Metropolitan Area": "Dallas-Fort Worth Metropolitan Area",
        "California": "California",
        "New York": "New York",
        "Texas": "Texas",
        "Washington": "Washington"
      };
      
      const mappedRegions = uniqueRegions.map(region => {
        return regionMapping[region] || region;
      });
      
      console.log("Region mapping applied:", uniqueRegions, "->", mappedRegions);
      
      crustdataFilters.push({
        filter_type: "REGION",
        type: "in",
        value: mappedRegions
      });
    }

    // Map COMPANY_HEADCOUNT to Crustdata format
    if (filters.COMPANY_HEADCOUNT?.length > 0) {
      const uniqueHeadcounts = [...new Set(filters.COMPANY_HEADCOUNT)];
      crustdataFilters.push({
        filter_type: "COMPANY_HEADCOUNT",
        type: "in",
        value: uniqueHeadcounts
      });
    }

    // Map ANNUAL_REVENUE to Crustdata format
    if (filters.ANNUAL_REVENUE) {
      if (typeof filters.ANNUAL_REVENUE === 'object' && filters.ANNUAL_REVENUE.min && filters.ANNUAL_REVENUE.max) {
        crustdataFilters.push({
          filter_type: "ANNUAL_REVENUE",
          type: "between",
          value: {
            min: filters.ANNUAL_REVENUE.min,
            max: filters.ANNUAL_REVENUE.max
          }
        });
      }
    }

    // Map ACCOUNT_ACTIVITIES to Crustdata format
    if (filters.ACCOUNT_ACTIVITIES?.length > 0) {
      const uniqueActivities = [...new Set(filters.ACCOUNT_ACTIVITIES)];
      crustdataFilters.push({
        filter_type: "ACCOUNT_ACTIVITIES",
        type: "in",
        value: uniqueActivities
      });
    }

    // Map JOB_OPPORTUNITIES to Crustdata format
    if (filters.JOB_OPPORTUNITIES?.length > 0) {
      const uniqueOpportunities = [...new Set(filters.JOB_OPPORTUNITIES)];
      crustdataFilters.push({
        filter_type: "JOB_OPPORTUNITIES",
        type: "in",
        value: uniqueOpportunities
      });
    }

            // Add keyword filter if available, but only for specific keywords that are likely to have results
        if (filters.TAGS?.length > 0) {
          const keyword = filters.TAGS[0];
          // Only add keyword filter for specific terms that are likely to have good results
          const validKeywords = ["AI", "ML", "Artificial Intelligence", "Machine Learning", "Blockchain", "Fintech"];
          
          if (validKeywords.includes(keyword)) {
            crustdataFilters.push({
              filter_type: "KEYWORD",
              type: "in",
              value: [keyword]
            });
            console.log("Added keyword filter:", keyword);
          } else {
            console.log("Skipped keyword filter for:", keyword, "- using industry filter instead");
          }
        }

    console.log("Frontend buildCompanyFilters input:", filters);
    console.log("Frontend buildCompanyFilters output (Crustdata format):", crustdataFilters);

    return crustdataFilters;
  };

  const fetchCompanies = async (pageNum = 1) => {
    if (!parsedFilters) {
      setError("No filters provided");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Build filters for company search
      const filters = buildCompanyFilters(parsedFilters);

      if (filters.length === 0) {
        setError(
          "No valid company filters found. Please add at least one filter."
        );
        setLoading(false);
        return;
      }

      console.log("Sending company filters to API:", filters);
      console.log("Request payload:", {
        filters: filters,
        page: pageNum,
      });

      const response = await axios.post(
        "http://localhost:5000/api/find-companies",
        {
          filters: filters, // Now sending Crustdata format directly
          page: pageNum,
        }
      );

      console.log("Company API response:", response.data);

      if (response.data.success) {
        const companiesList = response.data.companies || [];
        setCompanies(companiesList);
        setTotalCount(response.data.total_display_count || 0);

        // Calculate pagination using parsed total count
        const pageSize = 25; // Crustdata returns 25 companies per page
        const totalCountNum = parseTotalCount(
          response.data.total_display_count
        );
        const calculatedTotalPages = Math.ceil(totalCountNum / pageSize);
        setTotalPages(calculatedTotalPages);
        setIsLastPage(pageNum >= calculatedTotalPages);

        console.log("Total count parsing (fetchCompanies):", {
          original: response.data.total_display_count,
          parsed: totalCountNum,
          calculatedTotalPages,
          pageNum,
          isLastPage: pageNum >= calculatedTotalPages,
        });

        if (companiesList.length === 0) {
          setError(
            response.data.message ||
              "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
          );
        }
      } else {
        // If first search fails, try a broader search without keyword filter
        console.log("First search failed, trying broader search...");
        
        // Create broader filters (remove keyword filter)
        const broaderFilters = filters.filter(filter => filter.filter_type !== "KEYWORD");
        
        if (broaderFilters.length > 0 && broaderFilters.length < filters.length) {
          console.log("Trying broader search with filters:", broaderFilters);
          
          try {
            const broaderResponse = await axios.post(
              "http://localhost:5000/api/find-companies",
              {
                filters: broaderFilters,
                page: pageNum,
              }
            );
            
            if (broaderResponse.data.success) {
              const companiesList = broaderResponse.data.companies || [];
              setCompanies(companiesList);
              setTotalCount(broaderResponse.data.total_display_count || 0);
              
              // Calculate pagination using parsed total count
              const pageSize = 25; // Crustdata returns 25 companies per page
              const totalCountNum = parseTotalCount(
                broaderResponse.data.total_display_count
              );
              const calculatedTotalPages = Math.ceil(totalCountNum / pageSize);
              setTotalPages(calculatedTotalPages);
              setIsLastPage(pageNum >= calculatedTotalPages);
              
              setError(null);
              setUsingBroaderSearch(true);
              console.log("Broader search successful!");
            } else {
              const errorMessage = broaderResponse.data.error || "Failed to fetch companies";
              const errorDetails = broaderResponse.data.details || "";
              setError(
                errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
              );
              setCompanies([]);
            }
          } catch (broaderErr) {
            console.error("Broader search also failed:", broaderErr);
            const errorMessage = response.data.error || "Failed to fetch companies";
            const errorDetails = response.data.details || "";
            setError(
              errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
            );
            setCompanies([]);
          }
        } else {
          const errorMessage = response.data.error || "Failed to fetch companies";
          const errorDetails = response.data.details || "";
          setError(
            errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
          );
          setCompanies([]);
        }
      }
    } catch (err) {
      console.error("Error fetching companies:", err);
      console.error("Error details:", err.response?.data);

      const errorMessage =
        err.response?.data?.error || "Failed to fetch companies";
      const errorDetails = err.response?.data?.details || "";

      // Check if it's a "Failed to parse search query" error and show user-friendly message
      if (
        errorMessage.includes("Failed to parse search query") ||
        errorMessage.includes("No Results Found")
      ) {
        setError(
          "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
        );
      } else {
        setError(
          errorDetails ? `${errorMessage}. ${errorDetails}` : errorMessage
        );
      }
      setCompanies([]);
    } finally {
      setLoading(false);
    }
  };

  // Get a unique identifier for a company
  const getCompanyUniqueId = (company) => {
    return (
      company.linkedin_company_id ||
      company.company_id ||
      company.id ||
      (company.name && company.location
        ? `${company.name}-${company.location}`
        : null)
    );
  };

  // Handle page change
  const handlePageChange = (newPage) => {
    console.log("handlePageChange called with newPage:", newPage);
    setPage(newPage);
  };

  // Toggle company selection - optimized version
  const handleToggle = (company) => () => {
    const companyId = getCompanyUniqueId(company);

    if (!companyId) {
      console.error("Unable to identify unique company ID", company);
      return;
    }

    // Create new copies for state updates
    const newSelectedCompanies = [...selectedCompanies];
    const newSelectedIds = new Map(selectedCompanyIds);

    if (selectedCompanyIds.has(companyId)) {
      // Remove the company if already selected
      const indexToRemove = selectedCompanies.findIndex(
        (c) => getCompanyUniqueId(c) === companyId
      );
      if (indexToRemove !== -1) {
        newSelectedCompanies.splice(indexToRemove, 1);
      }
      newSelectedIds.delete(companyId);
    } else {
      // Add the company if not yet selected
      newSelectedCompanies.push(company);
      newSelectedIds.set(companyId, true);
    }

    // Update both state variables
    setSelectedCompanies(newSelectedCompanies);
    setSelectedCompanyIds(newSelectedIds);
  };

  // Check if a company is selected - optimized version
  const isSelected = (company) => {
    const companyId = getCompanyUniqueId(company);
    if (!companyId) return false;
    return selectedCompanyIds.has(companyId);
  };

  const isAllSelected = () => {
    return (
      companies.length > 0 && selectedCompanies.length === companies.length
    );
  };

  const isIndeterminate = () => {
    return (
      selectedCompanies.length > 0 &&
      selectedCompanies.length < companies.length
    );
  };

  const handleSelectAll = () => {
    if (isAllSelected()) {
      setSelectedCompanies([]);
      setSelectedCompanyIds(new Map());
    } else {
      setSelectedCompanies([...companies]);
      const newSelectedIds = new Map();
      companies.forEach((company) => {
        const companyId = getCompanyUniqueId(company);
        if (companyId) {
          newSelectedIds.set(companyId, true);
        }
      });
      setSelectedCompanyIds(newSelectedIds);
    }
  };

  // Helper function to extract specific roles from parsed filters
  const extractSpecificRoles = () => {
    if (!parsedFilters) return [];

    // Check for specific roles mentioned in the parsed filters
    const specificRoles = [];

    // Check if "CEO" or similar C-level titles were mentioned
    if (
      parsedFilters.CURRENT_TITLE &&
      Array.isArray(parsedFilters.CURRENT_TITLE)
    ) {
      // Look for CEO and similar titles
      const cLevelKeywords = [
        "CEO",
        "Chief Executive Officer",
        "CTO",
        "Chief Technology Officer",
        "CFO",
        "Chief Financial Officer",
        "COO",
        "Chief Operating Officer",
        "CIO",
        "Chief Information Officer",
        "CMO",
        "Chief Marketing Officer",
      ];

      parsedFilters.CURRENT_TITLE.forEach((title) => {
        if (cLevelKeywords.some((keyword) => title.includes(keyword))) {
          specificRoles.push(title);
        }
      });
    }

    // If we found specific executive roles, return them
    if (specificRoles.length > 0) {
      return specificRoles;
    }

    return [];
  };

  // Find people from selected companies
  const findPeopleFromCompanies = async () => {
    if (selectedCompanies.length === 0) {
      setPeopleError("Please select at least one company first");
      return;
    }

    // If we have the redirect function and we're not in people tab yet, use it instead of showing inline results
    if (onRedirectToPeople) {
      const specificRoles = extractSpecificRoles();

      // Redirect to the people tab with the selected companies and any specific roles
      onRedirectToPeople({
        companies: selectedCompanies.map((company) => company.name),
        roles: specificRoles,
      });
      return;
    }

    // If no redirect function is provided, show results inline (legacy behavior)
    setPeopleLoading(true);
    setPeopleError("");
    setShowPeopleResults(true);

    try {
      const specificRoles = extractSpecificRoles();

      // Build people filters based on selected companies and any specific roles
      const peopleFilters = {
        current_employers_name: selectedCompanies.map(
          (company) => company.name
        ),
      };

      // Add role filter if specific roles were found
      if (specificRoles.length > 0) {
        peopleFilters.current_employers_title = specificRoles;
      }

      console.log(
        "Finding people from companies:",
        selectedCompanies.map((c) => c.name)
      );
      console.log(
        "With specific roles:",
        specificRoles.length > 0 ? specificRoles : "No specific roles"
      );
      console.log("People filters:", peopleFilters);

      const response = await axios.post(
        "http://localhost:5000/api/find-people",
        {
          filters: peopleFilters,
          limit: 50,
        }
      );

      console.log("People API response:", response.data);

      if (response.data.success) {
        setPeopleResults(response.data.profiles || []);
        if (response.data.profiles.length === 0) {
          setPeopleError(
            "No people found from the selected companies. Try selecting different companies."
          );
        }
      } else {
        setPeopleError(response.data.error || "Failed to fetch people");
        setPeopleResults([]);
      }
    } catch (err) {
      console.error("Error fetching people:", err);
      setPeopleError("Failed to fetch people from selected companies");
      setPeopleResults([]);
    } finally {
      setPeopleLoading(false);
    }
  };

  const exportCompanies = () => {
    if (selectedCompanies.length === 0) {
      alert("Please select at least one company to export");
      return;
    }

    // Define CSV headers
    const headers = [
      "Company Name",
      "Industry",
      "Location",
      "Company Size",
      "Annual Revenue",
      "Website",
      "LinkedIn URL",
      "Description",
    ];

    // Convert companies to CSV format
    const csvData = selectedCompanies.map((company) => [
      company.name || company.company_name || "",
      company.industry || company.industries || "",
      company.location || company.region || "",
      company.company_size || company.employee_count || "",
      company.annual_revenue || company.revenue || "",
      company.website || company.website_url || "",
      company.linkedin_url || company.linkedin_company_url || "",
      company.description || company.about || "",
    ]);

    // Combine headers and data
    const csvContent = [headers, ...csvData]
      .map((row) =>
        row
          .map((field) => {
            // Escape quotes and wrap in quotes if contains comma, quote, or newline
            const escapedField = String(field).replace(/"/g, '""');
            if (
              escapedField.includes(",") ||
              escapedField.includes('"') ||
              escapedField.includes("\n")
            ) {
              return `"${escapedField}"`;
            }
            return escapedField;
          })
          .join(",")
      )
      .join("\n");

    // Create and download CSV file
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");

    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `companies_export_${new Date().toISOString().split("T")[0]}.csv`
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      // Fallback for older browsers
      alert(
        "Your browser doesn't support automatic download. Please copy the data manually."
      );
      console.log("CSV Data:", csvContent);
    }
  };

  // If showing people results, render people view
  if (showPeopleResults) {
    return (
      <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-200/50 overflow-hidden">
        <div className="flex justify-between items-center p-6 border-b border-gray-200/50 bg-gradient-to-r from-gray-50 to-blue-50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl flex items-center justify-center">
              <PeopleIcon />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">
                People from Selected Companies
              </h3>
              <p className="text-sm text-gray-600">
                Found {peopleResults.length} people from{" "}
                {selectedCompanies.length} companies
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowPeopleResults(false)}
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Back to Companies
            </button>
            <button
              onClick={exportCompanies}
              disabled={peopleResults.length === 0}
              className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex items-center space-x-2">
                <ExportIcon />
                <span>Export People ({peopleResults.length})</span>
              </div>
            </button>
          </div>
        </div>

        {peopleError && (
          <div className="bg-red-50/80 border-b border-red-200/50 text-red-700 px-6 py-4">
            <div className="flex items-start space-x-2">
              <span className="text-red-500 text-lg">⚠️</span>
              <div>
                <p className="font-medium">{peopleError}</p>
              </div>
            </div>
          </div>
        )}

        {peopleLoading && (
          <div className="flex justify-center items-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
              <p className="text-gray-600 font-medium">
                Finding people from selected companies...
              </p>
            </div>
          </div>
        )}

        {peopleResults.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-gray-50 to-green-50">
                  <th className="px-6 py-4 text-left font-semibold text-gray-700">
                    Name
                  </th>
                  <th className="px-6 py-4 text-left font-semibold text-gray-700">
                    Title
                  </th>
                  <th className="px-6 py-4 text-left font-semibold text-gray-700">
                    Company
                  </th>
                  <th className="px-6 py-4 text-left font-semibold text-gray-700">
                    Location
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/50">
                {peopleResults.map((person, index) => (
                  <tr
                    key={index}
                    className="hover:bg-gray-50/80 transition-all duration-200"
                  >
                    <td className="px-6 py-4">
                      <p className="font-semibold text-gray-900">
                        {person.first_name} {person.last_name}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-600 font-medium">
                        {person.current_employers?.[0]?.title || "N/A"}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-600 font-medium">
                        {person.current_employers?.[0]?.name || "N/A"}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-600 font-medium">
                        {person.region || "N/A"}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!peopleLoading && peopleResults.length === 0 && !peopleError && (
          <div className="py-16 text-center">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-2xl p-12 border border-green-200/50">
              <div className="w-16 h-16 bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <PeopleIcon />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-3">
                No people found
              </h4>
              <p className="text-gray-600 max-w-md mx-auto">
                No people were found from the selected companies. Try selecting
                different companies or adjusting your search criteria.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-200/50 overflow-hidden">
      <div className="flex justify-between items-center p-6 border-b border-gray-200/50 bg-gradient-to-r from-gray-50 to-blue-50">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center">
            <BusinessIcon />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">Company Search</h3>
            {isAutoSearch && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-sm mt-1">
                Auto Search
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {/* Show search button only when no results or no companies */}
          {(!companies.length || companies.length === 0) && (
            <button
              onClick={() => {
                setPage(1);
                setIsAutoSearch(false); // Reset auto search state when manually clicked
                fetchCompanies(1);
              }}
              disabled={loading || !parsedFilters}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex items-center space-x-2">
                <svg
                  className="w-5 h-5"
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
                <span>
                  {isAutoSearch ? "Search Again" : "Search Companies"}
                </span>
              </div>
            </button>
          )}

          {/* Show export button when companies are found */}
          {companies.length > 0 && (
            <button
              onClick={exportCompanies}
              disabled={selectedCompanies.length === 0}
              className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex items-center space-x-2">
                <ExportIcon />
                <span>Export Selected ({selectedCompanies.length})</span>
              </div>
            </button>
          )}

          {/* Show Find People button when companies are selected */}
          {selectedCompanies.length > 0 && (
            <button
              onClick={findPeopleFromCompanies}
              disabled={peopleLoading}
              className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-3 rounded-xl hover:from-purple-700 hover:to-pink-700 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              <div className="flex items-center space-x-2">
                <PeopleIcon />
                <span>Find People ({selectedCompanies.length})</span>
              </div>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-red-50/80 border-b border-red-200/50 text-red-700 px-6 py-4">
          <div className="flex items-start space-x-2">
            <span className="text-red-500 text-lg">⚠️</span>
            <div>
              <p className="font-medium">{error}</p>
              {isAutoSearch && (
                <p className="text-sm mt-1">
                  This search was triggered automatically from your sidebar
                  filters. You can adjust your filters and try again.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex justify-center items-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600 font-medium">
              Searching for companies...
            </p>
          </div>
        </div>
      )}

      {companies.length > 0 && (
        <>
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 border-b border-gray-200/50">
            <div className="flex justify-between items-center">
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
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-gray-700 font-semibold">
                    Found{" "}
                    <span className="text-blue-600 font-bold">
                      {totalCount.toLocaleString()}
                    </span>{" "}
                    companies
                    {totalPages > 1 && (
                      <span className="text-gray-500 font-normal ml-2">
                        (Page {page} of {totalPages})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <p
                  className={`font-semibold ${
                    selectedCompanies.length > 0
                      ? "text-blue-600"
                      : "text-gray-500"
                  }`}
                >
                  Selected: {selectedCompanies.length}
                </p>
              </div>
            </div>
          </div>

          <div className="relative overflow-hidden">
            {pageLoading && (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-10 flex items-center justify-center">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                  <p className="text-blue-600 font-medium">
                    Loading Page {page}...
                  </p>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gradient-to-r from-gray-50 to-blue-50">
                    <th className="px-6 py-4 text-left font-semibold text-gray-700 w-1/10">
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={isAllSelected()}
                          ref={(input) => {
                            if (input) input.indeterminate = isIndeterminate();
                          }}
                          onChange={handleSelectAll}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
                        />
                        <span className="text-sm font-semibold">
                          Select All
                        </span>
                      </div>
                    </th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-700 w-2/5">
                      <div className="flex items-center space-x-2">
                        <BusinessIcon />
                        <span>Company Name</span>
                      </div>
                    </th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-700 w-3/10">
                      <div className="flex items-center space-x-2">
                        <IndustryIcon />
                        <span>Industry</span>
                      </div>
                    </th>
                    <th className="px-6 py-4 text-left font-semibold text-gray-700 w-1/5">
                      <div className="flex items-center space-x-2">
                        <LocationIcon />
                        <span>Location</span>
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/50">
                  {companies.map((company, index) => {
                    const companyId = getCompanyUniqueId(company);
                    const isItemSelected = isSelected(company);

                    return (
                      <tr
                        key={companyId || `company-${index}`}
                        onClick={handleToggle(company)}
                        className={`hover:bg-gray-50/80 transition-all duration-200 cursor-pointer ${
                          isItemSelected
                            ? "bg-blue-50/80 border-l-4 border-blue-600"
                            : ""
                        }`}
                      >
                        <td className="px-6 py-4">
                          <input
                            type="checkbox"
                            checked={isItemSelected}
                            onChange={handleToggle(company)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300"
                          />
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-semibold text-gray-900">
                            {company.name || company.company_name}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-gray-600 font-medium">
                            {company.industry || company.industries || "N/A"}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-gray-600 font-medium">
                            {company.location || company.region || "N/A"}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {selectedCompanies.length > 0 && (
            <div className="p-6 border-t border-gray-200/50 bg-gray-50/50">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  Select companies to find people from them
                </div>
                <div className="text-sm text-gray-500">
                  {selectedCompanies.length} companies selected
                </div>
              </div>
            </div>
          )}

          {/* Pagination controls - show when there are companies and total count > page size */}
          {companies.length > 0 && (
            <div className="p-6 border-t border-gray-200/50 bg-gradient-to-r from-gray-50 to-blue-50">
              <div className="flex justify-center">
                <div className="flex space-x-2">
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={page === 1 || pageLoading}
                    className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-white hover:border-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                  >
                    First
                  </button>
                  <button
                    onClick={() => handlePageChange(page - 1)}
                    disabled={page === 1 || pageLoading}
                    className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-white hover:border-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                  >
                    Previous
                  </button>
                  <span className="px-4 py-2 text-gray-700 font-semibold bg-white rounded-lg border border-gray-300">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(page + 1)}
                    disabled={
                      isLastPage || pageLoading || companies.length === 0
                    }
                    className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-white hover:border-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => handlePageChange(totalPages)}
                    disabled={
                      isLastPage || pageLoading || companies.length === 0
                    }
                    className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-white hover:border-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 font-medium"
                  >
                    Last
                  </button>
                </div>
              </div>
              <p className="text-center text-gray-600 mt-3 font-medium">
                Showing {companies.length} of {totalCount.toLocaleString()}{" "}
                companies
              </p>
              <p className="text-center text-gray-500 text-sm mt-1">
                (Page: {page}, Total Pages: {totalPages}, Is Last Page:{" "}
                {isLastPage.toString()}, Total Count: {totalCount})
              </p>
            </div>
          )}

          {/* Show results summary when all results are on one page */}
          {companies.length > 0 && totalCount <= 25 && (
            <div className="p-6 border-t border-gray-200/50 bg-gradient-to-r from-gray-50 to-blue-50">
              <p className="text-center text-gray-600 font-medium">
                Showing all {totalCount.toLocaleString()} companies
              </p>
              <p className="text-center text-gray-500 text-sm mt-1">
                (Total: {totalCount}, Page Size: 25, Total Pages: {totalPages})
              </p>
            </div>
          )}
        </>
      )}

      {!loading && companies.length === 0 && !error && (
        <div className="py-16 text-center">
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-12 border border-blue-200/50">
            <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg
                className="w-8 h-8 text-white"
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
            <h4 className="text-xl font-bold text-gray-900 mb-3">
              {isAutoSearch
                ? "No companies found"
                : "Ready to discover companies"}
            </h4>
            <p className="text-gray-600 max-w-md mx-auto">
              {isAutoSearch
                ? "No companies match your current filters. Try adjusting your search criteria."
                : 'Click the "Search Companies" button above to find matching companies based on your filters.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyResults;

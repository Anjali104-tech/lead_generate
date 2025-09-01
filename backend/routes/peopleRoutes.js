const express = require("express");
const router = express.Router();
const axios = require("axios");
const config = require("../config");

/**
 * Find people using Crustdata People Discovery API
 * POST /api/find-people
 */
router.post("/find-people", async (req, res) => {
  try {
    const { filters, limit = 20, cursor } = req.body;

    console.log("=== PEOPLE SEARCH DEBUG ===");
    console.log("Incoming request filters:", JSON.stringify(filters, null, 2));
    console.log("Filter keys:", Object.keys(filters || {}));
    console.log("Filter values:", {
      current_employers_title: filters?.current_employers_title,
      current_employers_name: filters?.current_employers_name,
      region: filters?.region,
      CURRENT_TITLE: filters?.CURRENT_TITLE,
      CURRENT_COMPANY: filters?.CURRENT_COMPANY,
      REGION: filters?.REGION,
    });
    console.log("=== END DEBUG ===");

    // Transform filters to Crustdata format
    console.log("Building Crustdata filters...");
    const crustdataFilters = buildCrustdataFilters(filters);
    console.log("Built filters:", JSON.stringify(crustdataFilters, null, 2));

    // Remove any filters with empty values
    const validFilters = crustdataFilters.filter((filter) => {
      if (
        !filter.value ||
        (Array.isArray(filter.value) && filter.value.length === 0)
      ) {
        console.log("Removing invalid filter:", filter);
        return false;
      }
      return true;
    });

    console.log(
      "Valid filters after cleanup:",
      JSON.stringify(validFilters, null, 2)
    );

    // Ensure we have at least one filter
    if (validFilters.length === 0) {
      return res.status(400).json({
        success: false,
        error: "No valid filters found after cleanup",
        details: "All filters had empty or invalid values",
        profiles: [],
        total_count: 0,
        next_cursor: null,
      });
    }

    // Prepare request payload - Crustdata API expects basic filter format
    let requestPayload;

    console.log("Number of filters built:", validFilters.length);
    console.log("Filters array:", JSON.stringify(validFilters, null, 2));

    if (validFilters.length === 1) {
      // Single filter - use as is
      requestPayload = {
        filters: validFilters[0],
        limit: Math.min(limit, 1000), // Crustdata max is 1000
      };
    } else if (validFilters.length > 1) {
      // Multiple filters - combine with AND logic
      const combinedFilter = {
        op: "and",
        conditions: validFilters,
      };

      requestPayload = {
        filters: combinedFilter,
        limit: Math.min(limit, 1000), // Crustdata max is 1000
      };
    } else {
      // No filters - this shouldn't happen due to validation above
      return res.status(400).json({
        success: false,
        error: "At least one filter is required",
        profiles: [],
        total_count: 0,
        next_cursor: null,
      });
    }

    // Add cursor if provided
    if (cursor) {
      requestPayload.cursor = cursor;
    }

    // Validate filters before sending to API
    const validateFilters = (filters) => {
      if (filters.conditions) {
        // Multiple filters
        for (let i = 0; i < filters.conditions.length; i++) {
          const filter = filters.conditions[i];
          if (
            !filter.value ||
            (Array.isArray(filter.value) && filter.value.length === 0)
          ) {
            console.error(`❌ Invalid filter at index ${i}:`, filter);
            return false;
          }
        }
      } else {
        // Single filter
        if (
          !filters.value ||
          (Array.isArray(filters.value) && filters.value.length === 0)
        ) {
          console.error("❌ Invalid single filter:", filters);
          return false;
        }
      }
      return true;
    };

    if (!validateFilters(requestPayload.filters)) {
      return res.status(400).json({
        success: false,
        error: "Invalid filter structure - filters with empty values detected",
        details: "One or more filters have empty or undefined values",
        profiles: [],
        total_count: 0,
        next_cursor: null,
      });
    }

    console.log(
      "New format Crustdata API request payload:",
      JSON.stringify(requestPayload, null, 2)
    );
    console.log(
      "Filters being sent to API:",
      JSON.stringify(requestPayload.filters, null, 2)
    );
    console.log("=== CRUSTDATA API REQUEST FOR POSTMAN ===");
    console.log("URL: https://api.crustdata.com/screener/persondb/search");
    console.log(
      "Headers: { 'Authorization': 'Token YOUR_API_KEY', 'Content-Type': 'application/json' }"
    );
    console.log("Body:", JSON.stringify(requestPayload, null, 2));
    console.log("=== END POSTMAN REQUEST ===");

    // Call Crustdata People Discovery API
    console.log(
      "Making API call to:",
      "https://api.crustdata.com/screener/persondb/search"
    );
    console.log("With headers:", {
      Authorization: `Token ${config.crustdataApiKey ? "***" : "MISSING"}`,
      "Content-Type": "application/json",
    });

    const response = await axios.post(
      "https://api.crustdata.com/screener/persondb/search",
      requestPayload,
      {
        headers: {
          Authorization: `Token ${config.crustdataApiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30000, // 30 second timeout
      }
    );

    console.log("Crustdata API response received");
    console.log("Response data:", JSON.stringify(response.data, null, 2));

    // Check if we got any profiles
    const profiles = response.data.profiles || [];
    const totalCount = response.data.total_count || 0;

    if (profiles.length === 0) {
      console.warn("WARNING: No profiles returned from Crustdata API");
      console.warn(
        "Request payload was:",
        JSON.stringify(requestPayload, null, 2)
      );
      console.warn("Response was:", JSON.stringify(response.data, null, 2));
    }

    // Return the response in the expected format
    res.json({
      success: true,
      profiles: profiles,
      total_count: totalCount,
      next_cursor: response.data.next_cursor || null,
    });
  } catch (error) {
    console.error(
      "Error calling Crustdata API:",
      error.response?.data || error.message
    );

    res.status(500).json({
      success: false,
      error: "Failed to fetch people data from Crustdata API",
      details: error.response?.data || error.message,
      profiles: [],
      total_count: 0,
      next_cursor: null,
    });
  }
});

/**
 * Build Crustdata API filters from frontend filters
 */
function buildCrustdataFilters(filters) {
  console.log(
    "Building Crustdata filters with input:",
    JSON.stringify(filters, null, 2)
  );

  const crustdataFilters = [];

  // Helper function to check if filter already exists
  const filterExists = (column) => {
    return crustdataFilters.some((filter) => filter.column === column);
  };

  // Helper function to add filter in the correct format
  const addFilter = (filterType, type, value) => {
    console.log(
      `addFilter called with: filterType=${filterType}, type=${type}, value=`,
      value
    );

    // Skip if value is empty, null, or undefined
    if (!value || value === "" || value === null || value === undefined) {
      console.log("Filter not added - value is empty, null, or undefined");
      return;
    }

    // Skip if it's an empty array
    if (Array.isArray(value) && value.length === 0) {
      console.log("Filter not added - value is an empty array");
      return;
    }

    // Skip if filter already exists
    if (filterExists(filterType)) {
      console.log("Filter not added - filter already exists");
      return;
    }

    // Skip if array contains empty values
    if (
      Array.isArray(value) &&
      value.some((v) => !v || v === "" || v === null || v === undefined)
    ) {
      console.log("Filter not added - array contains empty values:", value);
      return;
    }

    const filterValue = Array.isArray(value) ? value : [value];
    const filter = {
      column: filterType,
      type: type,
      value: filterValue,
    };
    console.log("Adding filter:", filter);
    crustdataFilters.push(filter);
  };

  // Helper function to add boolean filter
  const addBooleanFilter = (filterType, value) => {
    console.log(
      `addBooleanFilter called with: filterType=${filterType}, value=${value}`
    );
    if (!filterExists(filterType)) {
      const filter = {
        column: filterType,
        type: "=",
        value: value,
      };
      console.log("Adding boolean filter:", filter);
      crustdataFilters.push(filter);
    } else {
      console.log("Boolean filter not added - already exists");
    }
  };

  // Core Person Fields
  if (filters.first_name) addFilter("FIRST_NAME", "in", filters.first_name);
  if (filters.last_name) addFilter("LAST_NAME", "in", filters.last_name);
  if (filters.region) addFilter("REGION", "in", filters.region);
  if (filters.skills) addFilter("skills", "in", filters.skills);

  // Experience Summary Fields
  if (filters.recently_changed_jobs !== undefined)
    addBooleanFilter("recently_changed_jobs", filters.recently_changed_jobs);
  if (filters.years_of_experience)
    addFilter("years_of_experience", "in", filters.years_of_experience);

  // Current Employers Fields
  if (filters.current_employers_name)
    addFilter("current_employers.name", "in", filters.current_employers_name);
  if (filters.current_employers_company_industries)
    addFilter(
      "current_employers.company_industries",
      "in",
      filters.current_employers_company_industries
    );
  if (filters.current_employers_seniority_level)
    addFilter(
      "current_employers.seniority_level",
      "in",
      filters.current_employers_seniority_level
    );
  if (filters.current_employers_title)
    addFilter("current_employers.title", "in", filters.current_employers_title);
  if (filters.current_employers_company_headquarters)
    addFilter(
      "current_employers.company_headquarters",
      "in",
      filters.current_employers_company_headquarters
    );

  // Past Employers Fields
  if (filters.past_employers_name)
    addFilter("PAST_COMPANY", "in", filters.past_employers_name);
  if (filters.past_employers_title)
    addFilter("PAST_TITLE", "in", filters.past_employers_title);

  // School Field
  if (filters.school) addFilter("SCHOOL", "in", filters.school);

  // Legacy filter mapping for backward compatibility - using correct Crustdata column names
  if (filters.CURRENT_COMPANY)
    addFilter("current_employers.name", "in", filters.CURRENT_COMPANY);
  if (filters.REGION) addFilter("region", "in", filters.REGION);
  if (filters.INDUSTRY) {
    console.log("Processing INDUSTRY filter:", filters.INDUSTRY);
    addFilter("current_employers.company_industries", "in", filters.INDUSTRY);
  }
  if (filters.CURRENT_TITLE)
    addFilter("current_employers.title", "in", filters.CURRENT_TITLE);
  if (filters.SENIORITY_LEVEL)
    addFilter(
      "current_employers.seniority_level",
      "in",
      filters.SENIORITY_LEVEL
    );
  if (filters.YEARS_OF_EXPERIENCE)
    addFilter("years_of_experience", "in", filters.YEARS_OF_EXPERIENCE);

  // Additional mapping for the new field names from query parsing
  if (filters.current_employers_name && !filters.CURRENT_COMPANY) {
    addFilter("current_employers.name", "in", filters.current_employers_name);
  }
  if (filters.current_employers_title && !filters.CURRENT_TITLE) {
    addFilter("current_employers.title", "in", filters.current_employers_title);
  }
  if (filters.current_employers_company_industries && !filters.INDUSTRY) {
    addFilter(
      "current_employers.company_industries",
      "in",
      filters.current_employers_company_industries
    );
  }
  if (filters.current_employers_seniority_level && !filters.SENIORITY_LEVEL) {
    addFilter(
      "current_employers.seniority_level",
      "in",
      filters.current_employers_seniority_level
    );
  }

  // Boolean filters - only add once
  if (
    filters.RECENTLY_CHANGED_JOBS !== undefined &&
    filters.RECENTLY_CHANGED_JOBS === true
  ) {
    addBooleanFilter("recently_changed_jobs", true);
  }
  if (
    filters.POSTED_ON_LINKEDIN !== undefined &&
    filters.POSTED_ON_LINKEDIN === true
  ) {
    addBooleanFilter("posted_on_linkedin", true);
  }
  if (filters.IN_THE_NEWS !== undefined && filters.IN_THE_NEWS === true) {
    addBooleanFilter("in_the_news", true);
  }

  // Debug: Log all filter keys to see what's being received
  console.log("All filter keys received:", Object.keys(filters));
  console.log("Filter values:", {
    CURRENT_TITLE: filters.CURRENT_TITLE,
    CURRENT_COMPANY: filters.CURRENT_COMPANY,
    SENIORITY_LEVEL: filters.SENIORITY_LEVEL,
    RECENTLY_CHANGED_JOBS: filters.RECENTLY_CHANGED_JOBS,
    current_employers_title: filters.current_employers_title,
    current_employers_name: filters.current_employers_name,
    region: filters.region,
    REGION: filters.REGION,
  });

  console.log(
    "Final Crustdata filters:",
    JSON.stringify(crustdataFilters, null, 2)
  );
  console.log("Number of filters built:", crustdataFilters.length);

  // Additional debugging for empty results
  if (crustdataFilters.length === 0) {
    console.warn("WARNING: No filters were built from the input filters");
    console.warn("Input filters:", JSON.stringify(filters, null, 2));
  }

  return crustdataFilters;
}

/**
 * Get autocomplete suggestions for people search
 * GET /api/people-autocomplete
 */
router.get("/people-autocomplete", async (req, res) => {
  try {
    const { filter_type, query, count = 10 } = req.query;

    console.log("Autocomplete request:", { filter_type, query, count });

    // Map our filter types to Crustdata API filter types (only supported ones)
    const crustdataFilterTypeMap = {
      // Core person fields
      region: "region",
      skills: "skills", // Note: skills might not be supported

      // Current employers fields
      "current_employers.company_industries": "industry",
      "current_employers.title": "title",
      "current_employers.name": "company",

      // Legacy filter types
      REGION: "region",
      INDUSTRY: "industry",
      CURRENT_TITLE: "title",
    };

    const crustdataFilterType = crustdataFilterTypeMap[filter_type];

    if (!crustdataFilterType) {
      console.log("Unsupported filter type:", filter_type);
      return res.json({
        success: true,
        suggestions: [],
        count: 0,
      });
    }

    console.log(
      "Calling Crustdata autocomplete with filter_type:",
      crustdataFilterType
    );

    try {
      // Check if API key is available
      if (!config.crustdataApiKey) {
        console.warn("CRUSTDATA_API_KEY not found in environment variables");
        throw new Error("API key not configured");
      }

      console.log("Making autocomplete request with params:", {
        filter_type: crustdataFilterType,
        query: query || "",
        count: Math.min(count, 50),
        hasApiKey: !!config.crustdataApiKey,
        apiKeyLength: config.crustdataApiKey ? config.crustdataApiKey.length : 0
      });

      // Call Crustdata autocomplete API
      const response = await axios.get(
        "https://api.crustdata.com/screener/linkedin_filter/autocomplete",
        {
          params: {
            filter_type: crustdataFilterType,
            query: query || "",
            count: Math.min(count, 50), // Crustdata max is 50
          },
          headers: {
            Authorization: `Token ${config.crustdataApiKey}`,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );

      console.log("Crustdata autocomplete response status:", response.status);
      console.log("Crustdata autocomplete response data:", response.data);

      // Extract suggestions from Crustdata response
      const suggestions =
        response.data.results || response.data.suggestions || [];

      res.json({
        success: true,
        suggestions: suggestions,
        count: suggestions.length,
      });
    } catch (error) {
      console.error(
        "Error in people-autocomplete for filter_type:",
        filter_type,
        "Error:",
        error.response?.status,
        error.response?.data || error.message
      );

      // If Crustdata API fails, return empty suggestions
      console.log("Crustdata API failed, returning empty suggestions");
      res.json({
        success: true,
        suggestions: [],
        count: 0,
      });
    }
  } catch (error) {
    console.error("Error in people-autocomplete:", error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
      suggestions: [],
      count: 0,
    });
  }
});

// Simple debug endpoint
router.post("/test-filters", async (req, res) => {
  try {
    const { filters } = req.body;
    console.log("=== TEST FILTERS DEBUG ===");
    console.log("Testing filters:", JSON.stringify(filters, null, 2));

    const crustdataFilters = buildCrustdataFilters(filters);

    console.log("Built filters:", JSON.stringify(crustdataFilters, null, 2));
    console.log("=== END TEST DEBUG ===");

    res.json({
      success: true,
      inputFilters: filters,
      builtFilters: crustdataFilters,
      filterCount: crustdataFilters.length,
    });
  } catch (error) {
    console.error("Test error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Test specific query endpoint
router.post("/test-query", async (req, res) => {
  try {
    const { query } = req.body;
    console.log("=== TEST QUERY DEBUG ===");
    console.log("Testing query:", query);

    // First parse the query
    const parseResponse = await axios.post(
      "http://localhost:5000/api/parse-query",
      { query }
    );
    console.log("Parse response:", parseResponse.data);

    // Then build filters
    const filters = parseResponse.data;
    const crustdataFilters = buildCrustdataFilters(filters);

    console.log("Built filters:", JSON.stringify(crustdataFilters, null, 2));
    console.log("=== END QUERY DEBUG ===");

    res.json({
      success: true,
      query: query,
      parsedFilters: filters,
      builtFilters: crustdataFilters,
      filterCount: crustdataFilters.length,
    });
  } catch (error) {
    console.error("Query test error:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

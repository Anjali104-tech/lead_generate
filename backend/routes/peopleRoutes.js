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
    
    console.log("Incoming request filters:", JSON.stringify(filters, null, 2));

    // Transform filters to Crustdata format
    const crustdataFilters = buildCrustdataFilters(filters);

      // Ensure we have at least one filter
      if (crustdataFilters.length === 0) {
        return res.status(400).json({
          success: false,
          error: "At least one filter is required",
          profiles: [],
          total_count: 0,
          next_cursor: null
        });
      }

      // Prepare request payload - Crustdata API expects basic filter format
      let requestPayload;
      
      console.log("Number of filters built:", crustdataFilters.length);
      console.log("Filters array:", JSON.stringify(crustdataFilters, null, 2));
      
      if (crustdataFilters.length === 1) {
        // Single filter - use as is
        requestPayload = {
          filters: crustdataFilters[0],
          limit: Math.min(limit, 1000) // Crustdata max is 1000
        };
      } else if (crustdataFilters.length > 1) {
        // Multiple filters - combine with AND logic
        const combinedFilter = {
          op: "and",
          conditions: crustdataFilters
        };
        
        requestPayload = {
          filters: combinedFilter,
          limit: Math.min(limit, 1000) // Crustdata max is 1000
        };
      } else {
        // No filters - this shouldn't happen due to validation above
        return res.status(400).json({
          success: false,
          error: "At least one filter is required",
          profiles: [],
          total_count: 0,
          next_cursor: null
        });
      }

      // Add cursor if provided
      if (cursor) {
        requestPayload.cursor = cursor;
      }

      console.log("New format Crustdata API request payload:", JSON.stringify(requestPayload, null, 2));
      console.log("Filters being sent to API:", JSON.stringify(requestPayload.filters, null, 2));
      console.log("=== CRUSTDATA API REQUEST FOR POSTMAN ===");
      console.log("URL: https://api.crustdata.com/screener/persondb/search");
      console.log("Headers: { 'Authorization': 'Token YOUR_API_KEY', 'Content-Type': 'application/json' }");
      console.log("Body:", JSON.stringify(requestPayload, null, 2));
      console.log("=== END POSTMAN REQUEST ===");

      // Call Crustdata People Discovery API
      console.log("Making API call to:", 'https://api.crustdata.com/screener/persondb/search');
      console.log("With headers:", {
        'Authorization': `Token ${config.crustdataApiKey ? '***' : 'MISSING'}`,
        'Content-Type': 'application/json'
      });
      
      const response = await axios.post('https://api.crustdata.com/screener/persondb/search', requestPayload, {
        headers: {
          'Authorization': `Token ${config.crustdataApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000 // 30 second timeout
      });

      console.log("Crustdata API response received");

      // Return the response in the expected format
      res.json({
        success: true,
        profiles: response.data.profiles || [],
        total_count: response.data.total_count || 0,
        next_cursor: response.data.next_cursor || null
      });

  } catch (error) {
    console.error("Error calling Crustdata API:", error.response?.data || error.message);
    
    res.status(500).json({
      success: false,
      error: "Failed to fetch people data from Crustdata API",
      details: error.response?.data || error.message,
      profiles: [],
      total_count: 0,
      next_cursor: null
    });
  }
});

/**
 * Build Crustdata API filters from frontend filters
 */
function buildCrustdataFilters(filters) {
  console.log('Building Crustdata filters with input:', JSON.stringify(filters, null, 2));
  
  const crustdataFilters = [];
  
  // Helper function to check if filter already exists
  const filterExists = (column) => {
    return crustdataFilters.some(filter => filter.column === column);
  };
  
  // Helper function to add filter in the correct format
  const addFilter = (filterType, type, value) => {
    console.log(`addFilter called with: filterType=${filterType}, type=${type}, value=`, value);
    if (value && (Array.isArray(value) ? value.length > 0 : value !== '') && !filterExists(filterType)) {
      const filterValue = Array.isArray(value) ? value : [value];
      const filter = {
        column: filterType,
        type: type,
        value: filterValue
      };
      console.log("Adding filter:", filter);
      crustdataFilters.push(filter);
    } else {
      console.log("Filter not added - value is empty, invalid, or already exists");
    }
  };

  // Helper function to add boolean filter
  const addBooleanFilter = (filterType, value) => {
    console.log(`addBooleanFilter called with: filterType=${filterType}, value=${value}`);
    if (!filterExists(filterType)) {
      const filter = {
        column: filterType,
        type: "=",
        value: value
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
  if (filters.recently_changed_jobs !== undefined) addBooleanFilter("recently_changed_jobs", filters.recently_changed_jobs);
  if (filters.years_of_experience) addFilter("years_of_experience", "in", filters.years_of_experience);

  // Current Employers Fields
  if (filters.current_employers_name) addFilter("current_employers.name", "in", filters.current_employers_name);
  if (filters.current_employers_company_industries) addFilter("current_employers.company_industries", "in", filters.current_employers_company_industries);
  if (filters.current_employers_seniority_level) addFilter("current_employers.seniority_level", "in", filters.current_employers_seniority_level);
  if (filters.current_employers_title) addFilter("current_employers.title", "in", filters.current_employers_title);
  if (filters.current_employers_company_headquarters) addFilter("current_employers.company_headquarters", "in", filters.current_employers_company_headquarters);


  // Past Employers Fields
  if (filters.past_employers_name) addFilter("PAST_COMPANY", "in", filters.past_employers_name);
  if (filters.past_employers_title) addFilter("PAST_TITLE", "in", filters.past_employers_title);



  // School Field
  if (filters.school) addFilter("SCHOOL", "in", filters.school);

  // Legacy filter mapping for backward compatibility - using correct Crustdata column names
  if (filters.CURRENT_COMPANY) addFilter("current_employers.name", "in", filters.CURRENT_COMPANY);
  if (filters.REGION) addFilter("region", "in", filters.REGION);
  if (filters.INDUSTRY) {
    console.log("Processing INDUSTRY filter:", filters.INDUSTRY);
    addFilter("current_employers.company_industries", "in", filters.INDUSTRY);
  }
  if (filters.CURRENT_TITLE) addFilter("current_employers.title", "in", filters.CURRENT_TITLE);
  if (filters.SENIORITY_LEVEL) addFilter("current_employers.seniority_level", "in", filters.SENIORITY_LEVEL);
  if (filters.YEARS_OF_EXPERIENCE) addFilter("years_of_experience", "in", filters.YEARS_OF_EXPERIENCE);

  // Boolean filters - only add once
  if (filters.RECENTLY_CHANGED_JOBS !== undefined && filters.RECENTLY_CHANGED_JOBS === true) {
    addBooleanFilter("recently_changed_jobs", true);
  }
  if (filters.POSTED_ON_LINKEDIN !== undefined && filters.POSTED_ON_LINKEDIN === true) {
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
    RECENTLY_CHANGED_JOBS: filters.RECENTLY_CHANGED_JOBS
  });

  console.log('Final Crustdata filters:', JSON.stringify(crustdataFilters, null, 2));
  console.log('Number of filters built:', crustdataFilters.length);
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
      "region": "region",
      "skills": "skills", // Note: skills might not be supported
      
      // Current employers fields
      "current_employers.company_industries": "industry",
      "current_employers.title": "title",
      "current_employers.name": "company",
      
      // Legacy filter types
      "REGION": "region",
      "INDUSTRY": "industry",
      "CURRENT_TITLE": "title"
    };

    const crustdataFilterType = crustdataFilterTypeMap[filter_type];
    
    if (!crustdataFilterType) {
      console.log("Unsupported filter type:", filter_type);
      return res.json({
        success: true,
        suggestions: [],
        count: 0
      });
    }

    console.log("Calling Crustdata autocomplete with filter_type:", crustdataFilterType);

    try {
      // Call Crustdata autocomplete API
      const response = await axios.get('https://api.crustdata.com/screener/linkedin_filter/autocomplete', {
        params: {
          filter_type: crustdataFilterType,
          query: query || '',
          count: Math.min(count, 50) // Crustdata max is 50
        },
        headers: {
          'Authorization': `Token ${config.crustdataApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      console.log("Crustdata autocomplete response:", response.data);

      // Extract suggestions from Crustdata response
      const suggestions = response.data.results || response.data.suggestions || [];
      
      res.json({
        success: true,
        suggestions: suggestions,
        count: suggestions.length
      });
    } catch (error) {
      console.error("Error in people-autocomplete:", error.response?.data || error.message);
      console.error("Full error:", error);
      
      // Provide fallback static suggestions when API fails
      let fallbackSuggestions = [];
      
      if (crustdataFilterType === 'region') {
        fallbackSuggestions = [
          "San Francisco Bay Area",
          "New York City Metropolitan Area",
          "Seattle Metropolitan Area",
          "Los Angeles Metropolitan Area",
          "Chicago Metropolitan Area",
          "Boston Metropolitan Area",
          "Austin Metropolitan Area",
          "Denver Metropolitan Area",
          "Atlanta Metropolitan Area",
          "Dallas-Fort Worth Metropolitan Area"
        ].filter(item => item.toLowerCase().includes(query.toLowerCase()));
      } else if (crustdataFilterType === 'industry') {
        fallbackSuggestions = [
          "Technology",
          "Financial Services",
          "Healthcare",
          "Manufacturing",
          "E-commerce",
          "Entertainment",
          "Consulting",
          "Education",
          "Real Estate",
          "Transportation"
        ].filter(item => item.toLowerCase().includes(query.toLowerCase()));
      } else if (crustdataFilterType === 'title') {
        fallbackSuggestions = [
          "Software Engineer",
          "Product Manager",
          "Data Scientist",
          "Sales Manager",
          "Marketing Manager",
          "CEO",
          "CTO",
          "CFO",
          "VP",
          "Director"
        ].filter(item => item.toLowerCase().includes(query.toLowerCase()));
      } else if (crustdataFilterType === 'skills') {
        fallbackSuggestions = [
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
          "Data Science"
        ].filter(item => item.toLowerCase().includes(query.toLowerCase()));
      } else if (crustdataFilterType === 'company') {
        fallbackSuggestions = [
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
          "Cisco",
          "NVIDIA",
          "AMD",
          "Qualcomm",
          "Twitter",
          "LinkedIn",
          "GitHub",
          "Slack",
          "Zoom",
          "Spotify",
          "Pinterest",
          "Snapchat",
          "TikTok",
          "ByteDance",
          "Alibaba",
          "Tencent",
          "Baidu"
        ].filter(item => item.toLowerCase().includes(query.toLowerCase()));
      }
      
      // If Crustdata API fails, return fallback suggestions instead of error
      res.json({
        success: true,
        suggestions: fallbackSuggestions,
        count: fallbackSuggestions.length
      });
    }
  } catch (error) {
    console.error("Error in people-autocomplete:", error);
    res.status(500).json({
      success: false,
      error: "Internal server error",
      suggestions: [],
      count: 0
    });
  }
});

module.exports = router;


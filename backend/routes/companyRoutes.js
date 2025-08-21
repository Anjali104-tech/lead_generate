const express = require("express");
const router = express.Router();
const axios = require("axios");
const config = require("../config");

/**
 * Find companies using Crustdata Company Search API
 * POST /api/find-companies
 */
router.post("/find-companies", async (req, res) => {
  try {
    const { filters, page = 1 } = req.body;
    
    console.log("Company search filters:", JSON.stringify(filters, null, 2));

    // Transform filters to Crustdata format
    const crustdataFilters = buildCompanyFilters(filters);

    // Ensure we have at least one filter
    if (crustdataFilters.length === 0) {
      return res.status(400).json({
        success: false,
        error: "At least one filter is required",
        companies: [],
        total_display_count: 0
      });
    }

    // Prepare request payload for Crustdata Company Search API
    const requestPayload = {
      filters: crustdataFilters,
      page: Math.min(Math.max(page, 1), 65) // Ensure page is between 1-65
    };

    console.log("Crustdata Company Search API request payload:", JSON.stringify(requestPayload, null, 2));

    // Call Crustdata Company Search API
    const response = await axios.post('https://api.crustdata.com/screener/company/search', requestPayload, {
      headers: {
        'Authorization': `Token ${config.crustdataApiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    console.log("Crustdata Company Search API response received");

    // Check if we got any companies
    const companies = response.data.companies || [];
    const totalCount = response.data.total_display_count || 0;
    
    if (companies.length === 0) {
      return res.json({
        success: true,
        companies: [],
        total_display_count: 0,
        message: "No Results Found. Try Clearing Some Filters? Results matching this query could not be displayed. Please try refining your search or clearing some of your filters."
      });
    }

    // Return the response in the expected format
    res.json({
      success: true,
      companies: companies,
      total_display_count: totalCount
    });

  } catch (error) {
    console.error("Error calling Crustdata Company Search API:", error.response?.data || error.message);
    console.error("Full error object:", error);
    
    // Check if it's a validation error from Crustdata API
    if (error.response?.data?.non_field_errors) {
      const errorMessage = error.response.data.non_field_errors[0];
      
      // Extract specific filter errors and provide user-friendly messages
      if (errorMessage.includes("No mapping found for INDUSTRY")) {
        return res.status(400).json({
          success: false,
          error: "Invalid industry filter. Please select a valid industry from the dropdown.",
          details: "The selected industry is not recognized by our search system. Please try a different industry option.",
          companies: [],
          total_display_count: 0
        });
      }
      
      if (errorMessage.includes("No mapping found for REGION")) {
        return res.status(400).json({
          success: false,
          error: "Invalid region filter. Please select a valid region from the dropdown.",
          details: "The selected region is not recognized by our search system. Please try a different region option.",
          companies: [],
          total_display_count: 0
        });
      }
      
      if (errorMessage.includes("No mapping found for ACCOUNT_ACTIVITIES")) {
        return res.status(400).json({
          success: false,
          error: "Invalid account activities filter.",
          details: "Please select from: 'Senior leadership changes in last 3 months' or 'Funding events in past 12 months'",
          companies: [],
          total_display_count: 0
        });
      }
      
      if (errorMessage.includes("No mapping found for JOB_OPPORTUNITIES")) {
        return res.status(400).json({
          success: false,
          error: "Invalid job opportunities filter.",
          details: "Please select from: 'Hiring on Linkedin'",
          companies: [],
          total_display_count: 0
        });
      }
      
      return res.status(400).json({
        success: false,
        error: "Invalid search filters",
        details: errorMessage,
        companies: [],
        total_display_count: 0
      });
    }
    
    // Check for "Failed to parse search query" error
    if (error.response?.data?.error && error.response.data.error.includes("Failed to parse search query")) {
      return res.status(400).json({
        success: false,
        error: "No Results Found. Try Clearing Some Filters?",
        details: "Results matching this query could not be displayed. Please try refining your search or clearing some of your filters.",
        companies: [],
        total_display_count: 0
      });
    }
    
    // Check for other specific error types
    if (error.response?.status === 401) {
      return res.status(401).json({
        success: false,
        error: "Authentication failed",
        details: "Please check your API credentials and try again.",
        companies: [],
        total_display_count: 0
      });
    }
    
    if (error.response?.status === 429) {
      return res.status(429).json({
        success: false,
        error: "Rate limit exceeded",
        details: "Too many requests. Please wait a moment and try again.",
        companies: [],
        total_display_count: 0
      });
    }
    
    // Return detailed error response for debugging
    res.status(500).json({
      success: false,
      error: "Search API error",
      details: error.response?.data?.error || error.response?.data?.message || error.message || "Unknown error occurred",
      debug_info: {
        status: error.response?.status,
        statusText: error.response?.statusText,
        url: error.config?.url,
        method: error.config?.method
      },
      companies: [],
      total_display_count: 0
    });
  }
});

/**
 * Build Crustdata API filters for company search using the correct format
 */
function buildCompanyFilters(filters) {
  console.log('Building company filters with input:', JSON.stringify(filters, null, 2));
  
  const crustdataFilters = [];
  
  // Helper function to add text filter
  const addTextFilter = (filterType, type, value) => {
    if (value && (Array.isArray(value) ? value.length > 0 : value !== '')) {
      const filterValue = Array.isArray(value) ? value : [value];
      const filter = {
        filter_type: filterType,
        type: type,
        value: filterValue
      };
      console.log("Adding company text filter:", filter);
      crustdataFilters.push(filter);
    }
  };

  // Helper function to add range filter
  const addRangeFilter = (filterType, min, max, subFilter = null) => {
    if (min !== undefined && max !== undefined) {
      const filter = {
        filter_type: filterType,
        type: "between",
        value: { min: min, max: max }
      };
      
      if (subFilter) {
        filter.sub_filter = subFilter;
      }
      
      console.log("Adding company range filter:", filter);
      crustdataFilters.push(filter);
    }
  };

  // Helper function to add boolean filter
  const addBooleanFilter = (filterType) => {
    const filter = {
      filter_type: filterType
    };
    console.log("Adding company boolean filter:", filter);
    crustdataFilters.push(filter);
  };

  // Map filters to Crustdata Company Search API format
  
  // COMPANY_HEADCOUNT - Text filter
  if (filters.company_size && filters.company_size.length > 0) {
    addTextFilter("COMPANY_HEADCOUNT", "in", filters.company_size);
  }
  
  // REGION - Text filter
  if (filters.region && filters.region.length > 0) {
    addTextFilter("REGION", "in", filters.region);
  }
  
  // INDUSTRY - Text filter
  if (filters.industry && filters.industry.length > 0) {
    addTextFilter("INDUSTRY", "in", filters.industry);
  }
  
  // ANNUAL_REVENUE - Range filter
  if (filters.annual_revenue) {
    if (typeof filters.annual_revenue === 'object' && filters.annual_revenue.min && filters.annual_revenue.max) {
      addRangeFilter("ANNUAL_REVENUE", filters.annual_revenue.min, filters.annual_revenue.max, "USD");
    } else if (Array.isArray(filters.annual_revenue) && filters.annual_revenue.length > 0) {
      // Handle predefined revenue ranges
      const revenueMap = {
        "under_1m": { min: 0, max: 1 },
        "1m_to_10m": { min: 1, max: 10 },
        "10m_to_100m": { min: 10, max: 100 },
        "100m_to_1b": { min: 100, max: 1000 },
        "over_1b": { min: 1000, max: 10000 }
      };
      
      const firstRevenue = filters.annual_revenue[0];
      if (revenueMap[firstRevenue]) {
        const { min, max } = revenueMap[firstRevenue];
        addRangeFilter("ANNUAL_REVENUE", min, max, "USD");
      }
    }
  }

  // COMPANY_HEADCOUNT_GROWTH - Range filter
  if (filters.company_headcount_growth && filters.company_headcount_growth.min !== undefined && filters.company_headcount_growth.max !== undefined) {
    addRangeFilter("COMPANY_HEADCOUNT_GROWTH", filters.company_headcount_growth.min, filters.company_headcount_growth.max);
  }

  // DEPARTMENT_HEADCOUNT - Range filter with sub_filter
  if (filters.department_headcount && filters.department_headcount.min !== undefined && filters.department_headcount.max !== undefined) {
    addRangeFilter("DEPARTMENT_HEADCOUNT", filters.department_headcount.min, filters.department_headcount.max, filters.department_headcount.sub_filter);
  }
  
  // ACCOUNT_ACTIVITIES - Text filter (with validation)
  if (filters.account_activities && filters.account_activities.length > 0) {
    // Only allow valid ACCOUNT_ACTIVITIES values
    const validAccountActivities = [
      "Senior leadership changes in last 3 months",
      "Funding events in past 12 months"
    ];
    const filteredActivities = filters.account_activities.filter(activity => 
      validAccountActivities.includes(activity)
    );
    if (filteredActivities.length > 0) {
      addTextFilter("ACCOUNT_ACTIVITIES", "in", filteredActivities);
    }
  }
  
  // JOB_OPPORTUNITIES - Text filter (with validation)
  if (filters.job_opportunities && filters.job_opportunities.length > 0) {
    // Only allow valid JOB_OPPORTUNITIES values
    const validJobOpportunities = [
      "Hiring on Linkedin"
    ];
    const filteredOpportunities = filters.job_opportunities.filter(opportunity => 
      validJobOpportunities.includes(opportunity)
    );
    if (filteredOpportunities.length > 0) {
      addTextFilter("JOB_OPPORTUNITIES", "in", filteredOpportunities);
    }
  }
  
  // KEYWORD - Text filter (single keyword)
  if (filters.keyword) {
    addTextFilter("KEYWORD", "in", [filters.keyword]);
  }
  
  // Legacy filter mapping for backward compatibility
  if (filters.INDUSTRY && filters.INDUSTRY.length > 0) {
    addTextFilter("INDUSTRY", "in", filters.INDUSTRY);
  }
  
  if (filters.REGION && filters.REGION.length > 0) {
    addTextFilter("REGION", "in", filters.REGION);
  }
  
  if (filters.COMPANY_HEADCOUNT && filters.COMPANY_HEADCOUNT.length > 0) {
    addTextFilter("COMPANY_HEADCOUNT", "in", filters.COMPANY_HEADCOUNT);
  }
  
  if (filters.ANNUAL_REVENUE && filters.ANNUAL_REVENUE.length > 0) {
    // Handle legacy annual revenue format
    const revenueMap = {
      "under_1m": { min: 0, max: 1 },
      "1m_to_10m": { min: 1, max: 10 },
      "10m_to_100m": { min: 10, max: 100 },
      "100m_to_1b": { min: 100, max: 1000 },
      "over_1b": { min: 1000, max: 10000 }
    };
    
    const firstRevenue = Array.isArray(filters.ANNUAL_REVENUE) ? filters.ANNUAL_REVENUE[0] : filters.ANNUAL_REVENUE;
    if (revenueMap[firstRevenue]) {
      const { min, max } = revenueMap[firstRevenue];
      addRangeFilter("ANNUAL_REVENUE", min, max, "USD");
    }
  }

  console.log('Final company filters:', JSON.stringify(crustdataFilters, null, 2));
  return crustdataFilters;
}

/**
 * Get autocomplete suggestions for company search
 * GET /api/company-autocomplete
 */
router.get("/company-autocomplete", async (req, res) => {
  try {
    const { filter_type, query, count = 10 } = req.query;

    console.log("Company autocomplete request:", { filter_type, query, count });

    // Map our filter types to Crustdata API filter types
    const crustdataFilterTypeMap = {
      "industry": "INDUSTRY",
      "region": "REGION",
      "company_name": "COMPANY_NAME"
    };

    const crustdataFilterType = crustdataFilterTypeMap[filter_type];
    
    if (!crustdataFilterType) {
      console.log("Unsupported company filter type:", filter_type);
      return res.json({
        success: true,
        suggestions: [],
        count: 0
      });
    }

    // Call Crustdata company autocomplete API
    const response = await axios.get('https://api.crustdata.com/screener/linkedin_filter/autocomplete', {
      params: {
        filter_type: crustdataFilterType,
        query: query || '',
        count: Math.min(count, 50)
      },
      headers: {
        'Authorization': `Token ${config.crustdataApiKey}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    console.log("Crustdata company autocomplete response:", response.data);

    const suggestions = response.data.results || response.data.suggestions || [];
    
    res.json({
      success: true,
      suggestions: suggestions,
      count: suggestions.length
    });

  } catch (error) {
    console.error("Error in company-autocomplete:", error.response?.data || error.message);
    
    // Provide fallback static suggestions when API fails
    let fallbackSuggestions = [];
    const { filter_type, query } = req.query; // Get from request query
    
    if (filter_type === 'industry') {
      fallbackSuggestions = [
        "Technology",
        "Financial Services",
        "Healthcare",
        "Manufacturing",
        "Entertainment",
        "Consulting",
        "Education",
        "Real Estate",
        "Transportation",
        "Software Development",
        "Internet",
        "Information Technology and Services",
        "Computer Software",
        "Marketing and Advertising",
        "Retail",
        "Banking",
        "Insurance",
        "Telecommunications",
        "Energy",
        "Media"
      ].filter(item => item.toLowerCase().includes((query || '').toLowerCase()));
    } else if (filter_type === 'region') {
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
        "Dallas-Fort Worth Metropolitan Area",
        "United States",
        "California",
        "Texas",
        "New York",
        "Washington"
      ].filter(item => item.toLowerCase().includes((query || '').toLowerCase()));
    } else if (filter_type === 'company_name') {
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
        "Intel"
      ].filter(item => item.toLowerCase().includes((query || '').toLowerCase()));
    }
    
    res.json({
      success: true,
      suggestions: fallbackSuggestions,
      count: fallbackSuggestions.length
    });
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();
const axios = require("axios");
const config = require("../config");

// Get all filter data for Crustdata People Discovery API
router.get("/filter-data", async (req, res) => {
  try {
    // Define static filter options that are supported by Crustdata API
    const yearsOfExperience = [
      "Less than 1 year",
      "1 to 2 years", 
      "3 to 5 years",
      "6 to 10 years",
      "More than 10 years"
    ];



    const seniorityLevels = [
      "Entry Level",
      "Junior",
      "Mid-Level",
      "Senior",
      "Lead",
      "Manager",
      "Director",
      "VP",
      "C-Level",
      "Executive",
      "CXO"
    ];






    const booleanOptions = [
      { label: "Yes", value: true },
      { label: "No", value: false }
    ];



    const yearsAtCurrentCompany = [
      "Less than 1 year",
      "1 to 2 years",
      "3 to 5 years",
      "6 to 10 years",
      "More than 10 years"
    ];



    const companyHeadcount = [
      "Self-employed",
      "1-10",
      "11-50",
      "51-200",
      "201-500",
      "501-1,000",
      "1,001-5,000",
      "5,001-10,000",
      "10,001+"
    ];

    // Get dynamic data from Crustdata autocomplete API
    let regions = [];
    let industries = [];
    let jobTitles = [];
    let companies = [];
    let countries = [];
    let skills = [];

    try {
      // Get regions from autocomplete API
      const regionsResponse = await axios.get('https://api.crustdata.com/screener/linkedin_filter/autocomplete', {
        params: {
          filter_type: 'region',
          query: '',
          count: 50
        },
        headers: {
          'Authorization': `Token ${config.crustdataApiKey}`,
          'Content-Type': 'application/json'
        }
      });
      regions = regionsResponse.data.results || regionsResponse.data.suggestions || [];
    } catch (error) {
      console.error('Error fetching regions:', error.message);
      // Fallback to basic regions if API fails
      regions = [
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
      ];
    }

    try {
      // Get industries from autocomplete API
      const industriesResponse = await axios.get('https://api.crustdata.com/screener/linkedin_filter/autocomplete', {
        params: {
          filter_type: 'industry',
          query: '',
          count: 50
        },
        headers: {
          'Authorization': `Token ${config.crustdataApiKey}`,
          'Content-Type': 'application/json'
        }
      });
      industries = industriesResponse.data.results || industriesResponse.data.suggestions || [];
    } catch (error) {
      console.error('Error fetching industries:', error.message);
      // Fallback to basic industries if API fails
      industries = [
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
      ];
    }

    try {
      // Get job titles from autocomplete API
      const titlesResponse = await axios.get('https://api.crustdata.com/screener/linkedin_filter/autocomplete', {
        params: {
          filter_type: 'title',
          query: '',
          count: 50
        },
        headers: {
          'Authorization': `Token ${config.crustdataApiKey}`,
          'Content-Type': 'application/json'
        }
      });
      jobTitles = titlesResponse.data.results || titlesResponse.data.suggestions || [];
    } catch (error) {
      console.error('Error fetching job titles:', error.message);
      // Fallback to basic titles if API fails
      jobTitles = [
        "CEO",
        "CTO", 
        "CFO",
        "VP",
        "Director",
        "Manager",
        "Software Engineer",
        "Product Manager",
        "Sales Manager",
        "Marketing Manager"
      ];
    }

    // For companies, countries, and skills, we'll use static data since they're not in the supported filter types
    companies = [
      "Google",
      "Microsoft",
      "Apple",
      "Amazon",
      "Meta",
      "Netflix",
      "Stripe",
      "Airbnb",
      "Uber",
      "Lyft"
    ];

    countries = [
      "United States",
      "Canada",
      "United Kingdom",
      "Germany",
      "France",
      "Netherlands",
      "Sweden",
      "Switzerland",
      "Australia",
      "Japan"
    ];

    skills = [
      "JavaScript",
      "React",
      "Node.js",
      "Python",
      "Java",
      "C++",
      "C#",
      "Go",
      "Rust",
      "TypeScript"
    ];

    const filterData = {
      // Core Person Fields
      industries,
      regions,
      skills,
      companies,
      countries,
      
      // Experience Summary Fields
      yearsOfExperience,
      booleanOptions,
      
      // Current Employers Fields
      seniorityLevels,
      jobTitles,
      
      // New filters
      companyHeadcount
    };

    res.json({
      success: true,
      data: filterData,
    });
  } catch (error) {
    console.error("Error fetching filter data:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch filter data",
    });
  }
});

module.exports = router;

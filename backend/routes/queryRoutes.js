const express = require("express");
const router = express.Router();
const axios = require("axios");
const config = require("../config");
const {
  validateIndustries,
  validateRegions,
} = require("../utils/filterValidator");
const { fuzzyFindMatch, matchWithSynonyms } = require("../utils/fuzzyMatch");

/**
 * Parse natural language query into structured filters
 * POST /api/parse-query
 */
router.post("/parse-query", async (req, res) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }

    // System prompt to guide the AI response
    const systemPrompt = `You are an assistant that converts natural language queries into structured filters for lead generation.
IMPORTANT: Only extract information that is EXPLICITLY mentioned in the query. Do NOT infer or assume additional information.

CONTEXT AWARENESS:
- If the query mentions a specific job title (CEO, CTO, CFO, etc.) AND a specific company name, this is likely a PEOPLE search
- If the query mentions only company types/industries without specific company names, this is likely a COMPANY search
- If the query mentions both specific companies AND job titles, prioritize the PEOPLE search context

Return valid JSON with the following keys: CURRENT_TITLE, CURRENT_COMPANY, YEARS_OF_EXPERIENCE, INDUSTRY, TAGS, REGION, COMPANY_HEADCOUNT, COMPANY_HEADCOUNT_GROWTH, ANNUAL_REVENUE, DEPARTMENT_HEADCOUNT, DEPARTMENT_HEADCOUNT_GROWTH, ACCOUNT_ACTIVITIES, JOB_OPPORTUNITIES, KEYWORD, YEARS_AT_CURRENT_COMPANY, YEARS_IN_CURRENT_POSITION, SENIORITY_LEVEL, RECENTLY_CHANGED_JOBS, POSTED_ON_LINKEDIN, IN_THE_NEWS.

EXTRACTION RULES:
1. CURRENT_TITLE: Extract job titles mentioned (e.g., "CFO", "CEO", "CTO", "VP", "Director")
   - Extract the actual job title, not the seniority level
   - "senior directors" → CURRENT_TITLE: ["Director"], SENIORITY_LEVEL: ["Senior"]
   - "entry level managers" → CURRENT_TITLE: ["Manager"], SENIORITY_LEVEL: ["Entry Level"]
   - "vice presidents" → CURRENT_TITLE: ["Vice President"]
   - Expand abbreviations: "C-level" → ["CEO", "CFO", "CTO", "COO"]
   - "CFO" → ["CFO"] or ["Chief Financial Officer"]
   - "technology decision makers" → ["CEO", "CTO", "CIO", "CFO", "COO", "VP", "Vice President", "Director", "Head of", "Chief", "President", "Managing Director", "Executive Director", "General Manager"]
   - "tech decision makers" → ["CEO", "CTO", "CIO", "CFO", "COO", "VP", "Vice President", "Director", "Head of", "Chief", "President", "Managing Director", "Executive Director", "General Manager"]

2. CURRENT_COMPANY: Extract company names mentioned (e.g., "Google", "Microsoft", "Apple")
   - Only extract if explicitly mentioned
   - Do NOT infer company from context
   - Clean company names: remove domains (.com, .org, .net) and extract just the company name
   - "coursera.org" → ["Coursera"]
   - "google.com" → ["Google"]
   - "microsoft.com" → ["Microsoft"]

3. YEARS_OF_EXPERIENCE: Extract experience ranges mentioned
   - "5-10 years" → ["3 to 5 years", "6 to 10 years"]
   - "10+ years" → ["More than 10 years"]
   - "1-3 years" → ["1 to 2 years", "3 to 5 years"]

4. INDUSTRY: Only extract if explicitly mentioned
   - "fintech companies" → ["Financial Services"]
   - "AI companies" → ["Artificial Intelligence"]
   - "SaaS companies" → ["Software Development"]
   - "E-commerce companies" → ["Retail"]
   - "ecommerce companies" → ["Retail"]
   - "B2B SaaS companies" → ["Software Development"]
   - "B2B companies" → ["Software Development"] (if context suggests tech)
   - Do NOT infer industry from company names

5. REGION: Only extract if explicitly mentioned
   - "in San Francisco" → ["San Francisco Bay Area"]
   - "in New York" → ["New York City Metropolitan Area"]
   - "in Seattle" → ["Seattle Metropolitan Area"]
   - "seattle" → ["Seattle Metropolitan Area"]
   - Do NOT infer location from company headquarters

6. COMPANY_HEADCOUNT: Only extract if explicitly mentioned (for overall company size)
   - "startups" → ["1-10", "11-50"]
   - "large companies" → ["1,001-5,000", "5,001-10,000", "10,001+"]
   - "companies with 100-500 employees" → ["51-200", "201-500"]
   - Do NOT infer size from company names

7. COMPANY_HEADCOUNT_GROWTH: Extract if explicitly mentioned (for overall company growth)
   - "companies with headcount growth between 10% and 50%" → {"min": 10, "max": 50}
   - "companies growing 20% or more" → {"min": 20, "max": 100}
   - "companies with employee growth over 30%" → {"min": 30, "max": 100}

8. ANNUAL_REVENUE: Extract if explicitly mentioned
   - "companies with revenue between $10M and $100M" → {"min": 10, "max": 100}
   - "companies with revenue over $1B" → {"min": 1000, "max": 10000}
   - "companies with annual revenue $50M-$500M" → {"min": 50, "max": 500}

9. DEPARTMENT_HEADCOUNT: Extract if explicitly mentioned (for specific department size)
   - "companies with engineering department headcount between 50 and 200" → {"min": 50, "max": 200, "sub_filter": "Engineering"}
   - "companies with sales team between 10 and 50" → {"min": 10, "max": 50, "sub_filter": "Sales"}
   - "companies with marketing department size 20-100" → {"min": 20, "max": 100, "sub_filter": "Marketing"}
   - "engineering team between 50 and 200" → {"min": 50, "max": 200, "sub_filter": "Engineering"}

10. DEPARTMENT_HEADCOUNT_GROWTH: Extract if explicitly mentioned (for specific department growth)
    - "companies with engineering team growth between 15% and 40%" → {"min": 15, "max": 40, "sub_filter": "Engineering"}
    - "sales team growth over 20%" → {"min": 20, "max": 100, "sub_filter": "Sales"}
    - "marketing department growth 10-30%" → {"min": 10, "max": 30, "sub_filter": "Marketing"}

11. ACCOUNT_ACTIVITIES: Extract if explicitly mentioned
    - "companies with recent job postings" → ["Senior leadership changes in last 3 months"]
    - "companies actively hiring" → ["Senior leadership changes in last 3 months"]
    - "companies with job opportunities" → ["Senior leadership changes in last 3 months"]
    - "companies with funding events" → ["Funding events in past 12 months"]
    - "companies with recent funding" → ["Funding events in past 12 months"]

12. JOB_OPPORTUNITIES: Extract if explicitly mentioned
    - "companies with open positions" → ["Hiring on Linkedin"]
    - "companies hiring" → ["Hiring on Linkedin"]
    - "companies with job openings" → ["Hiring on Linkedin"]

13. KEYWORD: Extract if explicitly mentioned
    - "companies with 'AI' technology" → ["AI"]
    - "companies with 'blockchain'" → ["blockchain"]
    - "companies with 'machine learning'" → ["machine learning"]

14. TAGS: Extract additional descriptors and business types
    - "startup" → ["startup"]
    - "enterprise" → ["enterprise"]
    - "B2B" → ["B2B"] (NOT a skill, but a business type tag)
    - "B2C" → ["B2C"]
    - "SaaS" → ["SaaS"]
    - "AI/ML" → ["AI/ML"]
    - "fintech" → ["fintech"]
    - "healthtech" → ["healthtech"]

15. YEARS_AT_CURRENT_COMPANY: Extract if explicitly mentioned
    - "worked at company for 3 years" → ["3 to 5 years"]
    - "at company for 1 year" → ["1 to 2 years"]

16. YEARS_IN_CURRENT_POSITION: Extract if explicitly mentioned
    - "in role for 2 years" → ["1 to 2 years"]
    - "position for 7 years" → ["6 to 10 years"]

17. SENIORITY_LEVEL: Extract if explicitly mentioned
    - "senior" → ["Senior"]
    - "entry level" → ["Entry Level"]
    - "director" → ["Director"]
    - "vice president" → ["Vice President"]
    - "CEO" → ["CXO"]
    - "CFO" → ["CXO"]
    - "CTO" → ["CXO"]
    - "junior" → ["Entry Level"]
    - "experienced" → ["Experienced Manager"]

18. RECENTLY_CHANGED_JOBS: Extract if explicitly mentioned
    - "recently changed jobs" → true
    - "recently changed job" → true
    - "new job" → true
    - "recently hired" → true
    - "just changed jobs" → true
    - "recently switched jobs" → true
    - "who recently changed jobs" → true
    - "who recently changed job" → true
    - "who recently switched jobs" → true
    - "who recently switched job" → true
    - "who recently hired" → true
    - "who just changed jobs" → true


19. POSTED_ON_LINKEDIN: Extract if explicitly mentioned
    - "posted on LinkedIn" → true
    - "active on LinkedIn" → true
    - "LinkedIn posts" → true

20. IN_THE_NEWS: Extract if explicitly mentioned
    - "in the news" → true
    - "mentioned in news" → true
    - "news coverage" → true

IMPORTANT NOTES:
- B2B, B2C, SaaS, fintech, etc. should go in TAGS, not skills
- Skills are technical abilities like "JavaScript", "Python", "React", etc.
- Do NOT create duplicate fields - use only the specified field names
- Each filter should be an array even if there's only one value

EXAMPLE:
Query: "Find senior directors at Google who recently changed jobs"
Response: {
  "CURRENT_TITLE": ["Director"],
  "CURRENT_COMPANY": ["Google"],
  "YEARS_OF_EXPERIENCE": [],
  "INDUSTRY": [],
  "TAGS": [],
  "REGION": [],
  "COMPANY_HEADCOUNT": [],
  "COMPANY_HEADCOUNT_GROWTH": null,
  "ANNUAL_REVENUE": null,
  "DEPARTMENT_HEADCOUNT": null,
  "DEPARTMENT_HEADCOUNT_GROWTH": null,
  "ACCOUNT_ACTIVITIES": [],
  "JOB_OPPORTUNITIES": [],
  "KEYWORD": [],
  "YEARS_AT_CURRENT_COMPANY": [],
  "YEARS_IN_CURRENT_POSITION": [],
  "SENIORITY_LEVEL": ["Senior"],
  "RECENTLY_CHANGED_JOBS": true,
  "POSTED_ON_LINKEDIN": false,
  "IN_THE_NEWS": false
}

Query: "Find B2B SaaS companies in California with 500-5,000 employees"
Response: {
  "CURRENT_TITLE": [],
  "CURRENT_COMPANY": [],
  "YEARS_OF_EXPERIENCE": [],
  "INDUSTRY": ["Software Development"],
  "TAGS": ["B2B", "SaaS"],
  "REGION": ["California"],
  "COMPANY_HEADCOUNT": ["501-1,000", "1,001-5,000"],
  "COMPANY_HEADCOUNT_GROWTH": null,
  "ANNUAL_REVENUE": null,
  "DEPARTMENT_HEADCOUNT": null,

Query: "Technology decision makers in B2B SaaS companies building in AI in California with 500-5,000 employees"
Response: {
  "CURRENT_TITLE": ["CEO", "CTO", "CIO", "CFO", "COO", "VP", "Vice President", "Director", "Head of", "Chief", "President", "Managing Director", "Executive Director", "General Manager"],
  "CURRENT_COMPANY": [],
  "YEARS_OF_EXPERIENCE": [],
  "INDUSTRY": ["Software Development"],
  "TAGS": ["B2B", "SaaS", "AI/ML"],
  "REGION": ["California"],
  "COMPANY_HEADCOUNT": ["501-1,000", "1,001-5,000"],
  "COMPANY_HEADCOUNT_GROWTH": null,
  "ANNUAL_REVENUE": null,
  "DEPARTMENT_HEADCOUNT": null,
  "DEPARTMENT_HEADCOUNT_GROWTH": null,
  "ACCOUNT_ACTIVITIES": [],
  "JOB_OPPORTUNITIES": [],
  "KEYWORD": [],
  "YEARS_AT_CURRENT_COMPANY": [],
  "YEARS_IN_CURRENT_POSITION": [],
  "SENIORITY_LEVEL": [],
  "RECENTLY_CHANGED_JOBS": false,
  "POSTED_ON_LINKEDIN": false,
  "IN_THE_NEWS": false
}`;

    // User prompt with the query
    const userPrompt = `Query: ${query}\n\nConvert this to structured filters.`;

    // Call OpenAI API to parse the query
    let parsedFilters;

    try {
      const openaiResponse = await axios.post(
        "https://api.openai.com/v1/chat/completions",
        {
          model: "gpt-3.5-turbo",
          messages: [
            {
              role: "system",
              content: systemPrompt,
            },
            {
              role: "user",
              content: userPrompt,
            },
          ],
          temperature: 0.1,
          max_tokens: 2000,
        },
        {
          headers: {
            Authorization: `Bearer ${config.openaiApiKey}`,
            "Content-Type": "application/json",
          },
        }
      );

      const aiResponse = openaiResponse.data.choices[0].message.content;
      console.log("OpenAI API response:", aiResponse);

      // Parse the JSON response from OpenAI
      try {
        parsedFilters = JSON.parse(aiResponse);
      } catch (parseError) {
        console.error("Error parsing OpenAI response as JSON:", parseError);
        console.error("Raw response:", aiResponse);

              // Fallback to hardcoded parsing if JSON parsing fails
      parsedFilters = {
        // Only fields that are actually used in the sidebar
        region: [],
        skills: [],
        recently_changed_jobs: false,
        years_of_experience: [],
        current_employers_name: [],
        current_employers_title: [],
        current_employers_company_industries: [],
        current_employers_seniority_level: [],
        
        // Company-specific fields
        COMPANY_HEADCOUNT: [],
        COMPANY_HEADCOUNT_GROWTH: null,
        ANNUAL_REVENUE: null,
        DEPARTMENT_HEADCOUNT: null,
        DEPARTMENT_HEADCOUNT_GROWTH: null,
        ACCOUNT_ACTIVITIES: [],
        JOB_OPPORTUNITIES: [],
        
        // Legacy fields for backward compatibility
        CURRENT_TITLE: [],
        CURRENT_COMPANY: [],
        INDUSTRY: [],
        TAGS: [],
        REGION: [],
        YEARS_OF_EXPERIENCE: [],
        SENIORITY_LEVEL: [],
        RECENTLY_CHANGED_JOBS: false,
      };
      }
    } catch (openaiError) {
      console.error("Error calling OpenAI API:", openaiError);

      // Fallback to hardcoded parsing if OpenAI API fails
      const queryLower = query.toLowerCase();

      parsedFilters = {
        // Only fields that are actually used in the sidebar
        region: [],
        skills: [],
        recently_changed_jobs: false,
        years_of_experience: [],
        current_employers_name: [],
        current_employers_title: [],
        current_employers_company_industries: [],
        current_employers_seniority_level: [],
        
        // Company-specific fields
        COMPANY_HEADCOUNT: [],
        COMPANY_HEADCOUNT_GROWTH: null,
        ANNUAL_REVENUE: null,
        DEPARTMENT_HEADCOUNT: null,
        DEPARTMENT_HEADCOUNT_GROWTH: null,
        ACCOUNT_ACTIVITIES: [],
        JOB_OPPORTUNITIES: [],
        
        // Legacy fields for backward compatibility
        CURRENT_TITLE: [],
        CURRENT_COMPANY: [],
        INDUSTRY: [],
        TAGS: [],
        REGION: [],
        YEARS_OF_EXPERIENCE: [],
        SENIORITY_LEVEL: [],
        RECENTLY_CHANGED_JOBS: false,
      };

      // Context detection: Check if this is a people search (has job title + company) vs company search
      const hasJobTitle = queryLower.includes("ceo") || queryLower.includes("cto") || queryLower.includes("cfo") || 
                         queryLower.includes("vp") || queryLower.includes("director") || queryLower.includes("manager") ||
                         queryLower.includes("engineer") || queryLower.includes("founder");
      
      const hasSpecificCompany = queryLower.includes("google") || queryLower.includes("microsoft") || 
                                queryLower.includes("apple") || queryLower.includes("amazon") ||
                                queryLower.includes("meta") || queryLower.includes("netflix") ||
                                queryLower.includes("tesla") || queryLower.includes("spacex");
      
      const isPeopleSearch = hasJobTitle && hasSpecificCompany;
      console.log("Context detection:", { hasJobTitle, hasSpecificCompany, isPeopleSearch });
      
      // Debug: Log what we found in the query
      console.log("Query parsing debug:", {
        query: query,
        queryLower: queryLower,
        foundFood: queryLower.includes("food"),
        foundBeverage: queryLower.includes("beverage"),
        foundServices: queryLower.includes("services"),
        foundGermany: queryLower.includes("germany"),
        foundCompanies: queryLower.includes("companies")
      });
      
      // Simple keyword matching for fallback
      if (
        queryLower.includes("ceo") ||
        queryLower.includes("chief executive")
      ) {
        parsedFilters.current_employers_title.push("CEO");
        parsedFilters.CURRENT_TITLE.push("CEO"); // Legacy support
      }
      if (
        queryLower.includes("cto") ||
        queryLower.includes("chief technology")
      ) {
        parsedFilters.current_employers_title.push("CTO");
        parsedFilters.CURRENT_TITLE.push("CTO"); // Legacy support
      }
      if (
        queryLower.includes("cfo") ||
        queryLower.includes("chief financial")
      ) {
        parsedFilters.current_employers_title.push("CFO");
        parsedFilters.CURRENT_TITLE.push("CFO"); // Legacy support
      }
      if (queryLower.includes("director")) {
        parsedFilters.current_employers_title.push("Director");
        parsedFilters.CURRENT_TITLE.push("Director"); // Legacy support
      }
      if (queryLower.includes("vp") || queryLower.includes("vice president")) {
        parsedFilters.current_employers_title.push("Vice President");
        parsedFilters.CURRENT_TITLE.push("Vice President"); // Legacy support
      }
      if (queryLower.includes("manager")) {
        parsedFilters.current_employers_title.push("Manager");
        parsedFilters.CURRENT_TITLE.push("Manager"); // Legacy support
      }
      if (queryLower.includes("engineer")) {
        parsedFilters.current_employers_title.push("Software Engineer");
        parsedFilters.CURRENT_TITLE.push("Software Engineer"); // Legacy support
      }
      
      // Technology decision makers - add all senior titles
      if (
        queryLower.includes("technology decision makers") ||
        queryLower.includes("tech decision makers") ||
        queryLower.includes("decision makers") ||
        queryLower.includes("technology leaders") ||
        queryLower.includes("tech leaders")
      ) {
        // Add all senior technology decision maker titles
        parsedFilters.current_employers_title.push("CEO");
        parsedFilters.current_employers_title.push("CTO");
        parsedFilters.current_employers_title.push("CIO");
        parsedFilters.current_employers_title.push("CFO");
        parsedFilters.current_employers_title.push("COO");
        parsedFilters.current_employers_title.push("VP");
        parsedFilters.current_employers_title.push("Vice President");
        parsedFilters.current_employers_title.push("Director");
        parsedFilters.current_employers_title.push("Head of");
        parsedFilters.current_employers_title.push("Chief");
        parsedFilters.current_employers_title.push("President");
        parsedFilters.current_employers_title.push("Managing Director");
        parsedFilters.current_employers_title.push("Executive Director");
        parsedFilters.current_employers_title.push("General Manager");
        
        // Also add to legacy field
        parsedFilters.CURRENT_TITLE.push("CEO");
        parsedFilters.CURRENT_TITLE.push("CTO");
        parsedFilters.CURRENT_TITLE.push("CIO");
        parsedFilters.CURRENT_TITLE.push("CFO");
        parsedFilters.CURRENT_TITLE.push("COO");
        parsedFilters.CURRENT_TITLE.push("VP");
        parsedFilters.CURRENT_TITLE.push("Vice President");
        parsedFilters.CURRENT_TITLE.push("Director");
        parsedFilters.CURRENT_TITLE.push("Head of");
        parsedFilters.CURRENT_TITLE.push("Chief");
        parsedFilters.CURRENT_TITLE.push("President");
        parsedFilters.CURRENT_TITLE.push("Managing Director");
        parsedFilters.CURRENT_TITLE.push("Executive Director");
        parsedFilters.CURRENT_TITLE.push("General Manager");
      }

      // Company matching
      if (queryLower.includes("google")) {
        parsedFilters.current_employers_name.push("Google");
        parsedFilters.CURRENT_COMPANY.push("Google"); // Legacy support
      }
      if (queryLower.includes("microsoft")) {
        parsedFilters.current_employers_name.push("Microsoft");
        parsedFilters.CURRENT_COMPANY.push("Microsoft"); // Legacy support
      }
      if (queryLower.includes("apple")) {
        parsedFilters.current_employers_name.push("Apple");
        parsedFilters.CURRENT_COMPANY.push("Apple"); // Legacy support
      }
      if (queryLower.includes("amazon")) {
        parsedFilters.current_employers_name.push("Amazon");
        parsedFilters.CURRENT_COMPANY.push("Amazon"); // Legacy support
      }
      if (queryLower.includes("meta") || queryLower.includes("facebook")) {
        parsedFilters.current_employers_name.push("Meta");
        parsedFilters.CURRENT_COMPANY.push("Meta"); // Legacy support
      }
      if (queryLower.includes("netflix")) {
        parsedFilters.current_employers_name.push("Netflix");
        parsedFilters.CURRENT_COMPANY.push("Netflix"); // Legacy support
      }
      if (queryLower.includes("tesla")) {
        parsedFilters.current_employers_name.push("Tesla");
        parsedFilters.CURRENT_COMPANY.push("Tesla"); // Legacy support
      }
      if (queryLower.includes("spacex")) {
        parsedFilters.current_employers_name.push("SpaceX");
        parsedFilters.CURRENT_COMPANY.push("SpaceX"); // Legacy support
      }

      // Industry matching - REMOVED HARDCODED VALUES
      
      // Extract potential industry keywords from query
      const industryKeywords = [];
      
      // Check for specific industries first (priority order)
      
      // 1. SaaS (highest priority for SaaS queries)
      if (queryLower.includes("saas")) {
        industryKeywords.push("saas");
        industryKeywords.push("software development");
        industryKeywords.push("technology");
      }
      
      // 2. Technology/Tech
      if (queryLower.includes("tech") || queryLower.includes("technology")) {
        industryKeywords.push("tech");
        industryKeywords.push("technology");
        industryKeywords.push("software development");
      }
      
      // 3. Fintech/Finance
      if (queryLower.includes("fintech") || queryLower.includes("finance")) {
        industryKeywords.push("fintech");
        industryKeywords.push("financial services");
      }
      
      // 4. Healthcare/Health
      if (queryLower.includes("health") || queryLower.includes("healthcare")) {
        industryKeywords.push("health");
        industryKeywords.push("healthcare");
      }
      
      // 5. Accommodation and Food Services (specific phrase)
      if (queryLower.includes("accommodation and food services") || queryLower.includes("accommodation & food services")) {
        industryKeywords.push("accommodation and food services");
      }
      
      // 6. Food and Beverage Services (specific phrase)
      if (queryLower.includes("food and beverage services") || queryLower.includes("food & beverage services")) {
        industryKeywords.push("food and beverage services");
      }
      
      // 7. Food + Beverage combination
      if (queryLower.includes("food") && queryLower.includes("beverage")) {
        industryKeywords.push("food and beverage");
        industryKeywords.push("food beverage");
        industryKeywords.push("food manufacturing");
      }
      
      // 8. F&B abbreviation
      if (queryLower.includes("f&b") || queryLower.includes("f & b") || queryLower.includes("f and b")) {
        industryKeywords.push("food and beverage");
        industryKeywords.push("food beverage");
        industryKeywords.push("food manufacturing");
        industryKeywords.push("beverage");
      }
      
      // 9. Food + Services combination
      if (queryLower.includes("food") && queryLower.includes("services")) {
        industryKeywords.push("food services");
        industryKeywords.push("accommodation and food services");
      }
      
      // 10. General food (only if no other specific industry found)
      if (queryLower.includes("food") && industryKeywords.length === 0) {
        industryKeywords.push("food");
        industryKeywords.push("food manufacturing");
        industryKeywords.push("food and beverage");
        industryKeywords.push("food services");
        industryKeywords.push("accommodation and food services");
        industryKeywords.push("restaurants");
        industryKeywords.push("beverage");
        industryKeywords.push("food and beverage retail");
        industryKeywords.push("catering");
        industryKeywords.push("hospitality");
        industryKeywords.push("retail");
      }
      
      // Store keywords for API validation later
      parsedFilters._industryKeywords = industryKeywords;
      
      // Debug: Log what we found
      console.log("🔍 Keyword extraction debug for query:", query);
      console.log("Query lower:", queryLower);
      console.log("Found SaaS:", queryLower.includes("saas"));
      console.log("Found Tech:", queryLower.includes("tech") || queryLower.includes("technology"));
      console.log("Found Fintech:", queryLower.includes("fintech") || queryLower.includes("finance"));
      console.log("Found Health:", queryLower.includes("health") || queryLower.includes("healthcare"));
      console.log("Found accommodation:", queryLower.includes("accommodation"));
      console.log("Found food services:", queryLower.includes("food") && queryLower.includes("services"));
      console.log("Found food and beverage:", queryLower.includes("food") && queryLower.includes("beverage"));
      console.log("Found F&B:", queryLower.includes("f&b") || queryLower.includes("f & b") || queryLower.includes("f and b"));
      console.log("Found food:", queryLower.includes("food"));
      console.log("Found beverage:", queryLower.includes("beverage"));
      console.log("Industry keywords extracted:", industryKeywords);

      // Region matching - REMOVED HARDCODED VALUES
      
      // Extract potential region keywords from query
      const regionKeywords = [];
      
      // Handle countries - order matters! Check specific terms first
      if (queryLower.includes("russia")) {
        regionKeywords.push("russia");
      }
      if (queryLower.includes("south korea") || queryLower.includes("korea")) {
        regionKeywords.push("south korea");
      }
      if (queryLower.includes("united kingdom") || queryLower.includes("uk") || queryLower.includes("england")) {
        regionKeywords.push("united kingdom");
      }
      if (queryLower.includes("united states") || queryLower.includes("usa") || queryLower.includes("us")) {
        regionKeywords.push("united states");
      }
      if (queryLower.includes("germany")) {
        regionKeywords.push("germany");
      }
      if (queryLower.includes("canada")) {
        regionKeywords.push("canada");
      }
      if (queryLower.includes("australia")) {
        regionKeywords.push("australia");
      }
      if (queryLower.includes("india")) {
        regionKeywords.push("india");
      }
      if (queryLower.includes("singapore")) {
        regionKeywords.push("singapore");
      }
      if (queryLower.includes("china")) {
        regionKeywords.push("china");
      }
      if (queryLower.includes("japan")) {
        regionKeywords.push("japan");
      }
      if (queryLower.includes("france")) {
        regionKeywords.push("france");
      }
      if (queryLower.includes("spain")) {
        regionKeywords.push("spain");
      }
      if (queryLower.includes("italy")) {
        regionKeywords.push("italy");
      }
      if (queryLower.includes("brazil")) {
        regionKeywords.push("brazil");
      }
      if (queryLower.includes("mexico")) {
        regionKeywords.push("mexico");
      }
      
      // Handle cities/metropolitan areas
      if (queryLower.includes("san francisco") || queryLower.includes("sf") || queryLower.includes("silicon valley")) {
        regionKeywords.push("san francisco");
      }
      if (queryLower.includes("new york") || queryLower.includes("nyc")) {
        regionKeywords.push("new york");
      }
      if (queryLower.includes("seattle")) {
        regionKeywords.push("seattle");
      }
      if (queryLower.includes("california")) {
        regionKeywords.push("california");
      }
      
      // Store keywords for API validation later
      parsedFilters._regionKeywords = regionKeywords;
      
      // Debug: Log region keywords
      console.log("Found india:", queryLower.includes("india"));
      console.log("Found china:", queryLower.includes("china"));
      console.log("Region keywords extracted:", regionKeywords);

      // Experience matching
      if (queryLower.includes("senior")) {
        parsedFilters.current_employers_seniority_level.push("Senior");
        parsedFilters.SENIORITY_LEVEL.push("Senior"); // Legacy support
      }
      if (queryLower.includes("junior")) {
        parsedFilters.current_employers_seniority_level.push("Entry Level");
        parsedFilters.SENIORITY_LEVEL.push("Entry Level"); // Legacy support
      }

      // Skills matching
      if (queryLower.includes("javascript") || queryLower.includes("js")) {
        parsedFilters.skills.push("JavaScript");
      }
      if (queryLower.includes("python")) {
        parsedFilters.skills.push("Python");
      }
      if (queryLower.includes("java")) {
        parsedFilters.skills.push("Java");
      }
      if (queryLower.includes("react")) {
        parsedFilters.skills.push("React");
      }
      if (queryLower.includes("node") || queryLower.includes("node.js")) {
        parsedFilters.skills.push("Node.js");
      }

      // Tags matching (business types, not skills)
      if (queryLower.includes("b2b")) {
        parsedFilters.TAGS.push("B2B");
      }
      if (queryLower.includes("b2c")) {
        parsedFilters.TAGS.push("B2C");
      }
      if (queryLower.includes("saas")) {
        parsedFilters.TAGS.push("SaaS");
      }
      if (queryLower.includes("ai") || queryLower.includes("artificial intelligence")) {
        parsedFilters.TAGS.push("AI/ML");
      }

      // Languages matching
      if (queryLower.includes("english")) {
        parsedFilters.languages.push("English");
      }
      if (queryLower.includes("spanish")) {
        parsedFilters.languages.push("Spanish");
      }
      if (queryLower.includes("french")) {
        parsedFilters.languages.push("French");
      }
      if (queryLower.includes("mandarin") || queryLower.includes("chinese")) {
        parsedFilters.languages.push("Mandarin");
      }

      // Company size matching
      if (queryLower.includes("500") || queryLower.includes("5,000") || queryLower.includes("5000")) {
        if (queryLower.includes("500-") || queryLower.includes("500 to") || queryLower.includes("500-5,000")) {
          parsedFilters.COMPANY_HEADCOUNT.push("501-1,000");
          parsedFilters.COMPANY_HEADCOUNT.push("1,001-5,000");
        } else if (queryLower.includes("5,000") || queryLower.includes("5000")) {
          parsedFilters.COMPANY_HEADCOUNT.push("1,001-5,000");
        }
      }

      // Years of experience matching
      if (
        queryLower.includes("1 to 2 years") ||
        queryLower.includes("1-2 years")
      ) {
        parsedFilters.years_of_experience.push("1 to 2 years");
        parsedFilters.YEARS_OF_EXPERIENCE.push("1 to 2 years"); // Legacy support
      }
      if (
        queryLower.includes("3 to 5 years") ||
        queryLower.includes("3-5 years")
      ) {
        parsedFilters.years_of_experience.push("3 to 5 years");
        parsedFilters.YEARS_OF_EXPERIENCE.push("3 to 5 years"); // Legacy support
      }
      if (
        queryLower.includes("6 to 10 years") ||
        queryLower.includes("6-10 years")
      ) {
        parsedFilters.years_of_experience.push("6 to 10 years");
        parsedFilters.YEARS_OF_EXPERIENCE.push("6 to 10 years"); // Legacy support
      }
      if (
        queryLower.includes("more than 10 years") ||
        queryLower.includes("10+ years")
      ) {
        parsedFilters.years_of_experience.push("More than 10 years");
        parsedFilters.YEARS_OF_EXPERIENCE.push("More than 10 years"); // Legacy support
      }

      // Years at company matching
      if (
        queryLower.includes("1 to 2 years at") ||
        queryLower.includes("1-2 years at")
      ) {
        parsedFilters.current_employers_years_at_company.push("1 to 2 years");
        parsedFilters.YEARS_AT_CURRENT_COMPANY.push("1 to 2 years"); // Legacy support
      }
      if (
        queryLower.includes("3 to 5 years at") ||
        queryLower.includes("3-5 years at")
      ) {
        parsedFilters.current_employers_years_at_company.push("3 to 5 years");
        parsedFilters.YEARS_AT_CURRENT_COMPANY.push("3 to 5 years"); // Legacy support
      }
      if (
        queryLower.includes("5 to 10 years at") ||
        queryLower.includes("5-10 years at")
      ) {
        parsedFilters.current_employers_years_at_company.push("5 to 10 years");
        parsedFilters.YEARS_AT_CURRENT_COMPANY.push("5 to 10 years"); // Legacy support
      }

      // Boolean flags - be very strict about recently changed jobs
      if (
        queryLower.includes("recently changed jobs") ||
        queryLower.includes("recently changed job") ||
        queryLower.includes("new job") ||
        queryLower.includes("recently hired") ||
        queryLower.includes("just changed jobs") ||
        queryLower.includes("recently switched jobs") ||
        queryLower.includes("who recently changed jobs") ||
        queryLower.includes("who recently changed job") ||
        queryLower.includes("who recently switched jobs") ||
        queryLower.includes("who recently switched job") ||
        queryLower.includes("who recently hired") ||
        queryLower.includes("who just changed jobs") ||
        queryLower.includes("who just changed job")
      ) {
        parsedFilters.recently_changed_jobs = true;
        parsedFilters.RECENTLY_CHANGED_JOBS = true; // Legacy support
      }
      if (queryLower.includes("linkedin") || queryLower.includes("posted")) {
        parsedFilters.POSTED_ON_LINKEDIN = true; // Legacy support
      }
      if (queryLower.includes("news")) {
        parsedFilters.IN_THE_NEWS = true; // Legacy support
      }
    }

    console.log("Parsed filters:", parsedFilters);
    
    // Debug: Check if we found any filters
    const hasIndustry = parsedFilters.INDUSTRY && parsedFilters.INDUSTRY.length > 0;
    const hasRegion = parsedFilters.REGION && parsedFilters.REGION.length > 0;
    const hasCompanyFilters = parsedFilters.current_employers_company_industries && parsedFilters.current_employers_company_industries.length > 0;
    
    console.log("Filter extraction debug:", {
      hasIndustry,
      hasRegion,
      hasCompanyFilters,
      industryCount: parsedFilters.INDUSTRY ? parsedFilters.INDUSTRY.length : 0,
      regionCount: parsedFilters.REGION ? parsedFilters.REGION.length : 0,
      companyIndustryCount: parsedFilters.current_employers_company_industries ? parsedFilters.current_employers_company_industries.length : 0,
      industryKeywords: parsedFilters._industryKeywords || [],
      regionKeywords: parsedFilters._regionKeywords || []
    });

    console.log("🔍 BEFORE API VALIDATION - Keywords found:");
    console.log("Industry keywords:", parsedFilters._industryKeywords);
    console.log("Region keywords:", parsedFilters._regionKeywords);

    // API Validation: Use keywords to find exact industry/region matches
    try {
      // Validate industry keywords with API
      if (parsedFilters._industryKeywords && parsedFilters._industryKeywords.length > 0) {
        console.log("Validating industry keywords with API:", parsedFilters._industryKeywords);
        
        const foundIndustries = new Set(); // Use Set to avoid duplicates
        
        for (const keyword of parsedFilters._industryKeywords) {
          try {
            console.log(`🔍 Validating industry keyword: "${keyword}"`);
            
            const response = await axios.get(
              "https://api.crustdata.com/screener/linkedin_filter/autocomplete",
              {
                params: {
                  filter_type: "industry",
                  query: keyword,
                  count: 15, // Increased to get more results
                },
                headers: {
                  Authorization: `Token ${config.crustdataApiKey}`,
                  "Content-Type": "application/json",
                },
                timeout: 10000,
              }
            );

            console.log(`API response for "${keyword}":`, response.data);

            if (response.data && response.data.results && response.data.results.length > 0) {
              // Use all API results without hardcoded filtering
              const relevantIndustries = response.data.results;
              
              console.log(`🎯 Found ${relevantIndustries.length} industries for "${keyword}":`, relevantIndustries);
              
              // Add all industries to the set
              relevantIndustries.forEach(industry => foundIndustries.add(industry));
              
            } else {
              console.log(`❌ No API results found for industry keyword: "${keyword}"`);
            }
          } catch (error) {
            console.error(`❌ Error validating industry keyword "${keyword}":`, error.message);
          }
        }
        
        // Convert Set to Array and add to filters
        if (foundIndustries.size > 0) {
          const industryArray = Array.from(foundIndustries);
          console.log(`✅ Final industries found:`, industryArray);
          
          // Add to both legacy and new fields
          if (!parsedFilters.INDUSTRY) parsedFilters.INDUSTRY = [];
          if (!parsedFilters.current_employers_company_industries) parsedFilters.current_employers_company_industries = [];
          
          parsedFilters.INDUSTRY.push(...industryArray);
          parsedFilters.current_employers_company_industries.push(...industryArray);
        } else if (parsedFilters._industryKeywords && parsedFilters._industryKeywords.length > 0) {
          // No fallback - let the API handle all industry validation
          console.log("⚠️ No API results found for industry keywords:", parsedFilters._industryKeywords);
          console.log("No fallback industries added - relying on API validation only");
        }
      }

      // Validate region keywords with API
      if (parsedFilters._regionKeywords && parsedFilters._regionKeywords.length > 0) {
        console.log("Validating region keywords with API:", parsedFilters._regionKeywords);
        
        for (const keyword of parsedFilters._regionKeywords) {
          try {
            console.log(`🔍 Validating region keyword: "${keyword}"`);
            
            const response = await axios.get(
              "https://api.crustdata.com/screener/linkedin_filter/autocomplete",
              {
                params: {
                  filter_type: "region",
                  query: keyword,
                  count: 10,
                },
                headers: {
                  Authorization: `Token ${config.crustdataApiKey}`,
                  "Content-Type": "application/json",
                },
                timeout: 10000,
              }
            );

            console.log(`API response for region "${keyword}":`, response.data);

            if (response.data && response.data.results && response.data.results.length > 0) {
              // Look for exact match first, then best match
              let bestMatch = response.data.results[0];
              
              // Try to find exact match (case insensitive)
              const exactMatch = response.data.results.find(result => 
                result.toLowerCase() === keyword.toLowerCase()
              );
              
              if (exactMatch) {
                bestMatch = exactMatch;
                console.log(`🎯 Found exact region match: "${exactMatch}"`);
              } else {
                // Look for partial match
                const partialMatch = response.data.results.find(result => 
                  result.toLowerCase().includes(keyword.toLowerCase()) || 
                  keyword.toLowerCase().includes(result.toLowerCase())
                );
                
                if (partialMatch) {
                  bestMatch = partialMatch;
                  console.log(`🎯 Found partial region match: "${partialMatch}"`);
                }
              }
              
              console.log(`✅ API validated region: "${keyword}" → "${bestMatch}"`);
              
              // Add to both legacy and new fields
              if (!parsedFilters.REGION) parsedFilters.REGION = [];
              if (!parsedFilters.region) parsedFilters.region = [];
              
              parsedFilters.REGION.push(bestMatch);
              parsedFilters.region.push(bestMatch);
              break; // Use first good match
            } else {
              console.log(`❌ No API results found for region keyword: "${keyword}"`);
            }
          } catch (error) {
            console.error(`❌ Error validating region keyword "${keyword}":`, error.message);
          }
        }
        
        // Fallback: If no region found but we have region keywords, use the keyword directly
        if ((!parsedFilters.REGION || parsedFilters.REGION.length === 0) && 
            parsedFilters._regionKeywords && parsedFilters._regionKeywords.length > 0) {
          console.log("⚠️ No API region results found, using keyword directly as fallback");
          
          if (!parsedFilters.REGION) parsedFilters.REGION = [];
          if (!parsedFilters.region) parsedFilters.region = [];
          
          // Use the first region keyword as fallback
          const fallbackRegion = parsedFilters._regionKeywords[0];
          parsedFilters.REGION.push(fallbackRegion);
          parsedFilters.region.push(fallbackRegion);
          
          console.log(`🔄 Added fallback region: "${fallbackRegion}"`);
        }
      }
    } catch (error) {
      console.error("Error in API validation:", error);
      console.log("No fallback industries added - relying on API validation only");
    }

    console.log("🔍 AFTER API VALIDATION - Final filters:");
    console.log("INDUSTRY:", parsedFilters.INDUSTRY);
    console.log("REGION:", parsedFilters.REGION);
    console.log("current_employers_company_industries:", parsedFilters.current_employers_company_industries);
    console.log("region:", parsedFilters.region);

    // Match industries with API validation
    const matchedIndustries = [];
    if (parsedFilters.INDUSTRY && Array.isArray(parsedFilters.INDUSTRY)) {
      for (const industry of parsedFilters.INDUSTRY) {
        try {
          // Handle special case for "tech startup" and similar combinations
          if (industry.toLowerCase().includes("startup") || 
              industry.toLowerCase().includes("tech") || 
              industry.toLowerCase().includes("software")) {
            // Check if it's likely a company type rather than name
            if (industry.toLowerCase().includes("startup")) {
              // Add to tags rather than industry
              if (!parsedFilters.TAGS) {
                parsedFilters.TAGS = [];
              }
              parsedFilters.TAGS.push("startup");
            }
            
            // Add appropriate industry based on keywords
            if (industry.toLowerCase().includes("tech") || 
                industry.toLowerCase().includes("technology")) {
              matchedIndustries.push("Technology");
            } else if (industry.toLowerCase().includes("software")) {
              matchedIndustries.push("Software Development");
            }
            continue;
          }
          
          // Call the autocomplete API to validate industry
          const response = await axios.get(
            `https://api.crustdata.com/screener/linkedin_filter/autocomplete`,
            {
              headers: {
                Authorization: `Bearer ${config.crustdataApiKey}`,
              },
              params: {
                filter_type: "industry",
                query: industry,
                count: 10,
              },
            }
          );

          if (
            response.data &&
            response.data.results &&
            response.data.results.length > 0
          ) {
            // Use the first result as the matched industry
            const matchedIndustry = response.data.results[0];
            matchedIndustries.push(matchedIndustry);
            console.log(
              `API matched industry: "${industry}" → "${matchedIndustry}"`
            );
          } else {
            console.log(`No API match found for industry: "${industry}"`);
          }
        } catch (error) {
          console.error(
            `Error validating industry "${industry}":`,
            error.message
          );
          // Fallback to the original industry name
          matchedIndustries.push(industry);
        }
      }
    }

    // Match regions with API validation
    const matchedRegions = [];
    const regionIds = [];
    if (parsedFilters.REGION && Array.isArray(parsedFilters.REGION)) {
      for (const region of parsedFilters.REGION) {
        try {
          // Enhanced handling for common locations
          const regionLower = region.toLowerCase();
          const directLocationMatches = {
            'san francisco': 'San Francisco Bay Area',
            'sf': 'San Francisco Bay Area',
            'san fran': 'San Francisco Bay Area',
            'silicon valley': 'San Francisco Bay Area',
            'new york': 'New York City Metropolitan Area',
            'nyc': 'New York City Metropolitan Area',
            'seattle': 'Seattle Metropolitan Area',
            'los angeles': 'Los Angeles Metropolitan Area',
            'la': 'Los Angeles Metropolitan Area',
            'chicago': 'Chicago Metropolitan Area',
            'austin': 'Austin Metropolitan Area',
            'boston': 'Boston Metropolitan Area',
            'denver': 'Denver Metropolitan Area'
          };
          
          // Check for direct location matches first
          let matchFound = false;
          for (const [key, value] of Object.entries(directLocationMatches)) {
            if (regionLower.includes(key)) {
              matchedRegions.push(value);
              console.log(`Direct region match: "${region}" → "${value}"`);
              matchFound = true;
              break;
            }
          }
          
          if (matchFound) continue;
          
          // Call the autocomplete API to validate region
          const response = await axios.get(
            `https://api.crustdata.com/screener/linkedin_filter/autocomplete`,
            {
              headers: {
                Authorization: `Bearer ${config.crustdataApiKey}`,
              },
              params: {
                filter_type: "region",
                query: region,
                count: 10,
              },
            }
          );

          if (
            response.data &&
            response.data.results &&
            response.data.results.length > 0
          ) {
            // Use the first result as the matched region
            const matchedRegion = response.data.results[0];
            matchedRegions.push(matchedRegion);
            // Note: API might not return region IDs, so we'll use the region name
            console.log(`API matched region: "${region}" → "${matchedRegion}"`);
          } else {
            console.log(`No API match found for region: "${region}"`);
            // Add the original region as fallback
            matchedRegions.push(region);
          }
        } catch (error) {
          console.error(`Error validating region "${region}":`, error.message);
          // Fallback to the original region name
          matchedRegions.push(region);
        }
      }
    }

    // Extract revenue range from query text
    const extractRevenueRange = (query) => {
      // Regular expressions to match different formats of revenue ranges
      // Example: "$1M to $10M" or "1M-10M" or "revenue $1M to $10M" etc.
      const revenuePattern = /(?:revenue|worth)?\s*\$?(\d+(?:\.\d+)?)\s*(?:k|m|b|million|billion|m\b|b\b)(?:\s*(?:to|-)\s*\$?(\d+(?:\.\d+)?)\s*(?:k|m|b|million|billion|m\b|b\b))?/i;
      
      const match = query.match(revenuePattern);
      if (!match) return null;
      
      // Extract the min and max values
      const minStr = match[1];
      const maxStr = match[2];
      
      if (!minStr) return null;
      
      // Determine multiplier based on the unit
      const getMultiplier = (str) => {
        if (!str) return 1;
        const lowerStr = str.toLowerCase();
        if (lowerStr.includes('b') || lowerStr.includes('billion')) return 1000;
        if (lowerStr.includes('m') || lowerStr.includes('million')) return 1;
        if (lowerStr.includes('k')) return 0.001;
        return 1;
      };
      
      const minMultiplier = getMultiplier(match[0]);
      const maxMultiplier = maxStr ? getMultiplier(match[0]) : minMultiplier;
      
      // Convert to numbers
      const min = parseFloat(minStr) * minMultiplier;
      const max = maxStr ? parseFloat(maxStr) * maxMultiplier : min * 10; // Default max is 10x min if not specified
      
      return {
        min,
        max,
        sub_filter: "USD"
      };
    };

    // Helper function to clean company names (remove domains)
    const cleanCompanyNames = (companies) => {
      if (!companies || !Array.isArray(companies)) return [];
      return companies.map((company) => {
        // Remove common domain extensions
        return company.replace(
          /\.(com|org|net|edu|gov|mil|int|io|ai|co|uk|de|fr|jp|cn|in|br|au|ca|mx|es|it|nl|se|no|dk|fi|pl|ru|kr|sg|hk|tw|th|vn|my|id|ph|tr|ae|sa|il|za|ng|ke|gh|ug|tz|mw|zm|bw|na|sz|ls|st|ao|mz|zw|bw|na|sz|ls|st|ao|mz|zw)$/i,
          ""
        );
      });
    };

    // Extract revenue information if available
    const queryLower = query.toLowerCase();
    let extractedRevenue = null;
    if (queryLower.includes('revenue') || queryLower.includes('$')) {
      extractedRevenue = extractRevenueRange(query);
      if (extractedRevenue) {
        console.log("Extracted revenue range:", extractedRevenue);
      }
    }

    // Create the filtered response - only fields used in sidebar
    const filteredResponse = {
      // Fields actually used in sidebar
      region: matchedRegions,
      skills: parsedFilters.skills || [],
      recently_changed_jobs: parsedFilters.recently_changed_jobs,
      years_of_experience: parsedFilters.years_of_experience || [],
      current_employers_name: cleanCompanyNames(parsedFilters.current_employers_name),
      current_employers_title: parsedFilters.current_employers_title || [],
      current_employers_company_industries: matchedIndustries,
      current_employers_seniority_level: parsedFilters.current_employers_seniority_level || [],
      
      // Company-specific fields
      COMPANY_HEADCOUNT: parsedFilters.COMPANY_HEADCOUNT || [],
      COMPANY_HEADCOUNT_GROWTH: parsedFilters.COMPANY_HEADCOUNT_GROWTH || null,
      ANNUAL_REVENUE: extractedRevenue || parsedFilters.ANNUAL_REVENUE || null,
      DEPARTMENT_HEADCOUNT: parsedFilters.DEPARTMENT_HEADCOUNT || null,
      DEPARTMENT_HEADCOUNT_GROWTH: parsedFilters.DEPARTMENT_HEADCOUNT_GROWTH || null,
      ACCOUNT_ACTIVITIES: parsedFilters.ACCOUNT_ACTIVITIES || [],
      JOB_OPPORTUNITIES: parsedFilters.JOB_OPPORTUNITIES || [],
      
      // Legacy fields for backward compatibility
      CURRENT_TITLE: parsedFilters.CURRENT_TITLE || [],
      CURRENT_COMPANY: cleanCompanyNames(parsedFilters.CURRENT_COMPANY),
      INDUSTRY: matchedIndustries,
      TAGS: parsedFilters.TAGS || [],
      REGION: matchedRegions,
      YEARS_OF_EXPERIENCE: parsedFilters.YEARS_OF_EXPERIENCE || [],
      SENIORITY_LEVEL: parsedFilters.SENIORITY_LEVEL || [],
      RECENTLY_CHANGED_JOBS: parsedFilters.RECENTLY_CHANGED_JOBS,
    };

    // Validation: Check for over-inferred filters
    const warnings = [];

    // Helper function to check if industry was mentioned (including synonyms)
    const checkIndustryMention = (industry, query) => {
      // Direct match
      if (query.includes(industry.toLowerCase().replace(/[^a-z]/g, " "))) {
        return true;
      }

      // Check for common synonyms
      const industrySynonyms = {
        "financial services": ["fintech", "banking", "finance", "financial"],
        "artificial intelligence": ["ai", "machine learning", "ml"],
        "software development": ["saas", "software", "tech", "technology"],
        healthcare: ["health", "medical", "pharma"],
        manufacturing: ["manufacturing", "industrial", "production"],
      };

      const industryLower = industry.toLowerCase();
      const synonyms = industrySynonyms[industryLower] || [];

      return synonyms.some((synonym) => query.includes(synonym));
    };

    // Check if industry was inferred without explicit mention
    if (filteredResponse.INDUSTRY.length > 0) {
      const hasExplicitIndustry = filteredResponse.INDUSTRY.some((industry) =>
        checkIndustryMention(industry, queryLower)
      );
      if (!hasExplicitIndustry) {
        console.warn(
          "Industry was inferred but not explicitly mentioned:",
          filteredResponse.INDUSTRY
        );
        warnings.push("Industry was inferred but not explicitly mentioned");
      }
    }

    // Check if region was inferred without explicit mention
    if (filteredResponse.REGION.length > 0) {
      const hasExplicitRegion = filteredResponse.REGION.some((region) =>
        queryLower.includes(region.toLowerCase().replace(/[^a-z]/g, " "))
      );
      if (!hasExplicitRegion) {
        console.warn(
          "Region was inferred but not explicitly mentioned:",
          filteredResponse.REGION
        );
        warnings.push("Region was inferred but not explicitly mentioned");
      }
    }

    // Check if company headcount was inferred without explicit mention
    if (filteredResponse.COMPANY_HEADCOUNT.length > 0) {
      const hasExplicitHeadcount = filteredResponse.COMPANY_HEADCOUNT.some(
        (headcount) => queryLower.includes(headcount.toLowerCase())
      );
      if (!hasExplicitHeadcount) {
        console.warn(
          "Company headcount was inferred but not explicitly mentioned:",
          filteredResponse.COMPANY_HEADCOUNT
        );
        warnings.push(
          "Company headcount was inferred but not explicitly mentioned"
        );
      }
    }

    // Log warnings if any
    if (warnings.length > 0) {
      console.warn("Query parsing warnings:", warnings);
      console.warn("Original query:", query);
    }

    console.log(
      "Parsed filters from AI:",
      JSON.stringify(parsedFilters, null, 2)
    );
    console.log(
      "Filtered response:",
      JSON.stringify(filteredResponse, null, 2)
    );

    // Add context-aware warning for company searches
    const hasSpecificCompany = filteredResponse.current_employers_name && filteredResponse.current_employers_name.length > 0;
    const hasJobTitle = filteredResponse.current_employers_title && filteredResponse.current_employers_title.length > 0;
    
    if (hasSpecificCompany && hasJobTitle) {
      // This is a people search, but being used in company tab
      console.log("WARNING: Query contains specific company + job title - this should be a people search");
      filteredResponse.warning = "This query contains a specific company and job title. For better results, try searching in the People tab instead.";
    } else if (hasSpecificCompany && !hasJobTitle) {
      // This is a company-specific search
      console.log("WARNING: Query contains specific company name - company search will show all companies in the region/industry");
      filteredResponse.warning = "Company search doesn't filter by specific company names. Showing all companies in the same region/industry instead.";
    }

    // Return the structured filters with matched values
    return res.json(filteredResponse);
  } catch (error) {
    console.error("Error parsing query:", error);

    // Check if it's an OpenAI API error
    if (error.response && error.response.data) {
      return res.status(error.response.status).json({
        error: "Error from OpenAI API",
        details: error.response.data,
      });
    }

    return res.status(500).json({ error: "Server error parsing query" });
  }
});





module.exports = router;

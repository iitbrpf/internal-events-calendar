-- ============================================================================
-- Seed ASPIRE Team Directory (9 Job Domains, 31 Members)
-- Adds everyone to public.job_domains & public.domain_members ONLY.
-- Does NOT create login accounts or grant any application/admin permissions.
-- Safe to re-run (idempotent via ON CONFLICT).
-- ============================================================================

-- 1. Seed Job Domains / Departments
INSERT INTO public.job_domains (name, description)
VALUES
  ('Leadership', 'Board of Directors & Executive Leadership'),
  ('Human Resources & Administration', 'Human Resources & Administration'),
  ('Research Alliances', 'Research Alliances & Thematic Experts'),
  ('Marketing & Communications', 'Marketing, Communications & Web'),
  ('Finance & Accounts', 'Finance & Accounts'),
  ('Operations', 'Operations Management'),
  ('Infrastructure', 'Infrastructure & Safety'),
  ('Information Technology', 'Information Technology & Software'),
  ('Legal', 'Legal & Compliance')
ON CONFLICT (name) DO NOTHING;

-- 2. Seed all 31 ASPIRE Team Members (first_name@iitbresearchpark.com)
WITH members_data (domain_name, full_name, email, designation) AS (
  VALUES
    -- Leadership
    ('Leadership', 'Prof. Vikram Vishal', 'vikram@iitbresearchpark.com', 'Professor-in-Charge'),
    ('Leadership', 'Dr. Rajappa Tadepalli', 'rajappa@iitbresearchpark.com', 'Chief Executive Officer'),

    -- Human Resources & Administration
    ('Human Resources & Administration', 'Ms. Anju Treesa Mathew', 'anju@iitbresearchpark.com', 'Head'),
    ('Human Resources & Administration', 'Mr. Rahul Gaikwad', 'rahul@iitbresearchpark.com', 'Assistant Manager'),
    ('Human Resources & Administration', 'Ms. Srushti Shamesh Lotlikar', 'srushti@iitbresearchpark.com', 'Senior Associate'),
    ('Human Resources & Administration', 'Mr. Ravi Saha', 'ravi@iitbresearchpark.com', 'Executive Assistant'),

    -- Research Alliances
    ('Research Alliances', 'Dr. Ashish N Vora', 'ashish@iitbresearchpark.com', 'Head'),
    ('Research Alliances', 'Dr. Sneha Ranade', 'sneha@iitbresearchpark.com', 'Senior Manager'),
    ('Research Alliances', 'Dr. Shatarupa Sinha', 'shatarupa@iitbresearchpark.com', 'Manager'),
    ('Research Alliances', 'Dr. Padmini Sahoo', 'padmini@iitbresearchpark.com', 'Thematic Expert'),
    ('Research Alliances', 'Mr. Shriyash Surendra Puranik', 'shriyash@iitbresearchpark.com', 'Mobility Thematic Expert'),
    ('Research Alliances', 'Mr. Gaurav Shetty', 'gaurav@iitbresearchpark.com', 'Associate'),
    ('Research Alliances', 'Mr. Vansh Dhar', 'vansh@iitbresearchpark.com', 'Thematic Expert'),

    -- Marketing & Communications
    ('Marketing & Communications', 'Ms. Deepabali Dasgupta', 'deepabali@iitbresearchpark.com', 'Manager'),
    ('Marketing & Communications', 'Ms. Urvi Khadaria', 'urvi@iitbresearchpark.com', 'Associate'),
    ('Marketing & Communications', 'Mr. Mayank Pandey', 'mayank@iitbresearchpark.com', 'Web Developer'),
    ('Marketing & Communications', 'Ms. Roshni Sunil Alva', 'roshni@iitbresearchpark.com', 'Digital Communications and Content Intern'),

    -- Finance & Accounts
    ('Finance & Accounts', 'Ms. Renu Gandhi', 'renu@iitbresearchpark.com', 'Senior Manager'),
    ('Finance & Accounts', 'Mr. Amar Rajbhar', 'amar@iitbresearchpark.com', 'Assistant Manager'),
    ('Finance & Accounts', 'Mr. Kalpesh Haresh Ganekar', 'kalpesh@iitbresearchpark.com', 'Assistant Manager'),
    ('Finance & Accounts', 'Mr. Satyawan Morajkar', 'satyawan@iitbresearchpark.com', 'Associate'),

    -- Operations
    ('Operations', 'Mr. Rakesh Kumar', 'rakesh@iitbresearchpark.com', 'Head'),

    -- Infrastructure
    ('Infrastructure', 'Mr. Shahid Khan', 'shahid@iitbresearchpark.com', 'Senior Manager'),
    ('Infrastructure', 'Ms. Sheetal Thakur', 'sheetal@iitbresearchpark.com', 'Manager'),
    ('Infrastructure', 'Mr. Manoj Mahadev Sawant', 'manoj@iitbresearchpark.com', 'Safety Officer'),

    -- Information Technology
    ('Information Technology', 'Ms. Nidhi Goel', 'nidhi@iitbresearchpark.com', 'Manager'),
    ('Information Technology', 'Mr. Mohit Nitin Diskalkar', 'mohit@iitbresearchpark.com', 'Network Engineer'),
    ('Information Technology', 'Mr. Mahesh Narayanankutty Nair', 'mahesh@iitbresearchpark.com', 'Software Engineer'),
    ('Information Technology', 'Prachi Tukaram Agonde', 'prachi@iitbresearchpark.com', 'IT Support Intern'),
    ('Information Technology', 'Isha Parte', 'isha@iitbresearchpark.com', 'Software Engineer Intern'),

    -- Legal
    ('Legal', 'Ms. Faiza Pirani', 'faiza@iitbresearchpark.com', 'Senior Associate')
)
INSERT INTO public.domain_members (domain_id, full_name, email, designation)
SELECT jd.id, m.full_name, m.email, m.designation
FROM members_data m
JOIN public.job_domains jd ON jd.name = m.domain_name
ON CONFLICT (domain_id, email) DO UPDATE
SET full_name   = EXCLUDED.full_name,
    designation = EXCLUDED.designation;

-- Verification summary
SELECT jd.name AS department, COUNT(dm.id) AS member_count
FROM public.job_domains jd
LEFT JOIN public.domain_members dm ON dm.domain_id = jd.id
GROUP BY jd.name
ORDER BY jd.name;

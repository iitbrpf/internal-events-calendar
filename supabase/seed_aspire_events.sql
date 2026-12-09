-- ============================================================================
-- Seed ASPIRE Events (42 unique events merged from upcoming, calendarOnly, past & archives)
-- Idempotent: uses ON CONFLICT (external_id) DO UPDATE so re-running never duplicates rows.
-- Run in Supabase Dashboard -> SQL Editor.
-- ============================================================================

INSERT INTO public.events (
  external_id,
  title,
  description,
  start_date,
  end_date,
  location,
  organizer,
  category,
  banner_url,
  registration_url,
  event_page_url,
  status,
  published_at,
  created_by
)
VALUES
  (
    'aspire-sports-day-2026',
    'ASPIRE Sports Day 2026',
    'We are pleased to invite you to be part of ASPIRE Sports Day 2026, on Friday, 11 December 2026, from 9:30 AM to 6:00 PM. The event aims to bring together all the participants for a day of sports, friendly competition, wellness and meaningful connections.',
    '2026-12-11 09:30:00+05:30'::timestamptz,
    '2026-12-11 18:00:00+05:30'::timestamptz,
    'IIT Bombay Campus',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/IMG_7886.webp',
    'https://forms.gle/fPFmvmzk8wXGLcMW6',
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'faculty-elevator-pitch-2026',
    'Faculty Elevator Pitch',
    'We look forward to welcoming you to the Elevator Pitch on 10th December 2026 at ASPIRE – IIT Bombay Research Park Foundation.

The event is intended to provide a platform for faculty members to showcase their research and technologies to industry representatives, encouraging meaningful interactions and exploring opportunities for potential industry collaborations.

Event Details:

Date: 10 December 2026
Venue: 9th Floor, Breakout Room (Chandrayaan), ASPIRE – IIT Bombay Research Park Foundation

For any assistance or queries, feel free to reach out to gaurav@iitbresearchpark.com or write to us at marcom.team@iitbresearchpark.com.',
    '2026-12-10 09:00:00+05:30'::timestamptz,
    '2026-12-10 17:00:00+05:30'::timestamptz,
    '9th Floor, Breakout Room (Chandrayaan), ASPIRE – IIT Bombay Research Park Foundation',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'SEMINAR',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/elevator-pitch-2026.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'srtmi-rd-connect-i3-2026',
    'SRTMI R&D Connect: I3 (Idea, Innovation & Industry)',
    'The event will bring together representatives from the steel industry, researchers, and academic institutions to discuss developments and opportunities in the steel sector. It will provide a platform for a focused interaction on emerging technologies, research priorities, and opportunities for collaborative work.',
    '2026-12-11 09:00:00+05:30'::timestamptz,
    '2026-12-11 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'Steel Research & Technology Mission of India (SRTMI) in collaboration with IIT Bombay',
    'EVENT',
    NULL,
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'atomic-layer-deposition-workshop-2026',
    'International Workshop on Atomic Layer Deposition',
    'Join global researchers, scientists and innovators for a three-day scientific exchange.',
    '2026-12-13 09:00:00+05:30'::timestamptz,
    '2026-12-15 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'WORKSHOP',
    NULL,
    NULL,
    'https://www.ee.iitb.ac.in/aldm2m/',
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'med-tric-health-impact-forum-2026',
    'MED-TRIC (Medical Technology and Research Innovation Centre)',
    'The Maharashtra Health Impact Forum is a healthcare-focused conference hosted by MED-TRIC, IIT Bombay, in collaboration with IKure Techsoft Pvt. Ltd. The event will bring together stakeholders to explore healthcare innovations and their potential impact.',
    '2026-11-13 09:00:00+05:30'::timestamptz,
    '2026-11-13 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    NULL,
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'national-meeting-sodium-ion-batteries-2026',
    'National Meeting on Sodium(-ion) Batteries',
    NULL,
    '2026-11-22 09:00:00+05:30'::timestamptz,
    '2026-11-22 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    NULL,
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'indian-lean-construction-conference-2026',
    'Indian Lean Construction Conference - November 2026',
    'The Indian Lean Construction Conference is a four-day conference organised by the Department of Civil Engineering, IIT Bombay.',
    '2026-11-25 09:00:00+05:30'::timestamptz,
    '2026-11-28 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'CONFERENCE',
    NULL,
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'scpp-ioe-workshop-2026',
    'SCPP-IoE Workshop',
    'Building Trust in AI: Formal Reasoning for Reinforcement Learning, MDPs, and Probabilistic Models',
    '2026-12-16 09:00:00+05:30'::timestamptz,
    '2026-12-16 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'WORKSHOP',
    NULL,
    NULL,
    'https://formarl.github.io/#registration',
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'techconnect-2026',
    'TechConnect 2026',
    'TechConnect at IIT Bombay is the ultimate platform where innovation meets opportunity. Dive into cutting-edge workshops, exciting competitions, and networking with industry leaders and startups.',
    '2026-12-16 09:00:00+05:30'::timestamptz,
    '2026-12-18 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    NULL,
    NULL,
    'https://rnd.iitb.ac.in/techconnect/en/',
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'techfest-2026',
    'TechFest 2026',
    NULL,
    '2026-12-16 09:00:00+05:30'::timestamptz,
    '2026-12-18 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'CONFERENCE',
    NULL,
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'cdcp-india-event-2026',
    'CDCP India Event',
    'CDCPIndia – Confederation of Digital Construction Practitioners, together with buildingSMART India, is delighted to unveil the agenda for Digital Built India (DBI) 2026 – the 3rd National Summit on India’s Digital Built Environment.',
    '2026-12-18 09:00:00+05:30'::timestamptz,
    '2026-12-18 17:00:00+05:30'::timestamptz,
    'ASPIRE IITBRPF',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    NULL,
    NULL,
    'https://www.linkedin.com/posts/cdcpbsi_dbimumbai2026-digitalbuiltindia-cdcpindia-activity-7516071344766083072-tqt6?utm_source=li_share&utm_content=feedcontent&utm_medium=g_dt_web&utm_campaign=copy',
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'iitb-finedge-2026',
    'IITB FinEdge 2026',
    'IIT Bombay FinEdge 2026 brought together 350+ attendees and representatives from 70+ industry organisations at ASPIRE – IIT Bombay Research Park Foundation on 20 November 2026. The platform connected leaders from banking, insurance, capital markets, technology, academia and the startup ecosystem to explore how emerging technologies are reshaping financial services.

With a focus on enterprise AI, digital trust, cybersecurity and financial infrastructure, FinEdge 2026 placed industry challenges and academic research at the centre of conversations around the future of finance.

Who It Brought Together
From senior leaders across financial institutions and technology companies to IIT Bombay faculty, researchers, entrepreneurs and investors, FinEdge brought together diverse perspectives shaping the financial technology landscape. The participation created an interface between industry priorities, academic expertise and emerging innovations.

Key Highlights
The programme explored the growing role of AI in financial services through industry and academic keynotes, alongside expert discussions on responsible AI adoption in banking and finance, digital trust and financial infrastructure. Industry–academia co-pitches connected real-world business challenges with potential research and pilot opportunities at IIT Bombay, while the FinEdge Pitch Arena brought emerging FinTech innovations into conversation with industry leaders and investors.

Outcomes & Impact
With participation from 70+ industry organisations, FinEdge 2026 strengthened industry awareness of IIT Bombay’s research capabilities and opened avenues for potential collaborative research, technology validation and pilot projects. The platform also fostered connections between financial institutions, startups, investors and researchers, reinforcing the importance of sustained engagement between industry and academia.

FinEdge 2026 continues to position ASPIRE as a bridge between IIT Bombay’s research ecosystem and industry, bringing ideas, expertise and opportunities together to advance financial innovation.',
    '2026-11-20 09:00:00+05:30'::timestamptz,
    '2026-11-20 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park Foundation',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Finedge%202026-thumbnail.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'global-fintech-fest-2026',
    'Global Fintech Fest 2026',
    'ASPIRE IIT Bombay Research Park Foundation participated in Global Fintech Fest (GFF) 2026, held from 9–11 September 2026 at Jio World Centre and Trident BKC, Mumbai, as part of IIT Bombay’s coordinated presence at the event.

With the theme “Potential to Impact: Agentic AI | Tokenisation | Quantum: Trusted, Connected, Global Systems for Inclusive Finance,” GFF 2026 brought together leaders from fintech, finance, technology, research, industry and regulation. ASPIRE’s presence provided a platform to connect industry stakeholders with IIT Bombay’s research and innovation ecosystem and explore opportunities for collaboration.

The conversations at GFF 2026 opened pathways for potential engagement across research and technology. Recorded interests included data encryption, data protection, data security, cryptology and blockchain; LLM and fintech mentorship; engineering tools for the fintech domain and faculty collaboration; research projects; fintech platforms; and corporate training programmes.

A key highlight was Dr. Rajappa Tadepalli’s participation in the panel “Shaping the Next Wave: How Industry, Research and Regulation Are Evolving Together” on 11 September. The discussion explored the role of stronger industry–academia–government linkages in advancing research from invention and patents towards commercial application.

Key Highlights

• 3-day participation at GFF 2026
• 101 visitor records
• 17 ASPIRE-relevant contacts
• Engagement across fintech, AI, data security, blockchain and research
• Dr. Rajappa Tadepalli represented ASPIRE on a high-level industry–research–regulation panel

Outcomes & Impact

GFF 2026 expanded ASPIRE’s pipeline of potential industry and research engagements, creating opportunities for further discussions around membership, sponsored research, consultancy and technical-centre engagement.

The participation also builds on ASPIRE’s GFF 2025–FinEdge 2025 engagement, which saw 5 companies participate actively, 3 companies become members, 3 active projects emerge and 1 discussion enter a formative phase.

Through GFF 2026, ASPIRE continued to strengthen connections between industry needs, IIT Bombay’s research capabilities and pathways to technology translation.',
    '2026-09-09 09:00:00+05:30'::timestamptz,
    '2026-09-11 17:00:00+05:30'::timestamptz,
    'Jio World Centre and Trident BKC, Mumbai',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/gff-2026.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'mems-2026',
    'MEMS x ASPIRE Industry-Academia Meet 2026',
    'The MEMS–ASPIRE Industry–Academia Meet 2026, organised jointly by the Department of Metallurgical Engineering and Materials Science (MEMS), IIT Bombay and ASPIRE – IIT Bombay Research Park Foundation, brought together industry representatives, IIT Bombay faculty and graduate students to explore research and technology collaboration across Semiconductors, Manufacturing and Metals.

The one-day programme featured technical presentations from participating industries and faculty, a graduate student poster showcase, and faculty–industry interaction sessions. The event brought together 14 industry organisations and 129 participants, creating opportunities to connect industry requirements with relevant research capabilities at IIT Bombay.

Key Highlights

• Participation from organisations across semiconductors, advanced materials, manufacturing, automotive, aerospace and industrial technology.
• 8 industry presentations and 1 faculty presentation showcasing technology needs and research capabilities.
• Graduate student poster showcase enabling direct interaction between industry representatives and emerging research talent.
• Faculty–industry discussions focused on translating technical requirements into potential research and technology engagements.
• Initial collaboration opportunities identified with LinePro, Saint-Gobain, Oerlikon and Orange Koi, with targeted follow-up discussions planned.

Outcomes & Impact

The meet strengthened the connection between industry challenges and IIT Bombay’s research ecosystem, while creating a pipeline for deeper technical discussions, sponsored research, consultancy and technology development.

For ASPIRE, the engagement reinforced its role in facilitating industry–academia connections and moving conversations towards focused technical meetings, defined problem statements and potential collaborative R&D opportunities.

The next phase will focus on targeted follow-ups with participating organisations, tracking high-potential opportunities and exploring pathways towards technology validation, pilot development and technology transfer.',
    '2026-09-05 09:00:00+05:30'::timestamptz,
    '2026-09-05 17:00:00+05:30'::timestamptz,
    NULL,
    'Aspire & MEMS, IIT Bombay',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/mems-2026.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'digital-transformation-and-ai-in-cybersecurity',
    'Digital Transformation and AI in Cybersecurity',
    'We are pleased to invite you to a focused industry working session on “Digital Transformation and AI in Cybersecurity”, organised by ASPIRE IIT Bombay Research Park Foundation for the Industry Leadership team by BharatGen.

The session will bring together BharatGen leadership, ASPIRE member companies, industry leaders, IIT Bombay faculty, and ecosystem stakeholders to explore sovereign AI strategy, digital transformation, AI security, governance, and opportunities for industry collaboration.

Participants will gain insights into BharatGen’s journey, products delivered and work in progress, engage with experts on AI security, cyber resilience and governance, and participate in an interactive discussion to identify industry needs, collaboration priorities, constraints, and opportunities for the next phase of BharatGen engagement.

The session will be held on 2nd September 2026, from 9:00 AM to 1:15 PM, at the Auditorium, 9th Floor, ASPIRE, IIT Bombay Research Park Foundation.',
    '2026-09-02 09:00:00+05:30'::timestamptz,
    '2026-09-02 13:15:00+05:30'::timestamptz,
    'Auditorium, 9th Floor, ASPIRE, IIT Bombay Research Park Foundation',
    'Aspire & BharatGen',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/others/Bharat%20Gen%20AI%20event.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'members-day-2026',
    'Members’ Day 2026 Celebrating 10 Years of Industry–Academia Collaboration',
    'Members'' Day 2026, hosted by ASPIRE IIT Bombay Research Park Foundation, marked a defining milestone as the Research Park celebrated ten years of advancing industry–academia collaboration and innovation under the theme Shaping the Next Decade. Bringing together IIT Bombay leadership, faculty members, researchers, member companies, startups, policymakers, and innovation ecosystem partners, the event served as both a celebration of ASPIRE''s decade-long journey and a forward-looking platform to shape the future of collaborative research and technology translation.

The day commenced with an interactive Co-Creation Showcase, featuring collaborative innovations from Bhukhanwala Industries, CloudMojo, MNST, NeoDocs, and Rishabh, alongside IIT Bombay faculty and researchers, demonstrating how industry partnerships are translating research into impactful solutions. This was followed by the Research to Real-World Impact session, where successful collaborations between IIT Bombay and organisations including Unilever, JSW Steel, Larsen & Toubro, ideaForge, and Deloitte highlighted the journey from academic research to real-world applications.

The programme featured addresses by Prof. Shireesh Kedare, Director, IIT Bombay; Dr. Niranjan Hiranandani; Prof. Milind Atrey; Prof. Ravi Gudi; Prof. Vikram Vishal; and Dr. Rajappa Tadepalli, culminating in the launch of ASPIRE''s newly redesigned website. A fireside conversation between Dr. Niranjan Hiranandani and Prof. Vikram Vishal reflected on the evolving role of research parks in strengthening industry–academia partnerships and accelerating innovation.

Participants also gained insights into emerging research capabilities through presentations by IIT Bombay''s strategic technology centres, while the Voices from Industry session featured perspectives from leaders at Accenture, Alkem Laboratories, and JSW Motors on the future of research partnerships, digital transformation, healthcare innovation, and advanced manufacturing. The discussions continued through two thought-provoking panel sessions - "From Proximity to Partnership - The Journey" and "Global Perspectives on Industry–Academia Partnerships" - bringing together distinguished speakers from IIT Bombay, Deloitte, the Consulate General of Canada, Neysa.ai, and the broader innovation ecosystem to explore collaborative models that can shape the next generation of research and technology development.

A key highlight of the celebration was the presentation of the ASPIRE Impact Honours 2026, recognising faculty champions, institutional partners, member organisations, and research collaborators whose contributions have strengthened ASPIRE''s ecosystem over the past decade. The event concluded with guided innovation tours of ASPIRE and select IIT Bombay research facilities, offering participants a first-hand experience of cutting-edge research infrastructure and translational technologies.

More than a celebration of ten years, Members'' Day 2026 reaffirmed ASPIRE''s role as a catalyst for innovation - connecting academia, industry, startups, and government to build partnerships that transform research into meaningful societal and industrial impact while laying the foundation for the next decade of collaborative growth.',
    '2026-07-03 09:00:00+05:30'::timestamptz,
    '2026-07-03 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park Foundation',
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/49202125-66e7-4216-8a82-dcc153fa2c6d.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'blood-donation-drive',
    'ASPIRE Hosts Its First Blood Donation Drive',
    'ASPIRE – IITB Research Park Foundation successfully organised its first-ever Blood Donation Drive in collaboration with Sthaniya Lokadhikar Samiti, IIT Bombay, and with the support of the Blood Bank at KEM Hospital. The initiative brought together the ASPIRE and IIT Bombay community in a collective effort to contribute towards a meaningful social cause.

The drive witnessed enthusiastic participation from ASPIRE employees, member companies, IIT Bombay faculty, students, researchers, and campus residents, reflecting the strong culture of community engagement and social responsibility that defines the ASPIRE ecosystem. Following the mandatory health screening conducted by the medical team from KEM Hospital, numerous volunteers came forward to donate blood, making the initiative a resounding success.

More than just a health initiative, the drive served as a reminder of the power of collective action and the impact that small individual contributions can have in saving lives. The event also reinforced ASPIRE''s commitment to creating opportunities that extend beyond innovation and research by fostering a culture of service, compassion, and civic responsibility within the campus community.

ASPIRE extends its sincere appreciation to Sthaniya Lokadhikar Samiti, IIT Bombay, the dedicated team from KEM Hospital Blood Bank, all volunteers, member companies, faculty members, students, campus residents, and everyone involved in organising and supporting the initiative.',
    '2026-06-25 09:00:00+05:30'::timestamptz,
    '2026-06-25 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park Foundation',
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/b89f62c4-d31b-426e-ad9f-2d3c6f81af19.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'womens-day-2026',
    'Women at the Helm – Women’s Day Leadership Dialogue March 2026',
    'On the occasion of Women’s Day, ASPIRE – IIT Bombay Research Park Foundation hosted a leadership dialogue titled “Women at the Helm – Leadership in Action: Women Shaping Research, Industry & Institutional Strategy.”

The session brought together leaders from academia, venture capital, industry, and institutional governance to reflect on leadership within complex research and innovation ecosystems.

Moderated by Dr. Aishwarya Ramachandran, a researcher working at the intersection of technology, policy, and innovation ecosystems, the dialogue featured:

Speakers:
• Prof. Leena Vachhani – Associate Dean (R&D), IIT Bombay
• Ms. Vandana Rajadhyaksha – Co-founder, Colossa Ventures LLP
• Ms. Poyni Bhatt – Chairperson, SEDEMAC | Former CEO, SINE – IIT Bombay
• Ms. Juili Limaye – Fragrance Innovation Lead, Unilever South Asia
• Ms. Priyanka Jain Atal – Chief Legal Officer, IIT Bombay

The discussion explored the realities of decision-making within multi-stakeholder institutional environments, where leaders must balance research priorities, industry engagement, governance frameworks, and long-term organisational strategy.',
    '2026-03-30 09:00:00+05:30'::timestamptz,
    '2026-03-30 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park Foundation',
    'Aspire',
    'SEMINAR',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/f47969c5-d19b-478d-ba15-70123683ecc3.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'bharat-innovates-2026',
    'Bharat Innovates 2026 Pre-Summit at ASPIRE Sets Stage for India’s Deep-Tech Leap',
    'The Bharat Innovates 2026 Pre-Summit, hosted at ASPIRE IIT Bombay Research Park Foundation, marked a significant milestone in India’s deep-tech innovation journey.

The two-day national showcase brought together the country’s most promising startups, policymakers, and industry leaders, creating a dynamic platform where research met real-world application.

Inaugurated by Prof. Ajay Kumar Sood, the summit featured an esteemed gathering including Dr. Vineet Joshi, Prof. Abhay Karandikar, Dr. Radhakrishnan Koppillil, and Director of IIT Bombay, Prof. Shireesh Kedare. Out of over 3,000 applications, 137 startups were selected to present cutting-edge innovations across sectors such as semiconductors, space, climate, and MedTech.

The defining moment of the summit came with the visit of Dharmendra Pradhan, Hon’ble Minister of Education, whose interaction with ASPIRE leadership underscored the critical role of ecosystems like ASPIRE in accelerating the journey from lab to market.',
    '2026-03-22 09:00:00+05:30'::timestamptz,
    '2026-03-22 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park Foundation',
    'Aspire',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/6ad7e9cf-8f85-426b-b65d-95391b8071ff.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'chem-tech-2026',
    'ChemTECH World EXPO 2026',
    'ASPIRE IIT Bombay Research Park Foundation participated in the ChemTECH World EXPO 2026 as a strategic experiment.

Unlike an academic conference or start-up ecosystem, ChemTECH being largely an industrial manufacturing forum brought us into conversations with industry players, plant operators, technology providers, and engineering-led enterprises.

Our presence at such an event brought out questions such as:

• Specific Industry problem statements
• Product testing and validation at Indian Institute of Technology Bombay
• Models of collaboration that the Research Park enables',
    '2026-02-17 09:00:00+05:30'::timestamptz,
    '2026-02-17 17:00:00+05:30'::timestamptz,
    NULL,
    'Aspire',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/79846f49-aa43-4a63-a556-a3733f2cb884.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'ai-impact-summit-2026',
    'AI Impact Summit 2026',
    'ASPIRE – IIT Bombay Research Park Foundation participated as part of the broader IIT Bombay delegation at the AI Impact Summit 2026, held at Bharat Mandapam, New Delhi, from 16–21 February 2026. The summit brought together industry leaders, deep-tech startups, policymakers, and academic institutions to explore emerging opportunities in artificial intelligence, advanced computing, manufacturing, healthcare, mobility, energy, and infrastructure.

Key Highlights

• IIT Bombay’s multidisciplinary AI capabilities showcased on a national platform
• Industry-facing applications across manufacturing, mobility, climate, healthcare, fintech, and automotive sectors
• Live demonstrations and research-led engagements with startups, students, and industry stakeholders',
    '2026-02-19 09:00:00+05:30'::timestamptz,
    '2026-02-19 17:00:00+05:30'::timestamptz,
    'Bharat Mandapam, New Delhi',
    'Aspire',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/AI%20Impact%20Summit.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'indo-french-club-rd-event',
    'Indo-French Club R&D Event',
    'ASPIRE IIT Bombay Research Park Foundation, in collaboration with the French Consulate in India (Mumbai), hosted the Indo-French Club R&D Event 2025 — Exploring AI & Data Opportunities — at the IIT Bombay campus. The one-day programme brought together leaders from academia, industry, startups, and policy ecosystems from India and France to strengthen bilateral collaboration in artificial intelligence and data-driven innovation.',
    '2026-01-19 09:00:00+05:30'::timestamptz,
    '2026-01-19 17:00:00+05:30'::timestamptz,
    'IIT Bombay Campus',
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/indo-french-club-rd-event.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'iit-bombay-iitb-finedge',
    'IIT Bombay IITB FinEdge',
    'Showcasing IIT Bombay’s FinTech Research, Innovation & Industry Collaboration

IIT Bombay FinEdge 2025 marked a first-of-its-kind, institute-led initiative to spotlight IIT Bombay’s deep and diverse contributions to the FinTech ecosystem. Curated and hosted at ASPIRE – IIT Bombay Research Park, the event brought together industry leaders, academia, startups, investors, and students to explore future-forward ideas at the intersection of finance and technology.',
    '2025-12-20 09:00:00+05:30'::timestamptz,
    '2025-12-20 17:00:00+05:30'::timestamptz,
    'ASPIRE – IIT Bombay Research Park',
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/iitb-finedge-2025.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'global-fintech-fest-2025',
    'IIT Bombay at Global Fintech Fest 2025',
    'A Unified Showcase of Innovation, Research & Entrepreneurship

IIT Bombay participated in Global Fintech Fest 2025, with a dedicated pavilion that brought together eight of the institute’s leading research, innovation, and entrepreneurship entities. Over three days, the pavilion became a hub for conversations on technology, collaboration, and the future of financial innovation.',
    '2025-12-19 09:00:00+05:30'::timestamptz,
    '2025-12-19 17:00:00+05:30'::timestamptz,
    NULL,
    'Aspire',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/global-fintech-fest.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'jetro-career-fair',
    'JETRO CAREER FAIR',
    'ASPIRE IITB Research Park Foundation, in collaboration with JETRO (Japan External Trade Organisation) and the IIT Bombay Placement Cell, successfully hosted the second edition of the Joint Career Fair on 27th September 2025.

The fair brought together leading Japanese companies—including Sony, NTT Data Payment Services, NTT Data IPS, Idemitsu Lube, Mitsubishi Electric, and Camlin Kokuyo—providing more than 800 students the opportunity to engage in meaningful one-on-one interactions at dedicated company booths.',
    '2025-12-19 09:00:00+05:30'::timestamptz,
    '2025-12-19 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/jetro-career-fair.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'annual-csr-conclave',
    '4th Annual CSR Conclave at IIT Bombay',
    'ASPIRE IITB Research Park Foundation participated in the 4th Annual CSR Conclave at IIT Bombay, hosted by the Office of Dean ACR. The event brought together leaders from industry, academia, and the social impact ecosystem to discuss how technology and collaborative innovation can drive meaningful nation-building.',
    '2025-12-19 09:00:00+05:30'::timestamptz,
    '2025-12-19 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'Aspire',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Annual-CSR-Conclave_ASPIRE2025-2048x1366.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'members-day-2025-industry-academia-collaboration',
    'Members’ Day 2025 – Industry – Academia Collaboration',
    'ASPIRE had the pleasure of hosting Members’ Day — an occasion dedicated to fostering collaboration, expressing appreciation, and celebrating innovation across our vibrant community.',
    '2025-06-30 09:00:00+05:30'::timestamptz,
    '2025-06-30 17:00:00+05:30'::timestamptz,
    NULL,
    'Aspire',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/members-day-2025.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'university-of-chicago-iit-bombay-workshop',
    'University of Chicago – IIT Bombay Workshop on Quantum Technologies',
    'ASPIRE, the Research Park at IIT Bombay, is proud to support and participate in the First University of Chicago – IIT Bombay Workshop on Quantum Technologies, over 5th & 6th June in Delhi. It was co-curated by the University of Chicago – an anchor institution of the Chicago Quantum Exchange, and IIT Bombay – one of its international partners.',
    '2024-06-05 09:00:00+05:30'::timestamptz,
    '2024-06-06 17:00:00+05:30'::timestamptz,
    'Delhi',
    'ASPIRE – IIT Bombay',
    'WORKSHOP',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/University%20of%20Chicago.jpg',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'roadshow-japanese-industry-iitb',
    'Roadshow – The Japanese Industry and IIT Bombay 2024',
    'ASPIRE – IIT Bombay Research Park Foundation conducted a Roadshow in Japan to promote research partnerships between The Japanese Industry and IIT Bombay from 18th to 22nd March, 2024. During this, The ASPIRE team discussed numerous collaboration opportunities between industries and IIT Bombay in the domain of Electrification, Semiconductors, Aerospace, and AI/DX.',
    '2024-03-18 09:00:00+05:30'::timestamptz,
    '2024-03-22 17:00:00+05:30'::timestamptz,
    'Japan',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Roadshow%20%E2%80%93%20The%20Japanese%20Industry%20and%20IIT%20Bombay%202024.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'inauguration-of-aspire-iit-bombay-research-park-foundation-building',
    'Inauguration of ASPIRE – IIT Bombay Research Park Foundation building',
    'Hon’ble Prime Minister Shri Narendra Modi virtually inaugurated the Aspire – IIT Bombay Research Park Foundation Building on 20 February 2024. The Research Park is a G+14 floor building with 5 lakhs square feet of built-up space.',
    '2024-02-20 09:00:00+05:30'::timestamptz,
    '2024-02-20 17:00:00+05:30'::timestamptz,
    'IIT Bombay Campus',
    'ASPIRE – IIT Bombay Research Park Foundation',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/894153f5-40c0-4ed2-bf3c-2ef6379686b3.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'g20-summit',
    'G20 Summit',
    'Aspire welcomed delegates of the G20 RIIG Summit & Research Ministers’ Meeting hosted at IIT Bombay.',
    '2023-07-06 09:00:00+05:30'::timestamptz,
    '2023-07-06 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/G20%20Summit.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'indo-french-rd-seminar',
    'Indo – French R&D Seminar',
    'IIT Bombay Research Park Foundation-ASPIRE successfully conducted an ‘Indo-French R&D Seminar’ in collaboration with the Indo-French Chamber of Commerce & Industry (IFCCI) and The French Institute in India.',
    '2023-06-28 09:00:00+05:30'::timestamptz,
    '2023-06-28 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE, IFCCI & The French Institute in India',
    'SEMINAR',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Indo%20%E2%80%93%20French%20R%26D%20Seminar.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'clients-associates-day-2023',
    'Clients & Associates Day 2023',
    'IIT Bombay Research Park Foundation conducted their annual event – The Clients & Associates Day.',
    '2023-06-23 09:00:00+05:30'::timestamptz,
    '2023-06-23 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Clients-Associates-Day-2023.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'seminar-on-joint-collaboration-between-japanese-industry-and-iit-bombay',
    'Seminar on Joint Collaboration between Japanese Industry and IIT Bombay',
    'In collaboration with New Energy and Industrial Technology Development Organisation NEDO, IIT Bombay Research Park Foundation organised a ‘Seminar on collaboration between Japanese Industries and IIT Bombay’ on the 24th-25th of February 2023. A total of 112 people attended the two-day event spanning representatives of twenty-four Japanese companies, IIT Bombay dignitaries, faculty, and students.',
    '2023-02-24 09:00:00+05:30'::timestamptz,
    '2023-02-25 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE & NEDO',
    'SEMINAR',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Seminar%20on%20Joint%20Collaboration%20between%20Japanese%20Industry%20and%20IIT%20Bombay.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'conclave-on-sustainability-2022',
    'Conclave on Sustainability 2022',
    'The IIT Bombay Research Park organized a one-day ‘Conclave on Sustainability’ on November 30, 2022, to discuss and deliberate on vital environmental topics and the sustainable way forward. About 194 people congregated at IIT Bombay.',
    '2022-11-30 09:00:00+05:30'::timestamptz,
    '2022-11-30 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE',
    'CONFERENCE',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Conclave%20on%20Sustainability%202022.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'client-associate-day-2022',
    'Client & Associate Day 2022',
    'On 20th April 2022, IIT Bombay Research Park organised a ‘Client & Associate Day’ to meet their new and long-standing member companies. It was the first physical event post the lockdown, with 79 attendees from about thirty companies.',
    '2022-04-20 09:00:00+05:30'::timestamptz,
    '2022-04-20 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Client%20%26%20Associate%20Day%202022.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'womens-day-celebration-2022-aspire-to-inspire',
    'Women’s Day Celebration 2022 – ASPIRE to INSPIRE',
    'The IIT Bombay Research Park organised a virtual International Women’s Day celebration on 8th March 2022, featuring the panel discussion ‘She Talks – Breaking Barriers & Power Structures’ and live quiz ‘Witty One Wins’.',
    '2022-03-08 09:00:00+05:30'::timestamptz,
    '2022-03-08 17:00:00+05:30'::timestamptz,
    'Virtual',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Womens-Day-Celebration-2022-%E2%80%93-ASPIRE-to-INSPIRE-1024x1024.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'alumni-day-with-the-class-of-1996',
    'Alumni Day with the Class of 1996',
    'On 24th December 2021, the Class of 1996 came together at IIT Bombay to celebrate their Silver Jubilee Reunion and learn about the latest developments and collaboration opportunities at the Research Park.',
    '2021-12-24 09:00:00+05:30'::timestamptz,
    '2021-12-24 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Alumni%20Day%20with%20the%20Class%20of%201996.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'sustainability-by-sweden',
    'Sustainability by Sweden',
    'The Indian Institute of Technology Bombay signed an LoI with Business Sweden to foster smart energy collaborations towards becoming a climate-neutral country.',
    '2021-12-09 09:00:00+05:30'::timestamptz,
    '2021-12-09 17:00:00+05:30'::timestamptz,
    'IIT Bombay',
    'IIT Bombay & Business Sweden',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Sustainability%20by%20Sweden.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'introduction-of-tca2i-a-new-centre-at-iit-bombay',
    'Introduction of TCA2I – a new centre at IIT Bombay',
    'On 14th September 2021, IIT Bombay Research Park Foundation scheduled a virtual meeting between the Technocraft Center for Applied Artificial Intelligence (TCA2I) at IIT Bombay and Research Park Client & Associate members.',
    '2021-09-14 09:00:00+05:30'::timestamptz,
    '2021-09-14 17:00:00+05:30'::timestamptz,
    'Virtual',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Introduction%20of%20TCA2I%20%E2%80%93%20a%20new%20centre%20at%20IIT%20Bombay.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'celebrating-5-years-of-aspire',
    'Celebrating 5 years of ASPIRE',
    'On 28th June 2021, IIT Bombay Research Park Foundation celebrated the completion of 5 successful years since its inception in 2016, with 95 participants and a panel discussion on ‘Redefining Collaborations: The Role of Research Parks’.',
    '2021-06-28 09:00:00+05:30'::timestamptz,
    '2021-06-28 17:00:00+05:30'::timestamptz,
    'Virtual',
    'ASPIRE',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Celebrating%205%20years%20of%20ASPIRE.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  ),
  (
    'tech-meet_1-0',
    'Tech Meet_1.0',
    'On 8th May 2021, a virtual meeting between the Institute Technical Council and Research Park Clients was organized by IITB Research Park Foundation to explore student-industry collaborations.',
    '2021-05-08 09:00:00+05:30'::timestamptz,
    '2021-05-08 17:00:00+05:30'::timestamptz,
    'Virtual',
    'ASPIRE & Institute Technical Council',
    'EVENT',
    'https://marketingandbusinessdevelopment-iitbrp.s3.dualstack.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/events-page-media/Tech%20Meet_1.0.webp',
    NULL,
    NULL,
    'PUBLISHED',
    NOW(),
    (SELECT id FROM public.profiles WHERE role = 'SUPER_ADMIN' ORDER BY created_at ASC LIMIT 1)
  )
ON CONFLICT (external_id) DO UPDATE
SET title            = EXCLUDED.title,
    description      = EXCLUDED.description,
    start_date       = EXCLUDED.start_date,
    end_date         = EXCLUDED.end_date,
    location         = EXCLUDED.location,
    organizer        = EXCLUDED.organizer,
    category         = EXCLUDED.category,
    banner_url       = EXCLUDED.banner_url,
    registration_url = EXCLUDED.registration_url,
    event_page_url   = EXCLUDED.event_page_url,
    status           = 'PUBLISHED',
    published_at     = COALESCE(public.events.published_at, NOW());

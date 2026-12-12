-- Demo organisations' states, mirroring src/data/seed/sdg/org_regions.csv (no API writes this table).
INSERT INTO org_regions (org_id, state)
SELECT id, CASE name WHEN 'Demo Bank Berhad' THEN 'Kuala Lumpur' WHEN 'Demo Polytechnic Career Centre' THEN 'Selangor' END
FROM organizations
WHERE name IN ('Demo Bank Berhad', 'Demo Polytechnic Career Centre')
ON CONFLICT (org_id) DO NOTHING;

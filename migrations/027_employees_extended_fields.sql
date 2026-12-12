ALTER TABLE employees ADD COLUMN first_name TEXT;
ALTER TABLE employees ADD COLUMN last_name TEXT;
ALTER TABLE employees ADD COLUMN phone TEXT;
ALTER TABLE employees ADD COLUMN discussed_salary TEXT;

UPDATE employees
SET
  first_name = CASE
    WHEN instr(trim(full_name), ' ') > 0
      THEN substr(trim(full_name), 1, instr(trim(full_name), ' ') - 1)
    ELSE trim(full_name)
  END,
  last_name = CASE
    WHEN instr(trim(full_name), ' ') > 0
      THEN trim(substr(trim(full_name), instr(trim(full_name), ' ') + 1))
    ELSE ''
  END
WHERE first_name IS NULL;
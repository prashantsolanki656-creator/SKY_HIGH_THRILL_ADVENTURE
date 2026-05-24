CREATE OR REPLACE FUNCTION authenticate_user(
  p_employee_id text,
  p_password     text
)
RETURNS TABLE (
  id          uuid,
  employee_id text,
  name        text,
  role        text,
  zone        text,
  permissions text[],
  is_active   boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = extensions, public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    u.id,
    u.employee_id,
    u.name,
    u.role::text,
    u.zone::text,
    u.permissions,
    u.is_active
  FROM users u
  WHERE u.employee_id = upper(trim(p_employee_id))
    AND u.is_active   = true
    AND crypt(p_password, u.password_hash) = u.password_hash;
END;
$$;

GRANT EXECUTE ON FUNCTION authenticate_user(text, text) TO anon;
GRANT EXECUTE ON FUNCTION authenticate_user(text, text) TO authenticated;
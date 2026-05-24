-- Secure server-side authentication function using pgcrypto bcrypt
-- SECURITY DEFINER: runs as the function owner, bypasses RLS for password lookup
-- Returns minimal user data on success; empty on failure (never reveals hash)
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
SET search_path = public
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
  WHERE u.employee_id   = upper(trim(p_employee_id))
    AND u.is_active     = true
    AND crypt(p_password, u.password_hash) = u.password_hash;
END;
$$;

-- Grant execute to anonymous (unauthenticated) callers so the login page works
GRANT EXECUTE ON FUNCTION authenticate_user(text, text) TO anon;
GRANT EXECUTE ON FUNCTION authenticate_user(text, text) TO authenticated;
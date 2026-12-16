import assert from "node:assert/strict";

// Inspect effective grants on the installed application schema. Tests run in
// a disposable PostgreSQL database with the same client roles as Supabase.
export async function verifySchemaPermissions(db) {
  const publicRoutines = await db.query(`
    select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as signature,
           p.provolatile as volatility
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
    order by signature`);
  assert.deepEqual(publicRoutines.rows.map(row => row.signature), [
    "hearth_client_status()", "hearth_guest_write_limit()", "hearth_release_status()", "hearth_security_status()", "hearth_status()",
  ]);
  assert.ok(publicRoutines.rows.every(row => ["s", "i"].includes(row.volatility)), "anonymous status probes must be read-only");

  const tables = await db.query(`
    select c.relname as name, c.relrowsecurity as rls,
           has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')
             or has_any_column_privilege('anon', c.oid, 'select,insert,update,references') as anonymous_access
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')`);
  const present = new Set(tables.rows.map(row => row.name));
  for (const table of ["families", "members", "records", "hearth_series", "hearth_organizer_docs"]) assert.ok(present.has(table), table);
  for (const table of tables.rows) {
    assert.equal(table.rls, true, table.name + " needs row-level security");
    assert.equal(table.anonymous_access, false, table.name + " must keep records behind authenticated access");
  }

  const editable = await db.query(`
    select attname from pg_attribute
    where attrelid = 'public.records'::regclass and attnum > 0 and not attisdropped
      and has_column_privilege('authenticated', attrelid, attnum, 'update')
    order by attname`);
  assert.deepEqual(editable.rows.map(row => row.attname), ["amount", "category", "date", "is_shared", "kind", "member_id", "notes", "type"]);

  const unsafePaths = await db.query(`
    select p.proname from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'hearth_private'::regnamespace) and p.prosecdef
      and not coalesce(p.proconfig && array['search_path=', 'search_path=""'], false)`);
  assert.deepEqual(unsafePaths.rows, [], "definer functions must declare the empty search path used by this schema");
  console.log("Verified anonymous status routines, table and column privileges, row-level security and definer function configuration.");
}

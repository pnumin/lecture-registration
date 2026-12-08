import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../supabase/migrations/202612070001_lecture_registration.sql', import.meta.url);
const db = new PGlite();

before(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
  `);
  await db.exec(await readFile(migration, 'utf8'));
});

after(() => db.close());

async function lecture(opens, closes, capacity = null) {
  const result = await db.query(`
    insert into public.lectures (title, starts_at, venue, registration_opens_at, registration_closes_at, capacity, contact)
    values ('테스트', '2100-01-01Z', '교실', $1, $2, $3, '운영 담당자')
    returning id
  `, [opens, closes, capacity]);
  return result.rows[0].id;
}

async function register(id, number, name) {
  const result = await db.query(
    'select public.register_lecture($1, $2, $3) as code',
    [id, number, name],
  );
  return result.rows[0].code;
}

test('preserves a leading zero and handles retries and name conflicts', async () => {
  const id = await lecture('2000-01-01Z', '2100-01-01Z');
  assert.equal(await register(id, '00123', '김 학생'), 'created');
  assert.equal(await register(id, '00123', '김 학생'), 'already_registered');
  assert.equal(await register(id, '00123', '다른 이름'), 'number_conflict');
  const result = await db.query(
    'select student_number, student_name from public.registrations where lecture_id = $1', [id],
  );
  assert.deepEqual(result.rows, [{ student_number: '00123', student_name: '김 학생' }]);
  await db.query(
    "update public.lectures set registration_closes_at = '2001-01-01Z' where id = $1", [id],
  );
  assert.equal(await register(id, '00123', '김 학생'), 'already_registered');
});

test('reports open, full, closed and upcoming states without accepting extra registrations', async () => {
  const open = await lecture('2000-01-01Z', '2100-01-01Z', 1);
  const closed = await lecture('2000-01-01Z', '2001-01-01Z');
  const upcoming = await lecture('2100-01-01Z', '2100-01-02Z');
  assert.equal(await register(open, '01001', '가'), 'created');
  assert.equal(await register(open, '01002', '나'), 'full');
  assert.equal(await register(closed, '01003', '다'), 'closed');
  assert.equal(await register(upcoming, '01004', '라'), 'not_open');
  const result = await db.query('select public.lecture_public_status($1) as lecture', [open]);
  assert.equal(result.rows[0].lecture.status, 'full');
});

test('lets the application server role execute the registration transaction', async () => {
  const id = await lecture('2000-01-01Z', '2100-01-01Z', 1);
  await db.exec('set role service_role');
  try {
    assert.equal(await register(id, '02100', '가상 학생'), 'created');
    assert.equal(await register(id, '02101', '두 번째 학생'), 'full');
  } finally {
    await db.exec('reset role');
  }
});

test('blocks direct calls and reads from browser roles', async () => {
  const result = await db.query(`
    select role_name,
      has_function_privilege(role_name, 'public.register_lecture(uuid,text,text)', 'execute') as can_register,
      has_table_privilege(role_name, 'public.registrations', 'select') as can_read,
      has_table_privilege(role_name, 'public.admin_users', 'select') as can_read_admins
    from unnest(array['anon','authenticated']) as role_name
  `);
  for (const role of result.rows) {
    assert.equal(role.can_register, false);
    assert.equal(role.can_read, false);
    assert.equal(role.can_read_admins, false);
  }
});

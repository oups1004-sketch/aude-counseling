const {PGlite}=require("@electric-sql/pglite"),fs=require("node:fs"),assert=require("node:assert/strict");
const migration = suffix => {
 const name=fs.readdirSync("supabase/migrations").find(name=>name.endsWith("_"+suffix+".sql"));
 assert.ok(name,suffix);
 return fs.readFileSync("supabase/migrations/"+name,"utf8");
};
(async()=>{
 const db=new PGlite();
 try {
  await db.exec(`CREATE ROLE service_role;
   CREATE TABLE public.aude_members(id serial primary key,preview boolean not null,phone text not null,email text,withdrawn_at timestamptz);
   CREATE UNIQUE INDEX aude_member_phone_login ON public.aude_members(preview,phone) WHERE email IS NULL;
   INSERT INTO aude_members(preview,phone) VALUES(false,'01000000000'),(true,'01000000000'),(false,'01011111111'),(true,'01022222222');`);
  await db.exec(migration("director_test_member_reset"));
  await db.exec(migration("director_test_signup_guard"));
  await db.exec("CREATE TRIGGER aude_guard_login_phone BEFORE INSERT OR UPDATE OF phone,email,withdrawn_at ON public.aude_members FOR EACH ROW EXECUTE FUNCTION aude_guard_login_phone()");
  const insert=(phone,flag=false)=>db.exec("INSERT INTO aude_members(preview,phone,test_signup) VALUES(false,'"+phone+"',"+flag+")");
  const reset=id=>db.exec("UPDATE aude_members SET withdrawn_at=now(),test_reset_at=now() WHERE id="+id);
  await assert.rejects(insert('01000000000',true));
  await assert.rejects(db.exec("UPDATE aude_members SET test_reset_at=now() WHERE id=1"));
  await reset(1);
  await assert.rejects(insert('01000000000'));
  await insert('01000000000',true);
  await assert.rejects(insert('01000000000',true));
  await db.exec("UPDATE aude_members SET withdrawn_at=now() WHERE id=3");
  await assert.rejects(insert('01011111111',true));
  await assert.rejects(insert('01022222222',true));
  await assert.rejects(reset(2));
  // A second reset allows a second real signup without changing the preview account.
  await db.exec("UPDATE aude_members SET withdrawn_at=now(),test_reset_at=now() WHERE phone='01000000000' AND NOT preview AND withdrawn_at IS NULL");
  await insert('01000000000',true);
  const {rows}=await db.query("SELECT count(*)::int AS n FROM aude_members WHERE preview AND withdrawn_at IS NULL");
  assert.equal(rows[0].n,2);
  console.log("PASS repeated test signup, active and withdrawn ordinary duplicates, preview isolation");
 } finally {await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

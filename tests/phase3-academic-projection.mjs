import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { presets } from "../src/components/administration/content-model.ts";
import { migrations } from "../src/server/migrations.ts";
import { contentMigration } from "../src/server/migration-content.ts";
import { curriculumProjectionMigration, homepageCopyMigration, institutionMigration } from "../src/server/migration-institution.ts";

const course=(code,title,credits,term)=>({code,title,credits,term});
const plan=courses=>JSON.stringify({section:"academics",courses:JSON.stringify(courses)});

test("Curriculum migration reconciles catalog rows and preserves independent education records",async()=>{
  const db=await PGlite.create();
  try {
    for (const migration of [...migrations,contentMigration,institutionMigration,homepageCopyMigration]) {
      for (const statement of migration.statements) await db.exec(statement);
    }
    const programId=randomUUID();
    const initial=[course("ERP-100","Original title",3,"Term 1"),course("ERP-200","Former member",2,"Term 1")];
    await db.query(`INSERT INTO content_items(id,slug,kind,title,description,body,meta,published)
      VALUES ($1,'sample-study-plan','program','Sample program','Program description','Program body',$2,true)`,[programId,plan(initial)]);
    await db.exec(`INSERT INTO cms_revisions(content_id,number,title,description,body,meta)
      SELECT id,1,title,description,body,meta FROM content_items`);
    const revise=async courses=>db.query("UPDATE content_items SET meta=$2 WHERE id=$1",[programId,plan(courses)]);
    const latest=[course("ERP-100","Current title",4,"Term 2")];
    await revise(latest);
    await db.exec("INSERT INTO courses(code,title,credits) VALUES ('MANUAL-1','Independent course',2)");
    await db.exec(`INSERT INTO curriculum_courses(curriculum_id,course_code,term)
      SELECT id,'MANUAL-1','Manual term' FROM curricula WHERE version=1`);
    await db.query("INSERT INTO curricula(program_id,version,title) VALUES ($1,2,'Official curriculum')",[programId]);
    await db.exec(`INSERT INTO curriculum_courses(curriculum_id,course_code,term)
      SELECT id,'ERP-200','Official term' FROM curricula WHERE version=2`);

    for (const statement of curriculumProjectionMigration.statements) await db.exec(statement);
    const membership=async version=>(await db.query(`SELECT course_code,term FROM curriculum_courses
      JOIN curricula ON curriculum_id=id WHERE version=$1 ORDER BY course_code`,[version])).rows;
    const details=async code=>(await db.query("SELECT title,credits::text FROM courses WHERE code=$1",[code])).rows[0];
    assert.deepEqual(await details("ERP-100"),{title:"Current title",credits:"4.0"});
    assert.deepEqual(await membership(1),[
      {course_code:"ERP-100",term:"Term 2"}, {course_code:"MANUAL-1",term:"Manual term"},
    ]);

    const changes=[course("ERP-100","Revised title",5,"Term 3"),course("MANUAL-1","Unapproved overwrite",6,"Other term")];
    await revise(changes);
    await revise(changes);
    assert.deepEqual(await details("ERP-100"),{title:"Revised title",credits:"5.0"});
    assert.deepEqual(await details("MANUAL-1"),{title:"Independent course",credits:"2.0"});
    assert.deepEqual(await membership(1),[
      {course_code:"ERP-100",term:"Term 3"}, {course_code:"MANUAL-1",term:"Manual term"},
    ]);

    await db.query("UPDATE content_items SET published=false WHERE id=$1",[programId]);
    assert.deepEqual(await membership(1),[{course_code:"MANUAL-1",term:"Manual term"}]);
    assert.deepEqual(await membership(2),[{course_code:"ERP-200",term:"Official term"}]);
    assert.deepEqual(await details("ERP-200"),{title:"Former member",credits:"2.0"});

    const leadershipId=randomUUID(), divisionId=randomUUID();
    for (const [recordId,label,slug] of [[leadershipId,"Leadership profile","test-leadership"],[divisionId,"Administrative division","test-division"]]) {
      const preset=presets.find(entry=>entry.label===label);
      assert.ok(preset);
      await db.query(`INSERT INTO content_items(id,slug,kind,title,description,body,meta,published)
        VALUES ($1,$2,$3,$4,'Sample description','Sample body',$5,true)`,
        [recordId,slug,preset.kind,label,JSON.stringify({section:preset.section,...preset.meta})]);
    }
    assert.deepEqual((await db.query("SELECT id FROM leadership WHERE id=$1",[leadershipId])).rows,[{id:leadershipId}]);
    assert.deepEqual((await db.query("SELECT id FROM administrative_divisions WHERE id=$1",[divisionId])).rows,[{id:divisionId}]);
  } finally {
    await db.close();
  }
});

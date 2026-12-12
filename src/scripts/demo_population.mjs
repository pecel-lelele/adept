// Demo population for Adept: clearly synthetic organisations and learners, created only
// through the public API (sign-up, intake, skills, plans, progress), never by inserting rows.
// This keeps password hashing, session versions and workspace integrity checks in force,
// as src/db/seed.py requires ("every user and organisation is created through sign-up").
//
// Node:    DEMO_PASSWORD=... node src/scripts/demo_population.mjs http://127.0.0.1:8000/api/v1
// Browser: on the live site, call populate({ base: "/api/v1", password, spec }) in the console.
//
// Re-runnable: an existing account is signed in instead of re-created, and saved plans and
// progress are idempotent upserts. All IDs in the spec are checked against the catalogue.

export async function populate({ base, password, spec, headers = {}, log = console.log, pauseMs = 3500 }) {
  if (!password || password.length < 12) throw new Error("Use a demo password of 12+ characters.");
  const year = new Date().getUTCFullYear();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function call(method, path, body, token) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...headers,
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          // The web server keeps the session token in an httpOnly cookie and forwards it to
          // the API as X-Demo-User (src/api/app/core/auth.py); scripts send it the same way.
          ...(token ? { "x-demo-user": token } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: "omit",
      });
      if (res.status === 429) { await sleep(15000); continue; }
      const text = await res.text();
      let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      return { status: res.status, data };
    }
    throw new Error(`${method} ${path}: still rate limited`);
  }

  async function account(person, extra = {}) {
    const signup = await call("POST", "/auth/signup", {
      display_name: person.name, email: person.email, password, consent: true, ...extra,
    });
    await sleep(pauseMs);
    if (signup.status === 201) return { token: signup.data.token, account: signup.data.account, created: true };
    const login = await call("POST", "/auth/login", { email: person.email, password });
    await sleep(pauseMs);
    if (login.status === 200) return { token: login.data.token, account: login.data.account, created: false };
    throw new Error(`${person.email}: sign-up ${signup.status} ${JSON.stringify(signup.data)}; ` +
      `login ${login.status}`);
  }

  const summary = { orgs: {}, learners: [] };

  // 1. Organisation admins create their organisations and issue join codes.
  const joinCodes = {};
  for (const org of spec.orgs) {
    const admin = await account(org.admin, { workspace: "organisation", organisation: org.organisation });
    let code = await call("POST", "/org/me/join-code", {}, admin.token);
    if (code.status !== 200) code = await call("GET", "/org/me", undefined, admin.token);
    const joinCode = code.data?.join_code ?? code.data?.code ?? code.data?.organisation?.join_code;
    if (!joinCode) throw new Error(`${org.key}: no join code (${code.status} ${JSON.stringify(code.data)})`);
    joinCodes[org.key] = joinCode;
    summary.orgs[org.key] = { name: org.organisation.name, admin: org.admin.email, token: admin.token };
    log(`org ${org.organisation.name}: admin ${admin.created ? "created" : "existing"}`);
  }

  // 2. Learners: sign up (joining an organisation where set), complete intake and skills,
  //    save a plan toward a role the engine actually ranks for them, then record progress.
  for (const person of spec.learners) {
    const extra = person.org ? { join_code: joinCodes[person.org], share_skills: person.share_skills } : {};
    const me = await account(person, extra);
    const step = async (label, method, path, body) => {
      const r = await call(method, path, body, me.token);
      if (r.status >= 400) throw new Error(`${person.name} ${label}: ${r.status} ${JSON.stringify(r.data)}`);
      return r.data;
    };
    await step("questionnaire", "POST", "/profile/questionnaire", person.questionnaire);
    await step("skills", "PUT", "/profile/skills/confirm",
      { skills: person.skills.map((s) => ({ ...s, source: "confirmed" })) });

    const matches = await step("matches", "GET", "/matches");
    const ranked = (matches.matches ?? matches.items ?? matches.roles ?? matches).map((m) => m.role_id ?? m.id);
    const role = person.prefer_roles.find((r) => ranked.includes(r)) ?? ranked[0];
    await step("plan", "POST", "/pathway/plans", { role_id: role, scenario: "moderate" });

    const plan = await step("plan read", "GET", "/pathway/plans/me");
    // Plan steps are skills in order; each lists catalogue courses. Learners take the first
    // (recommended) course of each step, in plan order.
    const steps = plan.saved?.pathway?.steps ?? [];
    const courseIds = [...new Set(steps.map((s) => s.courses?.[0]?.id).filter(Boolean))];
    const wanted = [
      ...Array(person.progress.completed).fill("completed"),
      ...Array(person.progress.in_progress).fill("in_progress"),
    ];
    for (let i = 0; i < wanted.length && i < courseIds.length; i++) {
      await step("progress", "POST", "/pathway/progress", { role_id: role, course_id: courseIds[i], status: wanted[i] });
    }
    summary.learners.push({
      name: person.name, email: person.email, org: person.org ?? "-", role,
      engine_ranked_preference: person.prefer_roles.includes(role),
      courses_in_plan: courseIds.length, progress: wanted.slice(0, courseIds.length).join(",") || "-",
    });
    log(`${person.name}: ${me.created ? "created" : "existing"}, target ${role}, ${courseIds.length} course(s)`);
  }

  // 3. Each organisation gives its members a training budget for this year.
  for (const org of spec.orgs) {
    const token = summary.orgs[org.key].token;
    const members = await call("GET", "/org/members", undefined, token);
    const list = members.data?.members ?? members.data ?? [];
    let funded = 0;
    for (const m of Array.isArray(list) ? list : []) {
      // A company funds employee upskilling more generously than a TVET career centre.
      const r = await call("PUT", `/org/funding/${year}/budget`,
        { user_id: m.id, amount_myr: org.key === "bank" ? 1500 : 600 }, token);
      if (r.status < 400) funded++;
    }
    summary.orgs[org.key].funded_members = funded;
    delete summary.orgs[org.key].token;
  }
  return summary;
}

// Node entry point.
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("demo_population.mjs")) {
  const { readFile } = await import("node:fs/promises");
  const base = process.argv[2] ?? "http://127.0.0.1:8000/api/v1";
  const specPath = process.argv[3] ?? new URL("../../docs/demo-population/population.json", import.meta.url);
  const spec = JSON.parse(await readFile(specPath, "utf8"));
  const result = await populate({
    base, spec, password: process.env.DEMO_PASSWORD,
    headers: process.env.DEMO_ORIGIN ? { origin: process.env.DEMO_ORIGIN } : {},
    pauseMs: Number(process.env.DEMO_PAUSE_MS ?? 3500),
  });
  console.table(result.learners);
  console.log(JSON.stringify(result.orgs, null, 1));
}

// The owner's way back in when they forgot their password and the household
// code is off: run on the computer MovieNest runs on (only someone with access
// to it can). Usage: npm run reset-password
import readline from "node:readline";
import bcrypt from "bcryptjs";

const { pool } = await import("../src/db/pool.js");
const { revokeUserSessions } = await import("../src/db/sessions.js");

/** Asks a question; with `hidden`, what is typed is not shown. */
function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (text) => rl.output.write(text.includes(question) ? text : "");
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

const [owners] = await pool.query("SELECT id, email, full_name AS fullName FROM users WHERE role = 'owner'");
const [members] = await pool.query("SELECT id, email, full_name AS fullName FROM users WHERE role = 'member' ORDER BY full_name");
const people = [...owners, ...members];
if (people.length === 0) {
  console.log("Nobody has an account yet: open http://localhost:3020 to set up MovieNest.");
  process.exit(0);
}
people.forEach((p, i) => console.log(`  ${i + 1}. ${p.fullName} <${p.email}>${i === 0 && owners.length ? " (owner)" : ""}`));
const pick = Number(await ask(`Whose password? (1-${people.length}) `));
const person = people[pick - 1];
if (!person) {
  console.log("No change.");
  process.exit(1);
}
const password = await ask("New password (at least 10 characters): ", { hidden: true });
if (password.length < 10) {
  console.log("Too short: nothing changed.");
  process.exit(1);
}
if ((await ask("Type it again: ", { hidden: true })) !== password) {
  console.log("The two don't match: nothing changed.");
  process.exit(1);
}
await pool.execute("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(password, 12), person.id]);
await revokeUserSessions(person.id);
console.log(`Done: ${person.fullName} can sign in with the new password (signed out everywhere else).`);
await pool.end();

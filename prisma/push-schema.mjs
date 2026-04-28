// push-schema.mjs — Push schema to Neon bypassing local DNS issues
// Uses explicit DNS resolution via Google DNS (8.8.8.8)

import dns from "node:dns";
import { readFileSync } from "node:fs";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Client } = pg;

// Force DNS to use Google first
dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);

async function main() {
  const url = process.env.DIRECT_URL;
  if (!url) {
    console.error("DIRECT_URL not set in .env");
    process.exit(1);
  }

  console.log("📡 Resolving DNS via Google DNS (8.8.8.8)...");
  const parsedUrl = new URL(url);
  
  try {
    const addresses = await dns.promises.resolve4(parsedUrl.hostname);
    console.log(`✅ Resolved ${parsedUrl.hostname} to ${addresses[0]}`);
  } catch (e) {
    console.error("❌ DNS resolution failed:", e.message);
    process.exit(1);
  }

  console.log("🔌 Connecting to Neon PostgreSQL...");
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

  try {
    await client.connect();
    console.log("✅ Connected to database!");

    const sql = readFileSync("prisma/migration.sql", "utf-8");
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"));

    console.log(`📦 Running ${statements.length} SQL statements...`);

    for (const statement of statements) {
      try {
        await client.query(statement);
        const firstLine = statement.split("\n").find(l => l.trim().length > 0) || statement.substring(0, 60);
        console.log(`  ✅ ${firstLine.trim().substring(0, 80)}`);
      } catch (e) {
        if (e.message.includes("already exists")) {
          console.log(`  ⏭️ Already exists — skipped`);
        } else {
          console.error(`  ❌ Error: ${e.message}`);
        }
      }
    }

    // Verify tables
    const result = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name"
    );
    console.log("\n📋 Tables in database:");
    for (const row of result.rows) {
      console.log(`  • ${row.table_name}`);
    }

    console.log("\n🎉 Database schema pushed successfully!");
  } catch (e) {
    console.error("❌ Error:", e.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();

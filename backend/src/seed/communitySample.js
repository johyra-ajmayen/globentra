// Command line: the community content (stories, questions, answers by fictional members) on the
// site in MONGODB_URI. The logic lives in src/utils/communitySeed.js (tested in
// tests/communitySeed.test.js).
//
//   npm run community:sample              -> shows what is there now
//   npm run community:sample -- --add     -> adds 10 fictional members (example.com) and their
//                                            published stories, questions and answers
//   npm run community:sample -- --remove  -> removes those members and everything they wrote
//
// Nothing else on the site is changed. The members have random passwords: nobody can sign in.
import "dotenv/config";
import mongoose from "mongoose";
import { addCommunitySample, communitySampleStatus, removeCommunitySample } from "../utils/communitySeed.js";

async function main() {
  const args = process.argv.slice(2);
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (args.includes("--add")) {
      const r = await addCommunitySample();
      console.log(`Added ${r.stories} stories, ${r.questions} questions and ${r.answers} answers by ${r.members} members.`);
    } else if (args.includes("--remove")) {
      const r = await removeCommunitySample();
      console.log(`Removed ${r.members} members and everything they wrote.`);
    }
    const s = await communitySampleStatus();
    console.log(`\nNow on this site: ${s.members} community members from this script, ${s.posts} posts, ${s.answers} answers.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Community content failed:", error.message);
  process.exitCode = 1;
});
